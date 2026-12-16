package com.lifeos.backend.tasks;

import com.lifeos.backend.tasks.dto.TaskRequest;
import com.lifeos.backend.tasks.dto.TaskResponse;
import com.lifeos.backend.tasks.dto.TaskListResponse;
import com.lifeos.backend.tasks.dto.TaskStatusRequest;
import com.lifeos.backend.recurrence.RecurrenceService;
import com.lifeos.backend.recurrence.dto.RecurrenceRequest;
import com.lifeos.backend.recurrence.dto.RecurrenceResponse;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tasks")
@Tag(name = "Tasks", description = "Tasks, status actions, and recurring task series")
public class TaskController {
    private final TaskService taskService;
    private final RecurrenceService recurrenceService;
    public TaskController(TaskService taskService, RecurrenceService recurrenceService) { this.taskService = taskService; this.recurrenceService = recurrenceService; }

    @GetMapping
    public TaskListResponse list(Authentication auth,
                                   @RequestParam(required = false) String status,
                                   @RequestParam(required = false) String priority,
                                   @RequestParam(required = false) UUID categoryId,
                                   @RequestParam(required = false) String due,
                                   @RequestParam(required = false) String search,
                                   @RequestParam(required = false) String sort,
                                   @RequestParam(required = false, defaultValue = "asc") String direction,
                                   @RequestParam(defaultValue = "0") int page,
                                   @RequestParam(defaultValue = "50") int size) {
        return taskService.list(auth, status, priority, categoryId, due, search, sort, direction, page, size);
    }

    @GetMapping("/{id}")
    public TaskResponse get(Authentication auth, @PathVariable UUID id) { return taskService.get(auth, id); }

    @PostMapping
    public ResponseEntity<TaskResponse> create(Authentication auth, @Valid @RequestBody TaskRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(taskService.create(auth, request));
    }

    @PutMapping("/{id}")
    public TaskResponse update(Authentication auth, @PathVariable UUID id, @Valid @RequestBody TaskRequest request) {
        return taskService.update(auth, id, request);
    }

    @PatchMapping("/{id}/status")
    public TaskResponse updateStatus(Authentication auth, @PathVariable UUID id, @Valid @RequestBody TaskStatusRequest request) {
        return taskService.updateStatus(auth, id, request.getStatus());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) {
        taskService.delete(auth, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/recurrence") public ResponseEntity<RecurrenceResponse> createRecurrence(Authentication auth,
            @PathVariable UUID id, @Valid @RequestBody RecurrenceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(recurrenceService.createTaskRule(auth, id, request));
    }
    @GetMapping("/{id}/recurrence") public RecurrenceResponse getRecurrence(Authentication auth, @PathVariable UUID id) {
        return recurrenceService.getTaskRule(auth, id);
    }
    @PutMapping("/{id}/recurrence") public RecurrenceResponse updateRecurrence(Authentication auth, @PathVariable UUID id,
            @Valid @RequestBody RecurrenceRequest request) { return recurrenceService.updateTaskRule(auth, id, request); }
    @DeleteMapping("/{id}/recurrence") public ResponseEntity<Void> cancelRecurrence(Authentication auth, @PathVariable UUID id) {
        recurrenceService.cancelTaskSeries(auth, id); return ResponseEntity.noContent().build();
    }
}
