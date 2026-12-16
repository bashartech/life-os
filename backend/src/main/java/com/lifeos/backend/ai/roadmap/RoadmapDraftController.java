package com.lifeos.backend.ai.roadmap;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai/roadmaps")
public class RoadmapDraftController {
    private final RoadmapDraftService service;
    public RoadmapDraftController(RoadmapDraftService service) { this.service = service; }

    @GetMapping public List<RoadmapDraftResponse> list(Authentication auth) { return service.list(auth); }
    @PostMapping public ResponseEntity<RoadmapDraftResponse> create(Authentication auth, @Valid @RequestBody RoadmapDraftRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(auth, request));
    }
    @PutMapping("/{id}") public RoadmapDraftResponse update(Authentication auth, @PathVariable UUID id,
                                                               @Valid @RequestBody RoadmapDraftRequest request) {
        return service.update(auth, id, request);
    }
    @PostMapping("/{id}/approve") public RoadmapDraftResponse approve(Authentication auth, @PathVariable UUID id) {
        return service.approve(auth, id);
    }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) {
        service.delete(auth, id); return ResponseEntity.noContent().build();
    }
}
