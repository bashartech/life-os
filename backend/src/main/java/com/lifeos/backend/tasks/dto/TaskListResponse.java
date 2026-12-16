package com.lifeos.backend.tasks.dto;

import java.util.List;

public record TaskListResponse(List<TaskResponse> items, int page, int size, long totalItems, int totalPages) { }
