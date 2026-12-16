package com.lifeos.backend.ai.roadmap;

import java.time.Instant;
import java.util.UUID;

public record RoadmapDraftResponse(UUID id, String title, RoadmapPlan plan, RoadmapStatus status,
                                   UUID approvedGoalId, Instant createdAt, Instant updatedAt) { }
