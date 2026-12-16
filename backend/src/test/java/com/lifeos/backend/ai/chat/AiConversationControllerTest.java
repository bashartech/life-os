package com.lifeos.backend.ai.chat;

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
class AiConversationControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void conversationHistoryIsPersistedAndScopedToItsOwner() throws Exception {
        MockHttpSession owner = registerAndLogin("ai-owner@example.com");
        MockHttpSession other = registerAndLogin("ai-other@example.com");
        String ownerTask = createTask(owner, "Owner task context");
        createTask(other, "Other private task");

        mockMvc.perform(get("/api/ai/conversations")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/ai/context").session(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.tasks[0].title").value("Owner task context"));
        mockMvc.perform(get("/api/ai/context").session(other)).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Owner task context"))));

        MvcResult created = mockMvc.perform(post("/api/ai/conversations").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("New conversation")).andReturn();
        String conversationId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        MvcResult turn = mockMvc.perform(post("/api/ai/conversations/" + conversationId + "/messages").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("content", "Mark Owner task context complete",
                                "assistantContent", "Proposal: Mark Owner task context as completed?",
                                "actionType", "COMPLETE_TASK", "actionTargetId", ownerTask))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(2))
                .andExpect(jsonPath("$.messages[0].role").value("USER"))
                .andExpect(jsonPath("$.messages[1].role").value("ASSISTANT"))
                .andExpect(jsonPath("$.messages[1].type").value("PROPOSAL"))
                .andExpect(jsonPath("$.messages[1].approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.messages[1].actionType").value("COMPLETE_TASK")).andReturn();
        String proposalId = objectMapper.readTree(turn.getResponse().getContentAsString()).get("messages").get(1).get("id").asText();
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + proposalId + "/decision")
                        .session(other).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks/" + ownerTask).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + proposalId + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages[1].approvalStatus").value("APPROVED"));
        mockMvc.perform(get("/api/tasks/" + ownerTask).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        mockMvc.perform(get("/api/ai/conversations/" + conversationId).session(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Mark Owner task context complete"))
                .andExpect(jsonPath("$.messages[0].content").value("Mark Owner task context complete"));
        mockMvc.perform(get("/api/ai/conversations/" + conversationId).session(other)).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/ai/conversations/" + conversationId + "/messages").session(other).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"hi\",\"assistantContent\":\"hello\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks/" + ownerTask).session(owner)).andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
    }

    @Test
    void rejectsInvalidMessagePayloadsAndMissingCsrf() throws Exception {
        MockHttpSession owner = registerAndLogin("ai-validation@example.com");
        MvcResult created = mockMvc.perform(post("/api/ai/conversations").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isCreated()).andReturn();
        String conversationId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/ai/conversations/" + conversationId + "/messages").session(owner)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"hi\",\"assistantContent\":\"hello\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/ai/conversations/" + conversationId + "/messages").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\" \" ,\"assistantContent\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    private String createTask(MockHttpSession session, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/tasks").session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", title))))
                .andExpect(status().isCreated()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
    }

    private MockHttpSession registerAndLogin(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "AI Test", "email", email, "password", "password123", "timezone", "UTC"))))
                .andExpect(status().isCreated());
        MvcResult login = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) login.getRequest().getSession(false);
    }
}
