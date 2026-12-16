package com.lifeos.backend.goals;

import com.lifeos.backend.auth.AuthService;
import com.lifeos.backend.common.error.ApiException;
import com.lifeos.backend.goals.dto.GoalRequest;
import com.lifeos.backend.goals.dto.GoalResponse;
import com.lifeos.backend.goals.dto.GoalResponse.LinkedTaskResponse;
import com.lifeos.backend.goals.dto.GoalResponse.MilestoneResponse;
import com.lifeos.backend.goals.dto.LinkTaskRequest;
import com.lifeos.backend.goals.dto.MilestonePatchRequest;
import com.lifeos.backend.goals.dto.MilestoneRequest;
import com.lifeos.backend.tasks.Task;
import com.lifeos.backend.tasks.TaskRepository;
import com.lifeos.backend.tasks.TaskStatus;
import com.lifeos.backend.users.User;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoalService {
    private final GoalRepository goalRepository;
    private final MilestoneRepository milestoneRepository;
    private final GoalTaskRepository goalTaskRepository;
    private final TaskRepository taskRepository;
    private final AuthService authService;

    public GoalService(GoalRepository goalRepository, MilestoneRepository milestoneRepository,
                       GoalTaskRepository goalTaskRepository, TaskRepository taskRepository, AuthService authService) {
        this.goalRepository = goalRepository;
        this.milestoneRepository = milestoneRepository;
        this.goalTaskRepository = goalTaskRepository;
        this.taskRepository = taskRepository;
        this.authService = authService;
    }

    @Transactional(readOnly = true)
    public List<GoalResponse> list(Authentication auth) {
        User user = authService.currentUser(auth);
        return goalRepository.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public GoalResponse get(Authentication auth, UUID id) {
        return toResponse(ownedGoal(id, authService.currentUser(auth)));
    }

    @Transactional
    public GoalResponse create(Authentication auth, GoalRequest request) {
        Goal goal = new Goal();
        goal.setUser(authService.currentUser(auth));
        apply(goal, request, true);
        return toResponse(goalRepository.save(goal));
    }

    @Transactional
    public GoalResponse update(Authentication auth, UUID id, GoalRequest request) {
        Goal goal = ownedGoal(id, authService.currentUser(auth));
        apply(goal, request, false);
        return toResponse(goalRepository.save(goal));
    }

    @Transactional
    public void delete(Authentication auth, UUID id) {
        goalRepository.delete(ownedGoal(id, authService.currentUser(auth)));
    }

    @Transactional
    public MilestoneResponse addMilestone(Authentication auth, UUID goalId, MilestoneRequest request) {
        Goal goal = ownedGoal(goalId, authService.currentUser(auth));
        Milestone milestone = new Milestone();
        milestone.setGoal(goal);
        milestone.setTitle(request.title().trim());
        milestone.setDescription(clean(request.description()));
        milestone.setDueDate(request.dueDate());
        milestone.setStatus(request.status() == null ? MilestoneStatus.NOT_STARTED : request.status());
        milestone.setCompletedAt(milestone.getStatus() == MilestoneStatus.COMPLETED ? Instant.now() : null);
        return toMilestone(milestoneRepository.save(milestone));
    }

    @Transactional(readOnly = true)
    public List<MilestoneResponse> listMilestones(Authentication auth, UUID goalId) {
        Goal goal = ownedGoal(goalId, authService.currentUser(auth));
        return milestoneRepository.findAllByGoalIdOrderByDueDateAscCreatedAtAsc(goal.getId()).stream().map(this::toMilestone).toList();
    }

    @Transactional
    public MilestoneResponse updateMilestone(Authentication auth, UUID goalId, UUID milestoneId, MilestonePatchRequest request) {
        Goal goal = ownedGoal(goalId, authService.currentUser(auth));
        Milestone milestone = milestoneRepository.findByIdAndGoalId(milestoneId, goal.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Milestone not found", 404));
        if (request.title() != null) {
            if (request.title().isBlank()) throw new ApiException("VALIDATION_ERROR", "title must not be blank", 400);
            milestone.setTitle(request.title().trim());
        }
        if (request.description() != null) milestone.setDescription(clean(request.description()));
        if (request.dueDate() != null) milestone.setDueDate(request.dueDate());
        if (request.status() != null) {
            milestone.setStatus(request.status());
            milestone.setCompletedAt(request.status() == MilestoneStatus.COMPLETED ?
                    (milestone.getCompletedAt() == null ? Instant.now() : milestone.getCompletedAt()) : null);
        }
        return toMilestone(milestoneRepository.save(milestone));
    }

    @Transactional
    public GoalResponse linkTask(Authentication auth, UUID goalId, LinkTaskRequest request) {
        User user = authService.currentUser(auth);
        Goal goal = ownedGoal(goalId, user);
        Task task = taskRepository.findByIdAndUserId(request.taskId(), user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Task not found", 404));
        if (goalTaskRepository.findByGoalIdAndTaskId(goal.getId(), task.getId()).isPresent()) {
            throw new ApiException("DUPLICATE_LINK", "Task is already linked to this goal", 409);
        }
        goalTaskRepository.save(new GoalTask(goal, task));
        return toResponse(goal);
    }

    @Transactional
    public void unlinkTask(Authentication auth, UUID goalId, UUID taskId) {
        Goal goal = ownedGoal(goalId, authService.currentUser(auth));
        if (goalTaskRepository.findByGoalIdAndTaskId(goal.getId(), taskId).isEmpty()) {
            throw new ApiException("NOT_FOUND", "Goal task link not found", 404);
        }
        goalTaskRepository.deleteByGoalIdAndTaskId(goal.getId(), taskId);
    }

    private void apply(Goal goal, GoalRequest request, boolean create) {
        goal.setTitle(request.title().trim());
        goal.setDescription(clean(request.description()));
        goal.setCategory(clean(request.category()));
        goal.setTargetDate(request.targetDate());
        if (request.status() != null) goal.setStatus(request.status());
        else if (create) goal.setStatus(GoalStatus.NOT_STARTED);
    }

    private Goal ownedGoal(UUID id, User user) {
        return goalRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("NOT_FOUND", "Goal not found", 404));
    }

    private GoalResponse toResponse(Goal goal) {
        List<MilestoneResponse> milestones = milestoneRepository.findAllByGoalIdOrderByDueDateAscCreatedAtAsc(goal.getId())
                .stream().map(this::toMilestone).toList();
        List<LinkedTaskResponse> tasks = goalTaskRepository.findAllByGoalIdOrderByCreatedAtAsc(goal.getId()).stream()
                .map(link -> new LinkedTaskResponse(link.getTask().getId(), link.getTask().getTitle(), link.getTask().getStatus())).toList();
        int progress = progress(goal);
        return new GoalResponse(goal.getId(), goal.getTitle(), goal.getDescription(), goal.getCategory(), goal.getTargetDate(),
                goal.getStatus(), progress, milestones, tasks, goal.getCreatedAt(), goal.getUpdatedAt());
    }

    private int progress(Goal goal) {
        if (goal.getStatus() == GoalStatus.COMPLETED) return 100;
        long taskCount = goalTaskRepository.countByGoalId(goal.getId());
        if (taskCount > 0) return percentage(goalTaskRepository.countByGoalIdAndTaskStatus(goal.getId(), TaskStatus.COMPLETED), taskCount);
        long milestoneCount = milestoneRepository.countByGoalId(goal.getId());
        if (milestoneCount > 0) return percentage(milestoneRepository.countByGoalIdAndStatus(goal.getId(), MilestoneStatus.COMPLETED), milestoneCount);
        return 0;
    }

    private int percentage(long completed, long total) { return (int) Math.round(completed * 100.0 / total); }
    private String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private MilestoneResponse toMilestone(Milestone m) { return new MilestoneResponse(m.getId(), m.getTitle(), m.getDescription(), m.getDueDate(), m.getStatus(), m.getCompletedAt()); }

    @Transactional(readOnly = true)
    public List<Goal> dashboardActiveGoals(UUID userId) {
        return goalRepository.findAllByUserIdOrderByUpdatedAtDesc(userId).stream()
                .filter(g -> g.getStatus() == GoalStatus.NOT_STARTED || g.getStatus() == GoalStatus.IN_PROGRESS).toList();
    }

    @Transactional(readOnly = true)
    public int dashboardProgress(Goal goal) { return progress(goal); }
}
