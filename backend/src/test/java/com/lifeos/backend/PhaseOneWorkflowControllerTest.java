package com.lifeos.backend;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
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

@SpringBootTest(properties = "lifeos.reminders.poll-ms=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PhaseOneWorkflowControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired com.lifeos.backend.notifications.ReminderScheduler scheduler;

    @Test
    void registeredUserCanCompleteTaskGoalAppointmentReminderAndReturnToPersistedSessionData() throws Exception {
        MockHttpSession owner = registerAndLogin("phase-one-workflow@example.com");

        String categoryId = id(mockMvc.perform(post("/api/categories").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("name", "Health"))))
                .andExpect(status().isCreated()).andReturn());

        String taskId = id(mockMvc.perform(post("/api/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of(
                                "title", "Book annual checkup", "priority", "HIGH", "categoryId", categoryId,
                                "dueAt", "2099-06-01T09:00:00Z"))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.categoryName").value("Health")).andReturn());

        String goalId = id(mockMvc.perform(post("/api/goals").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("title", "Improve my health"))))
                .andExpect(status().isCreated()).andReturn());
        mockMvc.perform(post("/api/goals/" + goalId + "/milestones").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("title", "Schedule checkup"))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/goals/" + goalId + "/tasks").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("taskId", taskId))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(0));
        mockMvc.perform(patch("/api/tasks/" + taskId + "/status").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        mockMvc.perform(get("/api/goals/" + goalId).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressPercent").value(100))
                .andExpect(jsonPath("$.milestones.length()").value(1))
                .andExpect(jsonPath("$.linkedTasks[0].status").value("COMPLETED"));

        Instant eventStart = Instant.now().minusSeconds(3600).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        String eventId = id(mockMvc.perform(post("/api/calendar/events").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of(
                                "title", "Annual checkup", "startAt", eventStart.toString(),
                                "endAt", eventStart.plusSeconds(1800).toString(), "eventType", "APPOINTMENT"))))
                .andExpect(status().isCreated()).andReturn());
        mockMvc.perform(post("/api/reminders").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("type", "APPOINTMENT", "eventId", eventId, "leadMinutes", 0))))
                .andExpect(status().isCreated());

        scheduler.processDueReminders();
        MvcResult notificationResult = mockMvc.perform(get("/api/notifications").session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Annual checkup")).andReturn();
        String notificationId = objectMapper.readTree(notificationResult.getResponse().getContentAsString()).get(0).get("id").asText();
        mockMvc.perform(get("/api/notifications/unread-count").session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.count").value(1));

        // A second scheduler cycle must not create a duplicate notification.
        scheduler.processDueReminders();
        mockMvc.perform(get("/api/notifications").session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(post("/api/auth/logout").session(owner).with(csrf())).andExpect(status().isOk());
        MockHttpSession returnedSession = login("phase-one-workflow@example.com");
        mockMvc.perform(get("/api/tasks/" + taskId).session(returnedSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        mockMvc.perform(get("/api/calendar/events/" + eventId).session(returnedSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Annual checkup"));
        mockMvc.perform(get("/api/notifications").session(returnedSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(notificationId));

        MockHttpSession otherUser = registerAndLogin("phase-one-other@example.com");
        mockMvc.perform(get("/api/tasks").session(otherUser)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(0));
        mockMvc.perform(get("/api/tasks/" + taskId).session(otherUser)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/goals/" + goalId).session(otherUser)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/calendar/events/" + eventId).session(otherUser)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/reminders").session(otherUser)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/notifications").session(otherUser)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(patch("/api/notifications/" + notificationId).session(otherUser).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"read\":true}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks")).andExpect(status().isUnauthorized());
    }

    @Test
    void workflowRejectsInvalidRequestsDuplicateCategoriesAndWritesWithoutCsrf() throws Exception {
        MockHttpSession owner = registerAndLogin("phase-one-validation@example.com");
        String categoryBody = json(Map.of("name", "Health"));
        mockMvc.perform(post("/api/categories").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(categoryBody))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/categories").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(categoryBody))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("CATEGORY_EXISTS"));
        mockMvc.perform(post("/api/tasks").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\" \"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
        mockMvc.perform(post("/api/tasks").session(owner).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"CSRF check\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
        mockMvc.perform(post("/api/calendar/events").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("title", "Bad time", "startAt", "2099-06-02T11:00:00Z",
                                "endAt", "2099-06-02T10:00:00Z", "eventType", "EVENT"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/reminders").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"APPOINTMENT\",\"leadMinutes\":10}"))
                .andExpect(status().isBadRequest());
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("name", "Workflow User", "email", email, "password", "StrongPass123!"))))
                .andExpect(status().isCreated());
        return login(email);
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    private String json(Object value) throws Exception { return objectMapper.writeValueAsString(value); }

    private String id(MvcResult result) throws Exception {
        JsonNode response = objectMapper.readTree(result.getResponse().getContentAsString());
        return response.get("id").asText();
    }
}
