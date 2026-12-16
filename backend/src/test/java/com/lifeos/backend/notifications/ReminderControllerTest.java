package com.lifeos.backend.notifications;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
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
class ReminderControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired ReminderScheduler scheduler;

    @Test
    void deadlineAndCustomRemindersDeliverOnceAndNotificationsCanBeRead() throws Exception {
        MockHttpSession session = registerAndLogin("reminders-delivery@example.com");
        Instant dueAt = Instant.now().plusSeconds(86400).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        String taskId = createTask(session, "Submit report", dueAt.toString());
        mockMvc.perform(post("/api/reminders").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "TASK_DEADLINE", "taskId", taskId, "leadMinutes", 60))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.scheduledAt").value(dueAt.minusSeconds(3600).toString()));
        mockMvc.perform(post("/api/reminders").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "CUSTOM", "taskId", taskId, "scheduledAt", Instant.now().minusSeconds(60).toString()))))
                .andExpect(status().isCreated());

        scheduler.processDueReminders();
        String notificationId = mockMvc.perform(get("/api/notifications").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].title").value("Submit report"))
                .andReturn().getResponse().getContentAsString();
        String id = objectMapper.readTree(notificationId).get(0).get("id").asText();
        mockMvc.perform(get("/api/notifications/unread-count").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(1));
        mockMvc.perform(patch("/api/notifications/" + id).session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"read\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.readAt").isNotEmpty());
        scheduler.processDueReminders();
        mockMvc.perform(get("/api/notifications").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/notifications/unread-count").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void remindersValidateResourceOwnershipAndCancellation() throws Exception {
        MockHttpSession owner = registerAndLogin("reminders-owner@example.com");
        MockHttpSession other = registerAndLogin("reminders-other@example.com");
        String taskId = createTask(owner, "Pay bill", Instant.now().plusSeconds(3600).toString());
        mockMvc.perform(post("/api/reminders").session(other).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "TASK_DEADLINE", "taskId", taskId, "leadMinutes", 30))))
                .andExpect(status().isNotFound());
        MvcResult created = mockMvc.perform(post("/api/reminders").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "TASK_DEADLINE", "taskId", taskId, "leadMinutes", 30))))
                .andExpect(status().isCreated()).andReturn();
        String id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(delete("/api/reminders/" + id).session(owner).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/reminders").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void taskDeadlineReminderIsCopiedToGeneratedRecurringOccurrences() throws Exception {
        MockHttpSession session = registerAndLogin("reminders-recurring@example.com");
        LocalDate start = LocalDate.now(ZoneId.of("UTC")).plusDays(3);
        String taskId = createTask(session, "Practice", start + "T09:00:00Z");
        mockMvc.perform(post("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("frequency", "DAILY", "interval", 1,
                                "timezone", "UTC", "endDate", start.plusDays(2).toString()))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/reminders").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "TASK_DEADLINE", "taskId", taskId, "leadMinutes", 20))))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/reminders").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
    }

    private String createTask(MockHttpSession session, String title, String dueAt) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "dueAt", dueAt))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }
    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Reminder User", "email", email, "password", "StrongPass123!"))))
                .andExpect(status().isCreated());
        return (MockHttpSession) mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
}
