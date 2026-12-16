package com.lifeos.backend.users;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
class UserControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    private MockHttpSession registerAndLogin(String email) throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "User", "email", email, "password", "password123", "timezone", "UTC"))))
                .andExpect(status().isCreated()).andReturn();
        String loginBody = objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"));
        MvcResult login = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(loginBody))
                .andExpect(status().isOk()).andReturn();
        MockHttpSession session = (MockHttpSession) reg.getRequest().getSession(false);
        MockHttpSession loginSession = (MockHttpSession) login.getRequest().getSession(false);
        return loginSession != null ? loginSession : session;
    }

    @Test
    void updateProfileAndChangePassword() throws Exception {
        MockHttpSession session = registerAndLogin("profile@example.com");

        mockMvc.perform(put("/api/users/me").session(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Updated Name", "timezone", "Asia/Karachi"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Name"))
                .andExpect(jsonPath("$.timezone").value("Asia/Karachi"))
                .andExpect(jsonPath("$.email").value("profile@example.com"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        mockMvc.perform(put("/api/users/me/password").session(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("currentPassword", "password123", "newPassword", "newpass123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").exists());

        mockMvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", "profile@example.com", "password", "password123"))))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", "profile@example.com", "password", "newpass123"))))
                .andExpect(status().isOk());
    }

    @Test
    void profileUpdateRequiresAuthenticationAndRejectsUnknownTimezone() throws Exception {
        mockMvc.perform(put("/api/users/me").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Updated", "timezone", "Not/AZone"))))
                .andExpect(status().isUnauthorized());

        MockHttpSession session = registerAndLogin("timezone@example.com");
        mockMvc.perform(put("/api/users/me").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Updated", "timezone", "Not/AZone"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/users/me").session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("User"))
                .andExpect(jsonPath("$.timezone").value("UTC"));
    }

    @Test
    void changePasswordRejectsInvalidCurrentPassword() throws Exception {
        MockHttpSession session = registerAndLogin("badpass@example.com");
        MvcResult res = mockMvc.perform(put("/api/users/me/password").session(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("currentPassword", "wrong", "newPassword", "newpass123"))))
                .andExpect(status().isBadRequest())
                .andReturn();
        JsonNode body = objectMapper.readTree(res.getResponse().getContentAsString());
        assertThat(body.get("error").get("code").asText()).isEqualTo("INVALID_PASSWORD");
    }

    @Test
    void passwordChangeRejectsWeakOrUnchangedPassword() throws Exception {
        MockHttpSession session = registerAndLogin("validation@example.com");

        mockMvc.perform(put("/api/users/me/password").session(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("currentPassword", "password123", "newPassword", "short"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/me/password").session(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("currentPassword", "password123", "newPassword", "password123"))))
                .andExpect(status().isBadRequest());
    }
}
