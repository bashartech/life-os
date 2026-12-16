package com.lifeos.backend.categories.dto;

import java.time.Instant;
import java.util.UUID;

public class CategoryResponse {
    private UUID id;
    private String name;
    private String color;
    private Instant createdAt;

    public CategoryResponse(UUID id, String name, String color, Instant createdAt) {
        this.id = id;
        this.name = name;
        this.color = color;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getColor() { return color; }
    public Instant getCreatedAt() { return createdAt; }
}
