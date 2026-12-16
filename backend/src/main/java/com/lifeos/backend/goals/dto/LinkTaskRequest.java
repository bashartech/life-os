package com.lifeos.backend.goals.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record LinkTaskRequest(@NotNull UUID taskId) { }
