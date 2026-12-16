package com.lifeos.backend.tasks;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.categories.Category;
import com.lifeos.backend.categories.CategoryRepository;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.tasks.dto.TaskRequest;
import com.lifeos.backend.tasks.dto.TaskResponse;
import com.lifeos.backend.tasks.dto.TaskListResponse;
import com.lifeos.backend.users.User;
import com.lifeos.backend.recurrence.RecurrenceService;
import com.lifeos.backend.notifications.ReminderService;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {
    private final TaskRepository taskRepository;
    private final CategoryRepository categoryRepository;
    private final AuthService authService;
    private final RecurrenceService recurrenceService;
    private final ReminderService reminderService;

    public TaskService(TaskRepository taskRepository, CategoryRepository categoryRepository, AuthService authService, RecurrenceService recurrenceService, ReminderService reminderService) {
        this.taskRepository = taskRepository;
        this.categoryRepository = categoryRepository;
        this.authService = authService;
        this.recurrenceService = recurrenceService;
        this.reminderService = reminderService;
    }

    @Transactional
    public TaskListResponse list(Authentication auth, String status, String priority, UUID categoryId,
                                 String due, String search, String sort, String direction, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || page > Integer.MAX_VALUE / size) {
            throw new ApiException("VALIDATION_ERROR", "page must be >= 0 and size must be between 1 and 100", 400);
        }
        User user = authService.currentUser(auth);
        TaskStatus statusFilter = parseEnum(TaskStatus.class, status, "status");
        TaskPriority priorityFilter = parseEnum(TaskPriority.class, priority, "priority");
        String dueFilter = due == null || due.isBlank() || "all".equalsIgnoreCase(due) ? null : due.toLowerCase(Locale.ROOT);
        if (dueFilter != null && !List.of("overdue", "today", "upcoming", "no_due").contains(dueFilter)) {
            throw new ApiException("VALIDATION_ERROR", "Invalid due filter", 400);
        }

        ZoneId zone = ZoneId.of(user.getTimezone());
        LocalDate today = LocalDate.now(zone);
        Instant todayStart = today.atStartOfDay(zone).toInstant();
        Instant tomorrowStart = today.plusDays(1).atStartOfDay(zone).toInstant();
        Instant now = Instant.now();
        String term = search == null ? null : search.trim().toLowerCase(Locale.ROOT);
        Specification<Task> specification = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user").get("id"), user.getId()));
            if (statusFilter != null) predicates.add(cb.equal(root.get("status"), statusFilter));
            if (priorityFilter != null) predicates.add(cb.equal(root.get("priority"), priorityFilter));
            if (categoryId != null) predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            if (term != null && !term.isEmpty()) {
                String pattern = "%" + term.replace("%", "\\%").replace("_", "\\_") + "%";
                predicates.add(cb.or(cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("description")), pattern, '\\')));
            }
            if ("overdue".equals(dueFilter)) {
                predicates.add(cb.lessThan(root.get("dueAt"), now));
                predicates.add(root.get("status").in(TaskStatus.PENDING, TaskStatus.IN_PROGRESS));
            } else if ("today".equals(dueFilter)) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("dueAt"), todayStart));
                predicates.add(cb.lessThan(root.get("dueAt"), tomorrowStart));
            } else if ("upcoming".equals(dueFilter)) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("dueAt"), tomorrowStart));
            } else if ("no_due".equals(dueFilter)) {
                predicates.add(cb.isNull(root.get("dueAt")));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        String property = sort == null || sort.isBlank() ? "dueAt" : sort;
        if (!List.of("dueAt", "priority", "title", "status", "createdAt", "updatedAt").contains(property)) {
            throw new ApiException("VALIDATION_ERROR", "Invalid sort field", 400);
        }
        Sort.Direction sortDirection = "desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
        if (direction != null && !List.of("asc", "desc").contains(direction.toLowerCase(Locale.ROOT))) {
            throw new ApiException("VALIDATION_ERROR", "Invalid sort direction", 400);
        }
        Page<Task> result = taskRepository.findFiltered(specification, PageRequest.of(page, size), property, sortDirection);
        return new TaskListResponse(result.getContent().stream().map(this::toResponse).toList(), page, size,
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public TaskResponse get(Authentication auth, UUID id) {
        User user = authService.currentUser(auth);
        return toResponse(ownedTask(id, user));
    }

    @Transactional
    public TaskResponse create(Authentication auth, TaskRequest request) {
        User user = authService.currentUser(auth);
        Task task = new Task();
        task.setUser(user);
        apply(task, request, user, true);
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse update(Authentication auth, UUID id, TaskRequest request) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(id, user);
        boolean seriesRoot = task.getRecurrenceRule() == null && recurrenceService.hasActiveTaskSeries(id);
        if (seriesRoot && request.getDueAt() == null) throw new ApiException("VALIDATION_ERROR", "Cancel recurrence before removing the series due date", 400);
        apply(task, request, user, false);
        if (task.getRecurrenceRule() != null) task.setRecurrenceException(true);
        taskRepository.save(task);
        reminderService.taskChanged(task);
        if (seriesRoot) recurrenceService.refreshTaskSeries(task);
        return toResponse(task);
    }

    @Transactional
    public TaskResponse updateStatus(Authentication auth, UUID id, TaskStatus status) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(id, user);
        TaskStatus current = task.getStatus();
        if (current != status && !allowedTransition(current, status)) {
            throw new ApiException("INVALID_STATUS_TRANSITION", "Cannot change task status from " + current + " to " + status, 409);
        }
        applyStatus(task, status);
        if (task.getRecurrenceRule() != null) task.setRecurrenceException(true);
        reminderService.taskChanged(task);
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public void delete(Authentication auth, UUID id) {
        User user = authService.currentUser(auth);
        Task task = ownedTask(id, user);
        if (task.getRecurrenceRule() != null) {
            applyStatus(task, TaskStatus.CANCELLED);
            task.setRecurrenceException(true);
            reminderService.taskChanged(task);
        } else taskRepository.delete(task);
    }

    private void apply(Task task, TaskRequest request, User user, boolean create) {
        task.setTitle(request.getTitle().trim());
        task.setDescription(request.getDescription() == null || request.getDescription().isBlank() ? null : request.getDescription().trim());
        task.setPriority(request.getPriority() == null ? (create ? TaskPriority.MEDIUM : task.getPriority()) : request.getPriority());
        task.setDueAt(request.getDueAt());
        task.setEstimatedMinutes(request.getEstimatedMinutes());
        if (request.getCategoryId() == null) task.setCategory(null);
        else {
            Category category = categoryRepository.findByIdAndUserId(request.getCategoryId(), user.getId())
                    .orElseThrow(() -> new ApiException("NOT_FOUND", "Category not found", 404));
            task.setCategory(category);
        }
        if (request.getStatus() != null) {
            TaskStatus current = task.getStatus();
            if (current != request.getStatus() && !allowedTransition(current, request.getStatus())) {
                throw new ApiException("INVALID_STATUS_TRANSITION", "Cannot change task status from " + current + " to " + request.getStatus(), 409);
            }
            applyStatus(task, request.getStatus());
        } else if (create) {
            task.setStatus(TaskStatus.PENDING);
        }
    }

    private void applyStatus(Task task, TaskStatus status) {
        if (status == TaskStatus.COMPLETED && task.getStatus() != TaskStatus.COMPLETED) task.setCompletedAt(Instant.now());
        else if (status != TaskStatus.COMPLETED) task.setCompletedAt(null);
        task.setStatus(status);
    }

    private Task ownedTask(UUID id, User user) {
        return taskRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404));
    }

    private boolean allowedTransition(TaskStatus from, TaskStatus to) {
        return switch (from) {
            case PENDING -> to == TaskStatus.IN_PROGRESS || to == TaskStatus.COMPLETED || to == TaskStatus.CANCELLED;
            case IN_PROGRESS -> to == TaskStatus.PENDING || to == TaskStatus.COMPLETED || to == TaskStatus.CANCELLED;
            case COMPLETED, CANCELLED -> to == TaskStatus.PENDING;
        };
    }

    private <T extends Enum<T>> T parseEnum(Class<T> type, String value, String field) {
        if (value == null || value.isBlank()) return null;
        try { return Enum.valueOf(type, value.toUpperCase(Locale.ROOT)); }
        catch (IllegalArgumentException ex) { throw new ApiException("VALIDATION_ERROR", "Invalid " + field, 400); }
    }

    private TaskResponse toResponse(Task task) {
        Category category = task.getCategory();
        return new TaskResponse(task.getId(), task.getTitle(), task.getDescription(), task.getPriority(), task.getStatus(),
                task.getDueAt(), task.getEstimatedMinutes(), task.getCompletedAt(), category == null ? null : category.getId(),
                category == null ? null : category.getName(), task.getCreatedAt(), task.getUpdatedAt(),
                task.getRecurrenceRule() == null ? null : task.getRecurrenceRule().getTask().getId(), task.getRecurrenceOccurrenceAt());
    }
}
