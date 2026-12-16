package com.lifeos.backend.ai.chat.dto;

import jakarta.validation.constraints.Size;

public record CreateConversationRequest(@Size(max = 120) String title) { }
