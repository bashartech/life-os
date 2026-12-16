package com.lifeos.backend.ai.chat.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AiConversationResponse(UUID id, String title, Instant createdAt, Instant updatedAt,
                                     List<AiMessageResponse> messages) { }
