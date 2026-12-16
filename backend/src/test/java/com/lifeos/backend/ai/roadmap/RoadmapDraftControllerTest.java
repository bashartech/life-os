package com.lifeos.backend.ai.roadmap;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RoadmapDraftControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper mapper;

    @Test
    void draftDoesNotCreateCoreRecordsUntilApprovalAndApprovalIsIdempotent() throws Exception {
        MockHttpSession owner = login("roadmap-owner@example.com");
        MockHttpSession other = login("roadmap-other@example.com");
        MvcResult created = mockMvc.perform(post("/api/ai/roadmaps").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(Map.of("plan", plan()))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.plan.milestones.length()").value(1)).andReturn();
        String id = mapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(get("/api/goals").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(0));
        mockMvc.perform(post("/api/ai/roadmaps/" + id + "/approve").session(other).with(csrf()))
                .andExpect(status().isNotFound());
        MvcResult approved = mockMvc.perform(post("/api/ai/roadmaps/" + id + "/approve").session(owner).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.approvedGoalId").isNotEmpty()).andReturn();
        String goalId = mapper.readTree(approved.getResponse().getContentAsString()).get("approvedGoalId").asText();
        mockMvc.perform(get("/api/goals/" + goalId).session(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Prepare for certification"))
                .andExpect(jsonPath("$.milestones", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.linkedTasks", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.linkedTasks[0].title").value("Review fundamentals"));
        mockMvc.perform(post("/api/ai/roadmaps/" + id + "/approve").session(owner).with(csrf())).andExpect(status().isOk());
        mockMvc.perform(get("/api/goals").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)));
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
    }

    @Test
    void rejectsDuplicateTaskTitlesAndRequiresCsrfForDraftWrites() throws Exception {
        MockHttpSession owner = login("roadmap-validation@example.com");
        mockMvc.perform(post("/api/ai/roadmaps").session(owner).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("plan", plan())))).andExpect(status().isForbidden());
        Map<String, Object> invalid = Map.of("goal", Map.of("title", "Repeated"),
                "milestones", List.of(Map.of("title", "Phase", "tasks", List.of(
                        Map.of("title", "Same task", "priority", "HIGH"),
                        Map.of("title", "Same task", "priority", "LOW")))));
        mockMvc.perform(post("/api/ai/roadmaps").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("plan", invalid))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error.code").value("INVALID_ROADMAP"));
    }

    @Test
    void approvalRejectsExistingOpenTaskDuplicatesWithoutPartialWrites() throws Exception {
        MockHttpSession owner = login("roadmap-dedupe@example.com");
        mockMvc.perform(post("/api/tasks").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("title", "Review fundamentals"))))
                .andExpect(status().isCreated());
        MvcResult created = mockMvc.perform(post("/api/ai/roadmaps").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(Map.of("plan", plan()))))
                .andExpect(status().isCreated()).andReturn();
        String id = mapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/ai/roadmaps/" + id + "/approve").session(owner).with(csrf()))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("DUPLICATE_ROADMAP_TASK"));
        mockMvc.perform(get("/api/goals").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
        mockMvc.perform(get("/api/ai/roadmaps").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$[0].status").value("DRAFT"));
    }

    private Map<String, Object> plan() {
        return Map.of("goal", Map.of("title", "Prepare for certification", "description", "Study plan"),
                "milestones", List.of(Map.of("title", "Foundation", "description", "", "tasks", List.of(
                        Map.of("title", "Review fundamentals", "description", "Read notes", "priority", "HIGH", "estimatedMinutes", 90)))));
    }

    private MockHttpSession login(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("name", "Roadmap Test", "email", email, "password", "password123", "timezone", "UTC"))))
                .andExpect(status().isCreated());
        MvcResult response = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) response.getRequest().getSession(false);
    }
}
