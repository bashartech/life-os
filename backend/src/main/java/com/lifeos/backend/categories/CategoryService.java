package com.lifeos.backend.categories;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.categories.dto.CategoryRequest;
import com.lifeos.backend.categories.dto.CategoryResponse;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.users.User;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CategoryService {
    private final CategoryRepository categoryRepository;
    private final AuthService authService;

    public CategoryService(CategoryRepository categoryRepository, AuthService authService) {
        this.categoryRepository = categoryRepository;
        this.authService = authService;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list(Authentication auth) {
        User user = authService.currentUser(auth);
        return categoryRepository.findAllByUserIdOrderByNameAsc(user.getId()).stream().map(this::toResponse).toList();
    }

    @Transactional
    public CategoryResponse create(Authentication auth, CategoryRequest req) {
        User user = authService.currentUser(auth);
        String name = normalizeName(req.getName());
        if (categoryRepository.existsByUserIdAndNameIgnoreCase(user.getId(), name)) {
            throw new ApiException("CATEGORY_EXISTS", "Category name already exists", 409);
        }
        Category category = new Category();
        category.setUser(user);
        category.setName(name);
        category.setColor(normalizeColor(req.getColor()));
        try {
            return toResponse(categoryRepository.saveAndFlush(category));
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            throw new ApiException("CATEGORY_EXISTS", "Category name already exists", 409);
        }
    }

    @Transactional
    public CategoryResponse update(Authentication auth, UUID id, CategoryRequest req) {
        User user = authService.currentUser(auth);
        Category category = categoryRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Category not found", 404));
        String name = normalizeName(req.getName());
        if (categoryRepository.existsByUserIdAndNameIgnoreCaseAndIdNot(user.getId(), name, id)) {
            throw new ApiException("CATEGORY_EXISTS", "Category name already exists", 409);
        }
        category.setName(name);
        category.setColor(normalizeColor(req.getColor()));
        try {
            return toResponse(categoryRepository.saveAndFlush(category));
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            throw new ApiException("CATEGORY_EXISTS", "Category name already exists", 409);
        }
    }

    @Transactional
    public void delete(Authentication auth, UUID id) {
        User user = authService.currentUser(auth);
        Category category = categoryRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Category not found", 404));
        categoryRepository.delete(category);
    }

    private String normalizeName(String name) {
        return name == null ? null : name.trim();
    }

    private String normalizeColor(String color) {
        if (color == null) return null;
        String trimmed = color.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private CategoryResponse toResponse(Category category) {
        return new CategoryResponse(category.getId(), category.getName(), category.getColor(), category.getCreatedAt());
    }
}
