package com.lifeos.backend.ai.chat;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.ai.chat.dto.AiConversationResponse;
import com.lifeos.backend.ai.chat.dto.AiConversationSummary;
import com.lifeos.backend.ai.chat.dto.AiMessageResponse;
import com.lifeos.backend.ai.chat.dto.CreateConversationRequest;
import com.lifeos.backend.ai.chat.dto.SendMessageRequest;
import com.lifeos.backend.ai.chat.dto.ProposalDecisionRequest;
import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.users.User;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiConversationService {
    private final AuthService authService;
    private final AiConversationRepository conversations;
    private final AiMessageRepository messages;
    private final AiTaskActionService taskActions;
    private final ObjectMapper mapper;

    public AiConversationService(AuthService authService, AiConversationRepository conversations, AiMessageRepository messages,
                                AiTaskActionService taskActions, ObjectMapper mapper) {
        this.authService = authService;
        this.conversations = conversations;
        this.messages = messages;
        this.taskActions = taskActions;
        this.mapper = mapper;
    }

    @Transactional
    public AiConversationSummary create(Authentication auth, CreateConversationRequest request) {
        User user = authService.currentUser(auth);
        AiConversation conversation = new AiConversation();
        conversation.setUser(user);
        String title = request == null ? null : request.title();
        conversation.setTitle(title == null || title.isBlank() ? "New conversation" : title.trim());
        return summary(conversations.save(conversation));
    }

    @Transactional(readOnly = true)
    public List<AiConversationSummary> list(Authentication auth) {
        User user = authService.currentUser(auth);
        return conversations.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream().map(this::summary).toList();
    }

    @Transactional(readOnly = true)
    public AiConversationResponse get(Authentication auth, UUID conversationId) {
        AiConversation conversation = owned(auth, conversationId);
        return response(conversation);
    }

    @Transactional
    public AiConversationResponse appendTurn(Authentication auth, UUID conversationId, SendMessageRequest request) {
        AiConversation conversation = owned(auth, conversationId);
        String userContent = request.content().trim();
        taskActions.validate(auth, request.actionType(), request.actionTargetId(), request.actionPayload());
        java.time.Instant turnStartedAt = java.time.Instant.now();
        AiMessage userMessage = message(conversation, AiMessageRole.USER, AiMessageType.CHAT, userContent);
        userMessage.setCreatedAt(turnStartedAt);
        AiMessage assistantMessage = message(conversation, AiMessageRole.ASSISTANT,
                looksLikeProposal(request.assistantContent()) ? AiMessageType.PROPOSAL : AiMessageType.CHAT,
                request.assistantContent().trim());
        if (assistantMessage.getType() == AiMessageType.PROPOSAL) assistantMessage.setApprovalStatus(AiProposalDecision.PENDING);
        if (request.actionType() != null) {
            if (assistantMessage.getType() != AiMessageType.PROPOSAL) {
                throw new ApiException("INVALID_PROPOSAL_ACTION", "Actions can only be attached to proposals", 400);
            }
            if (request.actionType() == AiProposalActionType.COMPLETE_TASK) assistantMessage.setActionType(request.actionType());
            else assistantMessage.setActionKind(request.actionType());
            assistantMessage.setActionTargetId(request.actionTargetId());
            assistantMessage.setActionPayload(request.actionPayload() == null ? null : request.actionPayload().toString());
        }
        assistantMessage.setCreatedAt(turnStartedAt.plusMillis(1));
        messages.saveAll(List.of(userMessage, assistantMessage));
        if ("New conversation".equals(conversation.getTitle())) {
            String title = userContent.replaceAll("\\s+", " ").trim();
            conversation.setTitle(title.length() > 117 ? title.substring(0, 117) + "..." : title);
        }
        conversation.touch();
        conversations.save(conversation);
        return response(conversation);
    }

    @Transactional
    public AiConversationResponse decideProposal(Authentication auth, UUID conversationId, UUID messageId, ProposalDecisionRequest request) {
        AiConversation conversation = owned(auth, conversationId);
        AiMessage proposal = messages.findByIdAndConversationIdForUpdate(messageId, conversationId)
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Proposal not found", 404));
        if (proposal.getRole() != AiMessageRole.ASSISTANT || proposal.getType() != AiMessageType.PROPOSAL) {
            throw new ApiException("INVALID_PROPOSAL", "Only assistant proposals can be reviewed", 400);
        }
        if (request.decision() == AiProposalDecision.PENDING) {
            throw new ApiException("INVALID_DECISION", "Choose approve or dismiss", 400);
        }
        if (proposal.getApprovalStatus() != AiProposalDecision.PENDING) {
            throw new ApiException("PROPOSAL_ALREADY_REVIEWED", "This proposal has already been reviewed", 409);
        }
        if (request.decision() == AiProposalDecision.APPROVED && proposal.getEffectiveActionType() != null) taskActions.execute(auth, proposal);
        proposal.setApprovalStatus(request.decision());
        conversation.touch();
        messages.save(proposal);
        conversations.save(conversation);
        return response(conversation);
    }

    private boolean looksLikeProposal(String answer) {
        String normalized = answer == null ? "" : answer.toLowerCase(java.util.Locale.ROOT);
        return normalized.contains("proposal:") || normalized.contains("proposed plan:");
    }

    private AiConversation owned(Authentication auth, UUID id) {
        User user = authService.currentUser(auth);
        return conversations.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Conversation not found", 404));
    }

    private AiMessage message(AiConversation conversation, AiMessageRole role, AiMessageType type, String content) {
        AiMessage message = new AiMessage();
        message.setConversation(conversation);
        message.setRole(role);
        message.setType(type);
        message.setContent(content);
        return message;
    }

    private AiConversationSummary summary(AiConversation c) { return new AiConversationSummary(c.getId(), c.getTitle(), c.getCreatedAt(), c.getUpdatedAt()); }

    private AiConversationResponse response(AiConversation c) {
        return new AiConversationResponse(c.getId(), c.getTitle(), c.getCreatedAt(), c.getUpdatedAt(),
                messages.findAllByConversationIdOrderByCreatedAtAscIdAsc(c.getId()).stream()
                        .map(m -> new AiMessageResponse(m.getId(), m.getRole(), m.getType(), m.getContent(), m.getCreatedAt(),
                                m.getApprovalStatus(), m.getEffectiveActionType(), m.getActionTargetId(), payload(m.getActionPayload()))).toList());
    }

    private JsonNode payload(String raw) {
        if (raw == null) return null;
        try { return mapper.readTree(raw); }
        catch (JsonProcessingException ex) { throw new ApiException("INVALID_PROPOSAL_ACTION", "Saved task action is invalid", 409); }
    }
}
