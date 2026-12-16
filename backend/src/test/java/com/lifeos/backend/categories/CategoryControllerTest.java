package com.lifeos.backend.categories;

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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class CategoryControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void categoryCrudAndOwnership() throws Exception {
        MockHttpSession userA = registerAndLogin("cat-a@example.com", "User A");
        MockHttpSession userB = registerAndLogin("cat-b@example.com", "User B");

        MvcResult created = mockMvc.perform(post("/api/categories").session(userA).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Work", "color", "#22C55E"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("Work"))
            .andExpect(jsonPath("$.color").value("#22C55E"))
            .andReturn();

        String id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/categories").session(userA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].name").value("Work"));

        mockMvc.perform(put("/api/categories/" + id).session(userA).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Work Updated", "color", "blue"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Work Updated"));

        mockMvc.perform(get("/api/categories").session(userB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(put("/api/categories/" + id).session(userB).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Hack", "color", "red"))))
            .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/categories/" + id).session(userA).with(csrf()))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/categories").session(userA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void duplicateNameRejectedCaseInsensitive() throws Exception {
        MockHttpSession session = registerAndLogin("cat-dup@example.com", "Dup User");
        String body = objectMapper.writeValueAsString(Map.of("name", "Personal", "color", "#000000"));
        mockMvc.perform(post("/api/categories").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated());
        mockMvc.perform(post("/api/categories").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "personal", "color", "#111111"))))
            .andExpect(status().isConflict());
    }

    @Test
    void requiresAuth() throws Exception {
        mockMvc.perform(get("/api/categories")).andExpect(status().isUnauthorized());
    }

    private MockHttpSession registerAndLogin(String email, String name) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", name,
                        "email", email,
                        "password", "password123",
                        "timezone", "UTC"))))
            .andExpect(status().isCreated());

        MvcResult login = mockMvc.perform(post("/api/auth/login").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
            .andExpect(status().isOk())
            .andReturn();
        return (MockHttpSession) login.getRequest().getSession(false);
    }
}
