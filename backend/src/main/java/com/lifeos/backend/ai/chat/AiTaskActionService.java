package com.lifeos.backend.ai.chat;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.tasks.TaskPriority;
import com.lifeos.backend.tasks.TaskService;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.tasks.dto.TaskRequest;
import com.lifeos.backend.tasks.dto.TaskResponse;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.time.Instant;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

@Service
public class AiTaskActionService {
    private static final Set<String> UPDATE_FIELDS = Set.of("title", "description", "priority", "dueAt", "estimatedMinutes", "categoryId", "status");
    private final TaskService tasks;
    private final ObjectMapper mapper;
    private final Validator validator;

    public AiTaskActionService(TaskService tasks, ObjectMapper mapper, Validator validator) {
        this.tasks = tasks; this.mapper = mapper; this.validator = validator;
    }

    public void validate(Authentication auth, AiProposalActionType action, UUID targetId, JsonNode payload) {
        if (action == null) {
            if (targetId != null || payload != null) throw invalid("Action metadata requires an action type");
            return;
        }
        switch (action) {
            case COMPLETE_TASK -> {
                if (targetId == null || payload != null) throw invalid("Task completion requires one task ID and no payload");
                requireOpen(tasks.get(auth, targetId));
            }
            case CREATE_TASK -> {
                if (targetId != null || payload == null || !payload.isObject()) throw invalid("Task creation requires a task payload and no target ID");
                TaskRequest create = toTaskRequest(payload);
                if (create.getStatus() != null && create.getStatus() != TaskStatus.PENDING) throw invalid("A new task must start pending");
                create.setStatus(null);
                validateTask(create);
            }
            case UPDATE_TASK -> {
                if (targetId == null || payload == null || !payload.isObject()) throw invalid("Task updates require a target task and changes");
                TaskResponse current = tasks.get(auth, targetId);
                requireExpectedTitle(current, payload.path("expectedTitle").asText());
                validateChanges(current, payload.path("changes"));
            }
            case DELETE_TASK -> {
                if (targetId == null || payload == null || !payload.isObject()) throw invalid("Task deletion requires a target task and reviewed title");
                requireExpectedTitle(tasks.get(auth, targetId), payload.path("expectedTitle").asText());
            }
        }
    }

    public void execute(Authentication auth, AiMessage proposal) {
        switch (proposal.getEffectiveActionType()) {
            case COMPLETE_TASK -> tasks.updateStatus(auth, proposal.getActionTargetId(), TaskStatus.COMPLETED);
            case CREATE_TASK -> {
                TaskRequest create = toTaskRequest(payload(proposal));
                create.setStatus(null);
                validateTask(create);
                tasks.create(auth, create);
            }
            case UPDATE_TASK -> {
                JsonNode data = payload(proposal);
                TaskResponse current = tasks.get(auth, proposal.getActionTargetId());
                requireExpectedTitle(current, data.path("expectedTitle").asText());
                validateChanges(current, data.path("changes"));
                TaskRequest update = merge(current, data.path("changes"));
                validateTask(update);
                tasks.update(auth, proposal.getActionTargetId(), update);
            }
            case DELETE_TASK -> {
                JsonNode data = payload(proposal);
                requireExpectedTitle(tasks.get(auth, proposal.getActionTargetId()), data.path("expectedTitle").asText());
                tasks.delete(auth, proposal.getActionTargetId());
            }
        }
    }

    private void validateChanges(TaskResponse current, JsonNode changes) {
        if (changes == null || !changes.isObject() || changes.isEmpty()) throw invalid("At least one task field must be changed");
        changes.fieldNames().forEachRemaining(field -> { if (!UPDATE_FIELDS.contains(field)) throw invalid("Unsupported task update field: " + field); });
        TaskRequest merged = merge(current, changes);
        validateTask(merged);
        if (merged.getStatus() == TaskStatus.COMPLETED || merged.getStatus() == TaskStatus.CANCELLED)
            throw invalid("Use the task completion or delete action for this status change");
    }

    private TaskRequest merge(TaskResponse current, JsonNode changes) {
        TaskRequest merged = new TaskRequest();
        merged.setTitle(current.title());
        merged.setDescription(current.description());
        merged.setPriority(current.priority());
        merged.setStatus(current.status());
        merged.setDueAt(current.dueAt());
        merged.setEstimatedMinutes(current.estimatedMinutes());
        merged.setCategoryId(current.categoryId());
        if (changes.has("title")) merged.setTitle(textOrNull(changes.get("title")));
        if (changes.has("description")) merged.setDescription(textOrNull(changes.get("description")));
        if (changes.has("priority")) merged.setPriority(changes.get("priority").isNull() ? null : priority(changes.get("priority").asText()));
        if (changes.has("status")) merged.setStatus(changes.get("status").isNull() ? null : status(changes.get("status").asText()));
        if (changes.has("dueAt")) merged.setDueAt(changes.get("dueAt").isNull() ? null : instant(changes.get("dueAt").asText()));
        if (changes.has("estimatedMinutes")) merged.setEstimatedMinutes(changes.get("estimatedMinutes").isNull() ? null : changes.get("estimatedMinutes").asInt());
        if (changes.has("categoryId")) merged.setCategoryId(changes.get("categoryId").isNull() ? null : uuid(changes.get("categoryId").asText()));
        return merged;
    }

    private TaskResponse requireExpectedTitle(TaskResponse current, String expectedTitle) {
        if (expectedTitle == null || expectedTitle.isBlank() || !normalize(current.title()).equals(normalize(expectedTitle)))
            throw new ApiException("TASK_CHANGED_REVIEW_AGAIN", "This task changed after the proposal. Review it again before applying the action.", 409);
        return current;
    }

    private void requireOpen(TaskResponse task) {
        if (task.status() != TaskStatus.PENDING && task.status() != TaskStatus.IN_PROGRESS)
            throw new ApiException("INVALID_PROPOSAL_ACTION", "Only an open task can be proposed for completion", 409);
    }

    private JsonNode payload(AiMessage proposal) {
        if (proposal.getActionPayload() == null) throw invalid("Task action payload is missing");
        try { return mapper.readTree(proposal.getActionPayload()); }
        catch (JsonProcessingException ex) { throw invalid("Task action payload is invalid"); }
    }
    private TaskRequest toTaskRequest(JsonNode payload) {
        try { return mapper.treeToValue(payload, TaskRequest.class); }
        catch (JsonProcessingException ex) { throw invalid("Task action payload is invalid"); }
    }
    private void validateTask(TaskRequest task) {
        Set<ConstraintViolation<TaskRequest>> violations = validator.validate(task);
        if (!violations.isEmpty()) throw invalid("Task fields are invalid: " + violations.iterator().next().getPropertyPath());
        if (task.getEstimatedMinutes() != null && task.getEstimatedMinutes() < 1) throw invalid("Estimated minutes must be positive");
    }
    private String textOrNull(JsonNode value) { return value == null || value.isNull() ? null : value.asText(); }
    private TaskPriority priority(String value) {
        try { return TaskPriority.valueOf(value.toUpperCase(Locale.ROOT)); }
        catch (IllegalArgumentException ex) { throw invalid("Task priority is invalid"); }
    }
    private TaskStatus status(String value) {
        try { return TaskStatus.valueOf(value.toUpperCase(Locale.ROOT)); }
        catch (IllegalArgumentException ex) { throw invalid("Task status is invalid"); }
    }
    private Instant instant(String value) {
        try { return Instant.parse(value); }
        catch (Exception ex) { throw invalid("Task due date must be an ISO instant"); }
    }
    private UUID uuid(String value) {
        try { return UUID.fromString(value); }
        catch (Exception ex) { throw invalid("Task category is invalid"); }
    }
    private String normalize(String value) { return Normalizer.normalize(value, Normalizer.Form.NFKD).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim(); }
    private ApiException invalid(String message) { return new ApiException("INVALID_PROPOSAL_ACTION", message, 400); }
}
