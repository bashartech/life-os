package com.lifeos.backend.categories;

import com.lifeos.backend.categories.dto.CategoryRequest;
import com.lifeos.backend.categories.dto.CategoryResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/categories")
@Tag(name = "Categories", description = "User-owned task categories")
public class CategoryController {
    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    public List<CategoryResponse> list(Authentication authentication) {
        return categoryService.list(authentication);
    }

    @PostMapping
    public ResponseEntity<CategoryResponse> create(Authentication authentication, @Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(authentication, request));
    }

    @PutMapping("/{id}")
    public CategoryResponse update(Authentication authentication, @PathVariable UUID id, @Valid @RequestBody CategoryRequest request) {
        return categoryService.update(authentication, id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication authentication, @PathVariable UUID id) {
        categoryService.delete(authentication, id);
        return ResponseEntity.noContent().build();
    }
}
