package com.lifeos.backend.calendar;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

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
class CalendarEventControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void eventCrudEnforcesOwnershipAndFiltersDateRanges() throws Exception {
        MockHttpSession owner = registerAndLogin("calendar-owner@example.com");
        MockHttpSession other = registerAndLogin("calendar-other@example.com");
        String eventId = createEvent(owner, "Dentist", "2099-04-20T10:00:00Z", "2099-04-20T11:00:00Z", "APPOINTMENT", "SCHEDULED");
        createEvent(owner, "Past", "2099-04-20T08:00:00Z", "2099-04-20T09:00:00Z", "EVENT", "CANCELLED");
        createEvent(other, "Private appointment", "2099-04-20T10:15:00Z", "2099-04-20T10:45:00Z", "APPOINTMENT", "SCHEDULED");

        mockMvc.perform(get("/api/calendar/events")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/calendar/events").session(owner).param("from", "2099-04-20T09:00:00Z").param("to", "2099-04-20T12:00:00Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(eventId));
        mockMvc.perform(get("/api/calendar/events/" + eventId).session(other)).andExpect(status().isNotFound());

        mockMvc.perform(put("/api/calendar/events/" + eventId).session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(eventJson("Annual dentist visit", "2099-04-20T10:00:00Z", "2099-04-20T11:00:00Z", "APPOINTMENT", "SCHEDULED")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Annual dentist visit"));
        mockMvc.perform(delete("/api/calendar/events/" + eventId).session(other).with(csrf())).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/calendar/events/" + eventId).session(owner).with(csrf())).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/calendar/events/" + eventId).session(owner)).andExpect(status().isNotFound());
    }

    @Test
    void overlappingScheduledEventsConflictButTouchingOrCancelledEventsDoNot() throws Exception {
        MockHttpSession session = registerAndLogin("calendar-overlap@example.com");
        String first = createEvent(session, "First", "2099-05-01T10:00:00Z", "2099-05-01T11:00:00Z", "EVENT", "SCHEDULED");
        mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(eventJson("Overlap", "2099-05-01T10:30:00Z", "2099-05-01T11:30:00Z", "APPOINTMENT", "SCHEDULED")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("EVENT_CONFLICT"));
        createEvent(session, "Adjacent", "2099-05-01T11:00:00Z", "2099-05-01T12:00:00Z", "EVENT", "SCHEDULED");
        mockMvc.perform(patch("/api/calendar/events/" + first + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(eventJson("Cancelled overlap", "2099-05-01T10:30:00Z", "2099-05-01T11:15:00Z", "APPOINTMENT", "CANCELLED")))
                .andExpect(status().isCreated());
    }

    @Test
    void invalidTimesAndDateRangesAreRejectedAndRestoreChecksConflicts() throws Exception {
        MockHttpSession session = registerAndLogin("calendar-validation@example.com");
        mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(eventJson("Invalid", "2099-05-01T11:00:00Z", "2099-05-01T10:00:00Z", "APPOINTMENT", "SCHEDULED")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/calendar/events").session(session).param("from", "2099-05-02T00:00:00Z").param("to", "2099-05-01T00:00:00Z"))
                .andExpect(status().isBadRequest());
        String first = createEvent(session, "First", "2099-05-01T10:00:00Z", "2099-05-01T11:00:00Z", "APPOINTMENT", "SCHEDULED");
        mockMvc.perform(patch("/api/calendar/events/" + first + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isOk());
        createEvent(session, "Replacement", "2099-05-01T10:15:00Z", "2099-05-01T10:45:00Z", "EVENT", "SCHEDULED");
        mockMvc.perform(patch("/api/calendar/events/" + first + "/status").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SCHEDULED\"}"))
                .andExpect(status().isConflict());
    }

    private String createEvent(MockHttpSession session, String title, String start, String end, String type, String status) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/calendar/events").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(eventJson(title, start, end, type, status)))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private String eventJson(String title, String start, String end, String type, String status) throws Exception {
        return objectMapper.writeValueAsString(Map.of("title", title, "startAt", start, "endAt", end, "eventType", type, "status", status));
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Calendar User", "email", email, "password", "StrongPass123!"))))
                .andExpect(status().isCreated());
        return (MockHttpSession) mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "StrongPass123!"))))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }
}
