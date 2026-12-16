package com.lifeos.backend.goals;

import com.lifeos.backend.goals.dto.GoalRequest;
import com.lifeos.backend.goals.dto.GoalResponse;
import com.lifeos.backend.goals.dto.GoalResponse.MilestoneResponse;
import com.lifeos.backend.goals.dto.LinkTaskRequest;
import com.lifeos.backend.goals.dto.MilestonePatchRequest;
import com.lifeos.backend.goals.dto.MilestoneRequest;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/goals")
@Tag(name = "Goals", description = "Goals, milestones, and linked tasks")
public class GoalController {
    private final GoalService goalService;
    public GoalController(GoalService goalService) { this.goalService = goalService; }

    @GetMapping public List<GoalResponse> list(Authentication auth) { return goalService.list(auth); }
    @GetMapping("/{id}") public GoalResponse get(Authentication auth, @PathVariable UUID id) { return goalService.get(auth, id); }
    @PostMapping public ResponseEntity<GoalResponse> create(Authentication auth, @Valid @RequestBody GoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(goalService.create(auth, request));
    }
    @PutMapping("/{id}") public GoalResponse update(Authentication auth, @PathVariable UUID id, @Valid @RequestBody GoalRequest request) {
        return goalService.update(auth, id, request);
    }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) {
        goalService.delete(auth, id); return ResponseEntity.noContent().build();
    }
    @PostMapping("/{id}/milestones") public ResponseEntity<MilestoneResponse> addMilestone(Authentication auth, @PathVariable UUID id,
                                                                                                 @Valid @RequestBody MilestoneRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(goalService.addMilestone(auth, id, request));
    }
    @GetMapping("/{id}/milestones") public List<MilestoneResponse> milestones(Authentication auth, @PathVariable UUID id) {
        return goalService.listMilestones(auth, id);
    }
    @PatchMapping("/{id}/milestones/{milestoneId}") public MilestoneResponse updateMilestone(Authentication auth,
            @PathVariable UUID id, @PathVariable UUID milestoneId, @Valid @RequestBody MilestonePatchRequest request) {
        return goalService.updateMilestone(auth, id, milestoneId, request);
    }
    @PostMapping("/{id}/tasks") public GoalResponse linkTask(Authentication auth, @PathVariable UUID id,
                                                               @Valid @RequestBody LinkTaskRequest request) {
        return goalService.linkTask(auth, id, request);
    }
    @DeleteMapping("/{id}/tasks/{taskId}") public ResponseEntity<Void> unlinkTask(Authentication auth,
            @PathVariable UUID id, @PathVariable UUID taskId) {
        goalService.unlinkTask(auth, id, taskId); return ResponseEntity.noContent().build();
    }
}
