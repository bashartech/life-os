package com.lifeos.backend.recurrence;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecurrenceControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void taskOccurrencesAreIdempotentAndSeriesEditsPreserveSingleOccurrenceOverrides() throws Exception {
        MockHttpSession session = registerAndLogin("recurrence-task@example.com");
        LocalDate start = LocalDate.now(ZoneId.of("UTC")).plusDays(2);
        String taskId = createTask(session, "Run", start + "T09:00:00Z");
        createTaskRule(session, taskId, Map.of("frequency", "DAILY", "interval", 1, "timezone", "UTC", "endDate", start.plusDays(7).toString()));

        JsonNode firstList = taskList(session);
        org.junit.jupiter.api.Assertions.assertEquals(8, firstList.get("items").size());
        mockMvc.perform(get("/api/dashboard").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.taskTotals").value(8));
        String occurrenceId = firstList.get("items").get(1).get("id").asText();
        mockMvc.perform(patch("/api/tasks/" + occurrenceId + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(8));

        mockMvc.perform(put("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("frequency", "DAILY", "interval", 2, "timezone", "UTC", "endDate", start.plusDays(7).toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.interval").value(2));
        JsonNode editedList = taskList(session);
        org.junit.jupiter.api.Assertions.assertEquals(5, editedList.get("items").size());
        org.junit.jupiter.api.Assertions.assertTrue(containsStatus(editedList, "COMPLETED"));

        mockMvc.perform(delete("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf())).andExpect(status().isNoContent());
        JsonNode cancelled = taskList(session);
        org.junit.jupiter.api.Assertions.assertEquals(5, cancelled.get("items").size());
        org.junit.jupiter.api.Assertions.assertEquals(3, countStatus(cancelled, "CANCELLED"));
        mockMvc.perform(get("/api/tasks/" + taskId + "/recurrence").session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void recurringEventsKeepWallTimeAcrossDstAndCanBeCancelled() throws Exception {
        MockHttpSession session = registerAndLogin("recurrence-event@example.com");
        String eventId = createEvent(session, "Weekly call", "2027-03-07T07:30:00Z", "2027-03-07T08:30:00Z");
        createEventRule(session, eventId, Map.of("frequency", "WEEKLY", "interval", 1,
                "daysOfWeek", new String[]{"SUNDAY"}, "endDate", "2027-03-21", "timezone", "America/New_York"));
        mockMvc.perform(get("/api/dashboard").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.upcomingAppointments.length()").value(3));

        mockMvc.perform(get("/api/calendar/events").session(session).param("from", "2027-03-01T00:00:00Z").param("to", "2027-03-29T00:00:00Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[1].startAt").value("2027-03-14T07:30:00Z"))
                .andExpect(jsonPath("$[2].startAt").value("2027-03-21T06:30:00Z"));
        mockMvc.perform(get("/api/calendar/events").session(session).param("from", "2027-03-01T00:00:00Z").param("to", "2027-03-29T00:00:00Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
        mockMvc.perform(delete("/api/calendar/events/" + eventId + "/recurrence").session(session).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/dashboard").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.upcomingAppointments.length()").value(1));
        mockMvc.perform(get("/api/calendar/events").session(session).param("from", "2027-03-01T00:00:00Z").param("to", "2027-03-29T00:00:00Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[1].status").value("CANCELLED"))
                .andExpect(jsonPath("$[2].status").value("CANCELLED"));
    }

    @Test
    void recurrenceValidationAndOwnershipAreEnforced() throws Exception {
        MockHttpSession owner = registerAndLogin("recurrence-owner@example.com");
        MockHttpSession other = registerAndLogin("recurrence-other@example.com");
        String task = createTask(owner, "No due date", null);
        mockMvc.perform(post("/api/tasks/" + task + "/recurrence").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"frequency\":\"DAILY\",\"interval\":1,\"timezone\":\"UTC\"}"))
                .andExpect(status().isBadRequest());
        String datedTask = createTask(owner, "Weekly task", LocalDate.now(ZoneId.of("UTC")).plusDays(1) + "T09:00:00Z");
        mockMvc.perform(post("/api/tasks/" + datedTask + "/recurrence").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("frequency", "DAILY", "interval", 0, "timezone", "UTC"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/tasks/" + datedTask + "/recurrence").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("frequency", "WEEKLY", "interval", 1, "daysOfWeek", new String[]{"MONDAY"}, "endDate", "2000-01-01", "timezone", "UTC"))))
                .andExpect(status().isBadRequest());
        createTaskRule(owner, datedTask, Map.of("frequency", "DAILY", "interval", 1, "timezone", "UTC"));
        mockMvc.perform(get("/api/tasks/" + datedTask + "/recurrence").session(other)).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/tasks/" + datedTask + "/recurrence").session(other).with(csrf())).andExpect(status().isNotFound());
    }

    @Test
    void monthlyOccurrencesClampToTheLastDayOfShorterMonths() throws Exception {
        MockHttpSession session = registerAndLogin("recurrence-monthly@example.com");
        String taskId = createTask(session, "Review finances", "2027-01-31T09:00:00Z");
        createTaskRule(session, taskId, Map.of("frequency", "MONTHLY", "interval", 1,
                "endDate", "2027-03-31", "timezone", "UTC"));
        JsonNode items = taskList(session).get("items");
        org.junit.jupiter.api.Assertions.assertEquals(3, items.size());
        org.junit.jupiter.api.Assertions.assertTrue(items.get(1).get("dueAt").asText().startsWith("2027-02-28T09:00:00"));
        org.junit.jupiter.api.Assertions.assertTrue(items.get(2).get("dueAt").asText().startsWith("2027-03-31T09:00:00"));
    }

    @Test
    void startingAnExistingSeriesAgainReturnsItsRuleWithoutDuplicatingIt() throws Exception {
        MockHttpSession session = registerAndLogin("recurrence-retry@example.com");
        LocalDate start = LocalDate.now(ZoneId.of("UTC")).plusDays(3);
        String taskId = createTask(session, "Read", start + "T09:00:00Z");
        String request = objectMapper.writeValueAsString(Map.of("frequency", "DAILY", "interval", 1,
                "timezone", "UTC", "endDate", start.plusDays(3).toString()));
        MvcResult first = mockMvc.perform(post("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isCreated()).andReturn();
        String ruleId = objectMapper.readTree(first.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(ruleId));
    }

    private String createTask(MockHttpSession session, String title, String dueAt) throws Exception {
        Map<String, Object> request = dueAt == null ? Map.of("title", title) : Map.of("title", title, "dueAt", dueAt);
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private JsonNode taskList(MockHttpSession session) throws Exception {
        return objectMapper.readTree(mockMvc.perform(get("/api/tasks").session(session).param("size", "100"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private boolean containsStatus(JsonNode tasks, String status) { for (JsonNode item : tasks.get("items")) if (status.equals(item.get("status").asText())) return true; return false; }
    private int countStatus(JsonNode tasks, String status) { int n = 0; for (JsonNode item : tasks.get("items")) if (status.equals(item.get("status").asText())) n++; return n; }

    private void createTaskRule(MockHttpSession session, String taskId, Map<String, Object> request) throws Exception {
        mockMvc.perform(post("/api/tasks/" + taskId + "/recurrence").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }
    private String createEvent(MockHttpSession session, String title, String start, String end) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "startAt", start, "endAt", end, "eventType", "APPOINTMENT"))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }
    private void createEventRule(MockHttpSession session, String eventId, Map<String, Object> request) throws Exception {
        mockMvc.perform(post("/api/calendar/events/" + eventId + "/recurrence").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }
    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Recurrence User", "email", email, "password", "StrongPass123!"))))
                .andExpect(status().isCreated());
        return (MockHttpSession) mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
}
