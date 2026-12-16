package com.lifeos.backend.ai.chat.dto;

import com.lifeos.backend.ai.chat.AiProposalActionType;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record SendMessageRequest(@NotBlank @Size(max = 6000) String content,
                                 @NotBlank @Size(max = 12000) String assistantContent,
                                 AiProposalActionType actionType,
                                 UUID actionTargetId,
                                 JsonNode actionPayload) { }
