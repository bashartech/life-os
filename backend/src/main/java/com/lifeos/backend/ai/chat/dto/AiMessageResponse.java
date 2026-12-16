package com.lifeos.backend.ai.chat.dto;

import com.lifeos.backend.ai.chat.AiMessageRole;
import com.lifeos.backend.ai.chat.AiMessageType;
import com.lifeos.backend.ai.chat.AiProposalDecision;
import com.lifeos.backend.ai.chat.AiProposalActionType;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;

public record AiMessageResponse(UUID id, AiMessageRole role, AiMessageType type, String content, Instant createdAt,
                                AiProposalDecision approvalStatus, AiProposalActionType actionType, UUID actionTargetId,
                                JsonNode actionPayload) { }
