package com.lifeos.backend.tasks.dto;

import com.lifeos.backend.tasks.TaskPriority;
import com.lifeos.backend.tasks.TaskStatus;
import java.time.Instant;
import java.util.UUID;

public record TaskResponse(UUID id, String title, String description, TaskPriority priority, TaskStatus status,
                           Instant dueAt, Integer estimatedMinutes, Instant completedAt, UUID categoryId,
                           String categoryName, Instant createdAt, Instant updatedAt,
                           UUID recurrenceRootId, Instant recurrenceOccurrenceAt) { }
