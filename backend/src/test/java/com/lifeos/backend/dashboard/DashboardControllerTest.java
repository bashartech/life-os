package com.lifeos.backend.dashboard;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DashboardControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void newUserGetsZeroMetricsAndEmptyFeatureSections() throws Exception {
        MockHttpSession session = registerAndLogin("dashboard-new@example.com");

        mockMvc.perform(get("/api/dashboard")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/dashboard").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.taskTotals").value(0))
                .andExpect(jsonPath("$.completedTasks").value(0))
                .andExpect(jsonPath("$.pendingTasks").value(0))
                .andExpect(jsonPath("$.overdueTasks").value(0))
                .andExpect(jsonPath("$.dueTodayCount").value(0))
                .andExpect(jsonPath("$.dueToday.length()").value(0))
                .andExpect(jsonPath("$.upcomingAppointments.length()").value(0))
                .andExpect(jsonPath("$.activeGoals.length()").value(0))
                .andExpect(jsonPath("$.upcomingReminders.length()").value(0))
                .andExpect(jsonPath("$.recentActivities.length()").value(0));
    }

    @Test
    void dashboardMetricsAreCorrectInUserTimezoneAndScopedToCurrentUser() throws Exception {
        MockHttpSession owner = registerAndLogin("dashboard-owner@example.com");
        MockHttpSession other = registerAndLogin("dashboard-other@example.com");
        ZoneId timezone = daytimeTestZone();
        mockMvc.perform(put("/api/users/me").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Owner", "timezone", timezone.getId()))))
                .andExpect(status().isOk());

        LocalDate today = LocalDate.now(timezone);
        createTask(owner, "Overdue open", today.minusDays(1).atTime(12, 0).atZone(timezone).toInstant().toString(), "PENDING");
        createTask(owner, "Today in progress", today.atTime(18, 0).atZone(timezone).toInstant().toString(), "IN_PROGRESS");
        createTask(owner, "Today completed", today.atTime(19, 0).atZone(timezone).toInstant().toString(), "COMPLETED");
        createTask(owner, "Future cancelled", today.plusDays(1).atTime(12, 0).atZone(timezone).toInstant().toString(), "CANCELLED");
        createTask(other, "Private other task", today.atTime(10, 0).atZone(timezone).toInstant().toString(), "PENDING");
        String goalId = createGoal(owner, "Write a book", "IN_PROGRESS");
        addMilestone(owner, goalId, "Outline", "COMPLETED");
        addMilestone(owner, goalId, "Draft", "NOT_STARTED");
        createGoal(owner, "Learn guitar", "COMPLETED");
        createGoal(other, "Private goal", "IN_PROGRESS");
        Instant appointmentStart = Instant.now().plusSeconds(7200).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        createCalendarEvent(owner, "Dentist", appointmentStart, "APPOINTMENT", "SCHEDULED");
        createCalendarEvent(owner, "Cancelled appointment", appointmentStart.plusSeconds(3600), "APPOINTMENT", "CANCELLED");
        createCalendarEvent(owner, "Workshop", appointmentStart.plusSeconds(7200), "EVENT", "SCHEDULED");
        createCalendarEvent(other, "Private visit", appointmentStart, "APPOINTMENT", "SCHEDULED");

        mockMvc.perform(get("/api/dashboard").session(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.taskTotals").value(4))
                .andExpect(jsonPath("$.completedTasks").value(1))
                .andExpect(jsonPath("$.pendingTasks").value(2))
                .andExpect(jsonPath("$.overdueTasks").value(1))
                .andExpect(jsonPath("$.dueTodayCount").value(2))
                .andExpect(jsonPath("$.dueToday.length()").value(2))
                .andExpect(jsonPath("$.dueToday[0].title").value("Today in progress"))
                .andExpect(jsonPath("$.dueToday[1].title").value("Today completed"))
                .andExpect(jsonPath("$.activeGoals.length()").value(1))
                .andExpect(jsonPath("$.activeGoals[0].title").value("Write a book"))
                .andExpect(jsonPath("$.activeGoals[0].progressPercent").value(50))
                .andExpect(jsonPath("$.goalProgressSummary.activeGoals").value(1))
                .andExpect(jsonPath("$.goalProgressSummary.completedGoals").value(1))
                .andExpect(jsonPath("$.goalProgressSummary.averageProgressPercent").value(50))
                .andExpect(jsonPath("$.upcomingAppointments.length()").value(1))
                .andExpect(jsonPath("$.upcomingAppointments[0].title").value("Dentist"))
                .andExpect(jsonPath("$.recentActivities.length()").value(4))
                .andExpect(jsonPath("$.recentActivities[*].title").value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Private other task"))));
    }

    private void createTask(MockHttpSession session, String title, String dueAt, String status) throws Exception {
        mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "dueAt", dueAt, "status", status))))
                .andExpect(status().isCreated());
    }

    private String createGoal(MockHttpSession session, String title, String status) throws Exception {
        return objectMapper.readTree(mockMvc.perform(post("/api/goals").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "status", status))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asText();
    }

    private ZoneId daytimeTestZone() {
        return ZoneId.getAvailableZoneIds().stream().map(ZoneId::of)
                .filter(zone -> {
                    int hour = LocalTime.now(zone).getHour();
                    return hour >= 8 && hour <= 13;
                })
                .findFirst().orElse(ZoneId.of("UTC"));
    }

    private void addMilestone(MockHttpSession session, String goalId, String title, String status) throws Exception {
        mockMvc.perform(post("/api/goals/" + goalId + "/milestones").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "status", status))))
                .andExpect(status().isCreated());
    }

    private void createCalendarEvent(MockHttpSession session, String title, Instant start, String eventType, String status) throws Exception {
        mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title, "startAt", start.toString(),
                                "endAt", start.plusSeconds(1800).toString(), "eventType", eventType, "status", status))))
                .andExpect(status().isCreated());
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Dashboard User", "email", email, "password", "password123"))))
                .andExpect(status().isCreated());
        return (MockHttpSession) mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
}
