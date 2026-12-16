package com.lifeos.backend.goals;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
class GoalControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void goalProgressUsesLinkedTasksBeforeMilestonesAndTracksCompletion() throws Exception {
        MockHttpSession owner = registerAndLogin("goal-progress@example.com");
        String goalId = createGoal(owner, "Learn Spanish");
        String firstMilestone = addMilestone(owner, goalId, "Complete basics", "COMPLETED");
        addMilestone(owner, goalId, "Practice daily", "NOT_STARTED");
        mockMvc.perform(get("/api/goals/" + goalId).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(50))
                .andExpect(jsonPath("$.milestones[0].id").value(firstMilestone));

        String taskId = createTask(owner, "Vocabulary practice");
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("taskId", taskId))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(0))
                .andExpect(jsonPath("$.linkedTasks.length()").value(1));
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("taskId", taskId))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("DUPLICATE_LINK"));

        mockMvc.perform(patch("/api/tasks/" + taskId + "/status").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/goals/" + goalId).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(100))
                .andExpect(jsonPath("$.linkedTasks[0].status").value("COMPLETED"));
        mockMvc.perform(patch("/api/goals/" + goalId + "/milestones/" + firstMilestone).session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"NOT_STARTED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.completedAt").doesNotExist());
    }

    @Test
    void goalAndTaskOwnershipAreEnforcedAndDeleteCascades() throws Exception {
        MockHttpSession owner = registerAndLogin("goal-owner@example.com");
        MockHttpSession other = registerAndLogin("goal-other@example.com");
        String goalId = createGoal(owner, "Private goal");
        String ownerTaskId = createTask(owner, "Owner task");
        String otherTaskId = createTask(other, "Other task");
        mockMvc.perform(get("/api/goals")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/goals/" + goalId).session(other)).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(other).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("taskId", otherTaskId))))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("taskId", otherTaskId))))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("taskId", ownerTaskId))))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/goals/" + goalId).session(other).with(csrf())).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/goals/" + goalId).session(owner).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/goals/" + goalId).session(owner)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks/" + ownerTaskId).session(owner)).andExpect(status().isOk());
    }

    @Test
    void validatesGoalAndMilestonePayloadsAndSupportsCrud() throws Exception {
        MockHttpSession session = registerAndLogin("goal-validation@example.com");
        mockMvc.perform(post("/api/goals").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\" \"}"))
                .andExpect(status().isBadRequest());
        String goalId = createGoal(session, "Write a book");
        MvcResult updated = mockMvc.perform(put("/api/goals/" + goalId).session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of(
                                "title", "Publish a book", "description", "Draft and edit", "targetDate", "2099-06-01", "status", "IN_PROGRESS"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Publish a book"))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS")).andReturn();
        String milestoneId = addMilestone(session, goalId, "Draft first chapter", "NOT_STARTED");
        mockMvc.perform(get("/api/goals/" + goalId + "/milestones").session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(milestoneId));
        mockMvc.perform(post("/api/goals/" + goalId + "/milestones").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"\"}"))
                .andExpect(status().isBadRequest());
        String body = updated.getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertTrue(objectMapper.readTree(body).get("targetDate").asText().startsWith("2099"));
    }

    private String createGoal(MockHttpSession session, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/goals").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.progressPercent").value(0)).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private String addMilestone(MockHttpSession session, String goalId, String title, String status) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/goals/" + goalId + "/milestones").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(Map.of("title", title, "status", status))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private String createTask(MockHttpSession session, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(get("/api/auth/csrf"));
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Goal User", "email", email, "password", "StrongPass123!"))))
                .andExpect(status().isCreated());
        MvcResult login = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) login.getRequest().getSession(false);
    }
}
