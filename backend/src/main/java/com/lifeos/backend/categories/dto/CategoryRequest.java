package com.lifeos.backend.categories.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CategoryRequest {
    @NotBlank
    @Size(min = 1, max = 50)
    private String name;

    @Size(max = 20)
    @Pattern(regexp = "^$|^#[0-9A-Fa-f]{6}$|^[a-zA-Z0-9_-]{1,20}$", message = "must be a hex color like #22C55E or a short token")
    private String color;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
}
