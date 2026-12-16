package com.lifeos.backend.tasks;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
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
class TaskControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void taskCrudStatusFilteringAndCategoryDelete() throws Exception {
        MockHttpSession session = registerAndLogin("tasks-crud@example.com");
        String categoryId = createCategory(session, "Work");
        String request = objectMapper.writeValueAsString(Map.of(
                "title", "Prepare report", "description", "Quarterly plan", "priority", "HIGH",
                "dueAt", "2099-01-15T10:00:00Z", "estimatedMinutes", 45, "categoryId", categoryId));

        MvcResult created = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.priority").value("HIGH")).andExpect(jsonPath("$.categoryName").value("Work"))
                .andExpect(jsonPath("$.completedAt").doesNotExist()).andReturn();
        String id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/tasks").session(session).param("search", "QUARTERLY").param("priority", "HIGH")
                        .param("categoryId", categoryId).param("sort", "title"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("Prepare report"));
        mockMvc.perform(put("/api/tasks/" + id).session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Prepare annual report", "priority", "URGENT", "categoryId", categoryId))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Prepare annual report"))
                .andExpect(jsonPath("$.estimatedMinutes").doesNotExist());
        createTaskWithPriority(session, "Low priority task", "LOW");
        mockMvc.perform(get("/api/tasks").session(session).param("sort", "priority"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].title").value("Prepare annual report"))
                .andExpect(jsonPath("$.items[1].title").value("Low priority task"));
        mockMvc.perform(get("/api/tasks").session(session).param("sort", "priority").param("page", "1").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].title").value("Low priority task"))
                .andExpect(jsonPath("$.totalItems").value(2)).andExpect(jsonPath("$.totalPages").value(2));

        mockMvc.perform(patch("/api/tasks/" + id + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED")).andExpect(jsonPath("$.completedAt").isNotEmpty());
        mockMvc.perform(patch("/api/tasks/" + id + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "PENDING"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING")).andExpect(jsonPath("$.completedAt").doesNotExist());

        mockMvc.perform(delete("/api/categories/" + categoryId).session(session).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/tasks/" + id).session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.categoryId").doesNotExist());
    }

    @Test
    void taskOwnershipAndAuthenticationAreEnforced() throws Exception {
        MockHttpSession owner = registerAndLogin("tasks-owner@example.com");
        MockHttpSession other = registerAndLogin("tasks-other@example.com");
        MvcResult result = mockMvc.perform(post("/api/tasks").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Private task"))))
                .andExpect(status().isCreated()).andReturn();
        String id = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/tasks")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/tasks").session(other)).andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0));
        mockMvc.perform(get("/api/tasks/" + id).session(other)).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/tasks/" + id).session(other).with(csrf())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks/" + id).session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Private task"));
    }

    @Test
    void validationAndInvalidFiltersAreRejected() throws Exception {
        MockHttpSession session = registerAndLogin("tasks-validation@example.com");
        mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "   ", "estimatedMinutes", 0))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Task", "categoryId", "00000000-0000-0000-0000-000000000000"))))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks").session(session).param("status", "BOGUS")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/tasks").session(session).param("sort", "passwordHash")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/tasks").session(session).param("direction", "sideways")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/tasks").session(session).param("size", "101")).andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Task\",\"priority\":\"EXTREME\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void dueFiltersUseUserTimezoneAndOverdueExcludesClosedTasks() throws Exception {
        MockHttpSession session = registerAndLogin("tasks-due@example.com");
        ZoneId zone = daytimeTestZone();
        mockMvc.perform(put("/api/users/me").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Task User", "timezone", zone.getId()))))
                .andExpect(status().isOk());
        String yesterday = LocalDate.now(zone).minusDays(1).atTime(12, 0).atZone(zone).toInstant().toString();
        String today = LocalDate.now(zone).atTime(18, 0).atZone(zone).toInstant().toString();
        String tomorrow = LocalDate.now(zone).plusDays(1).atTime(12, 0).atZone(zone).toInstant().toString();
        String overdueId = createTask(session, "Past due", yesterday);
        createTask(session, "Due today", today);
        createTask(session, "Coming up", tomorrow);

        mockMvc.perform(get("/api/tasks").session(session).param("due", "overdue"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("Past due"));
        mockMvc.perform(get("/api/tasks").session(session).param("due", "today"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("Due today"));
        mockMvc.perform(get("/api/tasks").session(session).param("due", "upcoming"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("Coming up"));
        mockMvc.perform(patch("/api/tasks/" + overdueId + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks").session(session).param("due", "overdue"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void cancelledTaskMustBeReopenedBeforeCompletionAndOwnerCanDelete() throws Exception {
        MockHttpSession session = registerAndLogin("tasks-transitions@example.com");
        String id = createTask(session, "Transition task", null);
        mockMvc.perform(patch("/api/tasks/" + id + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "CANCELLED"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.completedAt").doesNotExist());
        mockMvc.perform(patch("/api/tasks/" + id + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
                .andExpect(status().isConflict());
        mockMvc.perform(patch("/api/tasks/" + id + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "PENDING"))))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/tasks/" + id).session(session).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/tasks/" + id).session(session)).andExpect(status().isNotFound());
    }

    private String createCategory(MockHttpSession session, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/categories").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().isCreated()).andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("id").asText();
    }

    private String createTask(MockHttpSession session, String title, String dueAt) throws Exception {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("title", title);
        if (dueAt != null) body.put("dueAt", dueAt);
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private ZoneId daytimeTestZone() {
        return ZoneId.getAvailableZoneIds().stream().map(ZoneId::of)
                .filter(zone -> {
                    int hour = LocalTime.now(zone).getHour();
                    return hour >= 8 && hour <= 13;
                })
                .findFirst().orElse(ZoneId.of("UTC"));
    }

    private String createTaskWithPriority(MockHttpSession session, String title, String priority) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "priority", priority))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Task User", "email", email, "password", "password123"))))
                .andExpect(status().isCreated());
        MvcResult result = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }
}
