package com.lifeos.backend.ai.chat;

import com.lifeos.backend.ai.chat.dto.AiConversationResponse;
import com.lifeos.backend.ai.chat.dto.AiConversationSummary;
import com.lifeos.backend.ai.chat.dto.CreateConversationRequest;
import com.lifeos.backend.ai.chat.dto.SendMessageRequest;
import com.lifeos.backend.ai.chat.dto.ProposalDecisionRequest;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
@Tag(name = "AI conversations", description = "User-owned AI conversation history")
public class AiConversationController {
    private final AiConversationService conversations;
    private final com.lifeos.backend.ai.context.AiContextService context;

    public AiConversationController(AiConversationService conversations, com.lifeos.backend.ai.context.AiContextService context) {
        this.conversations = conversations; this.context = context;
    }

    @PostMapping("/conversations")
    public ResponseEntity<AiConversationSummary> create(Authentication auth, @Valid @RequestBody(required = false) CreateConversationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(conversations.create(auth, request));
    }

    @GetMapping("/conversations")
    public List<AiConversationSummary> list(Authentication auth) { return conversations.list(auth); }

    @GetMapping("/conversations/{id}")
    public AiConversationResponse get(Authentication auth, @PathVariable UUID id) { return conversations.get(auth, id); }

    @PostMapping("/conversations/{id}/messages")
    public AiConversationResponse appendTurn(Authentication auth, @PathVariable UUID id, @Valid @RequestBody SendMessageRequest request) {
        return conversations.appendTurn(auth, id, request);
    }

    @PatchMapping("/conversations/{id}/messages/{messageId}/decision")
    public AiConversationResponse decideProposal(Authentication auth, @PathVariable UUID id, @PathVariable UUID messageId,
                                                @Valid @RequestBody ProposalDecisionRequest request) {
        return conversations.decideProposal(auth, id, messageId, request);
    }

    @GetMapping("/context")
    public com.lifeos.backend.ai.context.AiContextResponse getContext(Authentication auth) { return context.get(auth); }
}
