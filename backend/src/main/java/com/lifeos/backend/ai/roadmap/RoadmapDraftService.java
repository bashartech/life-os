package com.lifeos.backend.ai.roadmap;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.goals.GoalService;
import com.lifeos.backend.goals.dto.GoalRequest;
import com.lifeos.backend.goals.dto.LinkTaskRequest;
import com.lifeos.backend.goals.dto.MilestoneRequest;
import com.lifeos.backend.tasks.TaskPriority;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.tasks.TaskService;
import com.lifeos.backend.tasks.dto.TaskRequest;
import com.lifeos.backend.users.User;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RoadmapDraftService {
    private final AuthService auth;
    private final RoadmapDraftRepository drafts;
    private final GoalService goals;
    private final TaskService tasks;
    private final TaskRepository taskRepository;
    private final ObjectMapper mapper;
    private final Validator validator;

    public RoadmapDraftService(AuthService auth, RoadmapDraftRepository drafts, GoalService goals,
                               TaskService tasks, TaskRepository taskRepository, ObjectMapper mapper, Validator validator) {
        this.auth = auth; this.drafts = drafts; this.goals = goals; this.tasks = tasks;
        this.taskRepository = taskRepository; this.mapper = mapper; this.validator = validator;
    }

    @Transactional(readOnly = true)
    public List<RoadmapDraftResponse> list(Authentication authentication) {
        User user = auth.currentUser(authentication);
        return drafts.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream().map(this::response).toList();
    }

    @Transactional
    public RoadmapDraftResponse create(Authentication authentication, RoadmapDraftRequest request) {
        User user = auth.currentUser(authentication);
        validate(request.plan(), ZoneId.of(user.getTimezone()));
        RoadmapDraft draft = new RoadmapDraft();
        draft.setUser(user);
        draft.setTitle(request.plan().goal().title().trim());
        draft.setPayload(serialize(request.plan()));
        return response(drafts.save(draft));
    }

    @Transactional
    public RoadmapDraftResponse update(Authentication authentication, UUID id, RoadmapDraftRequest request) {
        RoadmapDraft draft = owned(authentication, id);
        if (draft.getStatus() != RoadmapStatus.DRAFT) throw new ApiException("ROADMAP_ALREADY_APPROVED", "An approved roadmap cannot be edited", 409);
        validate(request.plan(), ZoneId.of(draft.getUser().getTimezone()));
        draft.setTitle(request.plan().goal().title().trim());
        draft.setPayload(serialize(request.plan()));
        return response(drafts.save(draft));
    }

    @Transactional
    public RoadmapDraftResponse approve(Authentication authentication, UUID id) {
        User user = auth.currentUser(authentication);
        RoadmapDraft draft = drafts.findOwnedForUpdate(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Roadmap draft not found", 404));
        if (draft.getStatus() == RoadmapStatus.APPROVED) return response(draft);
        RoadmapPlan plan = deserialize(draft.getPayload());
        validate(plan, ZoneId.of(user.getTimezone()));

        var goal = goals.create(authentication, new GoalRequest(plan.goal().title(), plan.goal().description(), null,
                plan.goal().targetDate(), null));
        for (RoadmapPlan.MilestonePlan milestonePlan : plan.milestones()) {
            goals.addMilestone(authentication, goal.id(), new MilestoneRequest(milestonePlan.title(),
                    milestonePlan.description(), milestonePlan.dueDate(), null));
            for (RoadmapPlan.TaskPlan taskPlan : milestonePlan.tasks()) {
                if (taskRepository.existsByUserIdAndTitleIgnoreCaseAndStatusIn(user.getId(), taskPlan.title(),
                        List.of(TaskStatus.PENDING, TaskStatus.IN_PROGRESS)))
                    throw new ApiException("DUPLICATE_ROADMAP_TASK", "An open task with this title already exists: " + taskPlan.title(), 409);
                TaskRequest taskRequest = new TaskRequest();
                taskRequest.setTitle(taskPlan.title());
                taskRequest.setDescription(taskPlan.description());
                taskRequest.setPriority(TaskPriority.valueOf(taskPlan.priority().toUpperCase(Locale.ROOT)));
                taskRequest.setDueAt(taskPlan.dueAt());
                taskRequest.setEstimatedMinutes(taskPlan.estimatedMinutes());
                var task = tasks.create(authentication, taskRequest);
                goals.linkTask(authentication, goal.id(), new LinkTaskRequest(task.id()));
            }
        }
        draft.setStatus(RoadmapStatus.APPROVED);
        draft.setApprovedGoalId(goal.id());
        return response(drafts.save(draft));
    }

    @Transactional
    public void delete(Authentication authentication, UUID id) {
        RoadmapDraft draft = owned(authentication, id);
        if (draft.getStatus() == RoadmapStatus.APPROVED) throw new ApiException("ROADMAP_ALREADY_APPROVED", "An approved roadmap cannot be deleted here", 409);
        drafts.delete(draft);
    }

    private void validate(RoadmapPlan plan, ZoneId timezone) {
        if (plan == null || plan.goal() == null) throw invalid("A roadmap must include a goal.");
        Set<ConstraintViolation<RoadmapPlan>> violations = validator.validate(plan);
        if (!violations.isEmpty()) throw invalid("Roadmap fields are invalid: " + violations.iterator().next().getPropertyPath());
        int taskCount = 0;
        long estimatedMinutes = 0;
        boolean everyTaskHasEstimate = true;
        if (plan.goal().targetDate() != null && plan.goal().targetDate().isBefore(LocalDate.now(timezone)))
            throw invalid("The goal target date must not be in the past.");
        LocalDate previousMilestoneDate = null;
        Set<String> titles = new HashSet<>();
        Set<String> earlierTaskTitles = new HashSet<>();
        Map<String, java.time.Instant> earlierTaskDates = new HashMap<>();
        for (RoadmapPlan.MilestonePlan milestone : plan.milestones()) {
            if (milestone.dueDate() != null) {
                if (previousMilestoneDate != null && milestone.dueDate().isBefore(previousMilestoneDate))
                    throw invalid("Milestone dates must be in chronological order.");
                if (plan.goal().targetDate() != null && milestone.dueDate().isAfter(plan.goal().targetDate()))
                    throw invalid("A milestone cannot be due after the goal target date.");
                previousMilestoneDate = milestone.dueDate();
            }
            for (RoadmapPlan.TaskPlan task : milestone.tasks()) {
                taskCount++;
                if (task.priority() == null) throw invalid("Each roadmap task needs a priority.");
                try { TaskPriority.valueOf(task.priority().toUpperCase(Locale.ROOT)); }
                catch (IllegalArgumentException ex) { throw invalid("A roadmap task has an unsupported priority."); }
                if (task.estimatedMinutes() != null && task.estimatedMinutes() < 1)
                    throw invalid("Estimated task durations must be positive.");
                if (task.estimatedMinutes() == null) everyTaskHasEstimate = false;
                else estimatedMinutes += task.estimatedMinutes();
                String normalized = task.title().trim().toLowerCase(Locale.ROOT);
                if (!titles.add(normalized)) throw invalid("Roadmap task titles must be unique.");
                if (task.dependsOn() != null) {
                    for (String dependency : task.dependsOn()) {
                        String dependencyTitle = dependency == null ? "" : dependency.trim().toLowerCase(Locale.ROOT);
                        if (!earlierTaskTitles.contains(dependencyTitle))
                            throw invalid("Task dependencies must refer to an earlier task in this roadmap.");
                        java.time.Instant dependencyDate = earlierTaskDates.get(dependencyTitle);
                        if (dependencyDate != null && task.dueAt() != null && task.dueAt().isBefore(dependencyDate))
                            throw invalid("A dependent task cannot be due before its prerequisite.");
                    }
                }
                LocalDate taskDueDate = task.dueAt() == null ? null : task.dueAt().atZone(timezone).toLocalDate();
                if (milestone.dueDate() != null && taskDueDate != null && taskDueDate.isAfter(milestone.dueDate()))
                    throw invalid("A task cannot be scheduled after its milestone due date.");
                if (plan.goal().targetDate() != null && taskDueDate != null && taskDueDate.isAfter(plan.goal().targetDate()))
                    throw invalid("A task cannot be scheduled after the goal target date.");
                earlierTaskTitles.add(normalized);
                earlierTaskDates.put(normalized, task.dueAt());
            }
        }
        if (taskCount == 0 || taskCount > 60) throw invalid("A roadmap must contain between 1 and 60 tasks.");
        if (plan.availableHoursPerWeek() != null && plan.goal().targetDate() != null) {
            long weeks = ChronoUnit.WEEKS.between(LocalDate.now(timezone), plan.goal().targetDate());
            if (weeks < 0) throw invalid("The goal target date must not be in the past.");
            if (!everyTaskHasEstimate) throw invalid("Add estimates to every task to validate workload against your weekly availability.");
            long availableMinutes = Math.max(1, weeks) * plan.availableHoursPerWeek() * 60L;
            if (estimatedMinutes > availableMinutes) throw invalid("The roadmap's estimated workload exceeds the available hours before the target date.");
        }
    }

    private RoadmapDraft owned(Authentication authentication, UUID id) {
        User user = auth.currentUser(authentication);
        return drafts.findByIdAndUserId(id, user.getId()).orElseThrow(() -> new ApiException("NOT_FOUND", "Roadmap draft not found", 404));
    }
    private RoadmapPlan deserialize(String payload) {
        try { return mapper.readValue(payload, RoadmapPlan.class); }
        catch (JsonProcessingException ex) { throw new ApiException("INVALID_ROADMAP", "The saved roadmap draft is invalid", 409); }
    }
    private String serialize(RoadmapPlan plan) {
        try { return mapper.writeValueAsString(plan); }
        catch (JsonProcessingException ex) { throw new ApiException("INVALID_ROADMAP", "The roadmap could not be saved", 400); }
    }
    private RoadmapDraftResponse response(RoadmapDraft draft) {
        return new RoadmapDraftResponse(draft.getId(), draft.getTitle(), deserialize(draft.getPayload()), draft.getStatus(),
                draft.getApprovedGoalId(), draft.getCreatedAt(), draft.getUpdatedAt());
    }
    private ApiException invalid(String message) { return new ApiException("INVALID_ROADMAP", message, 400); }
}
