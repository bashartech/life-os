package com.lifeos.backend.ai.roadmap;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record RoadmapDraftRequest(@NotNull @Valid RoadmapPlan plan) { }
