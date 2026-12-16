package com.lifeos.backend.ai.chat.dto;

import com.lifeos.backend.ai.chat.AiProposalDecision;
import jakarta.validation.constraints.NotNull;

public record ProposalDecisionRequest(@NotNull AiProposalDecision decision) { }
