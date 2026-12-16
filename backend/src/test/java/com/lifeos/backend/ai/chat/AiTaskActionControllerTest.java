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
class AiTaskActionControllerTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper mapper;

    @Test
    void createUpdateAndDeleteTaskActionsOnlyRunAfterOwnerApproval() throws Exception {
        MockHttpSession owner = login("chat-task-actions@example.com");
        MockHttpSession other = login("chat-task-other@example.com");
        String taskId = createTask(owner, "Prepare report", "HIGH", "Keep this description");
        String conversationId = createConversation(owner);

        String createMessage = appendAction(owner, conversationId, "Create task Report review", "Proposal: Create task Report review.",
                Map.of("actionType", "CREATE_TASK", "actionPayload", Map.of("title", "Report review", "priority", "MEDIUM", "status", "PENDING")));
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + createMessage + "/decision")
                        .session(other).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + createMessage + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages[1].approvalStatus").value("APPROVED"));
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(2));

        String updateMessage = appendAction(owner, conversationId, "Update Prepare report priority", "Proposal: Update Prepare report — priority: LOW.",
                Map.of("actionType", "UPDATE_TASK", "actionTargetId", taskId,
                        "actionPayload", Map.of("expectedTitle", "Prepare report", "changes", Map.of("priority", "LOW"))));
        mockMvc.perform(get("/api/tasks/" + taskId).session(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.priority").value("HIGH")).andExpect(jsonPath("$.description").value("Keep this description"));
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + updateMessage + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks/" + taskId).session(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.priority").value("LOW")).andExpect(jsonPath("$.description").value("Keep this description"));

        String deleteMessage = appendAction(owner, conversationId, "Delete Prepare report", "Proposal: Delete task Prepare report?",
                Map.of("actionType", "DELETE_TASK", "actionTargetId", taskId,
                        "actionPayload", Map.of("expectedTitle", "Prepare report")));
        mockMvc.perform(get("/api/tasks/" + taskId).session(owner)).andExpect(status().isOk());
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + deleteMessage + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks/" + taskId).session(owner)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/tasks").session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
    }

    @Test
    void dismissingTaskActionDoesNotMutateAndStaleTargetIsRejected() throws Exception {
        MockHttpSession owner = login("chat-task-stale@example.com");
        String taskId = createTask(owner, "Draft outline", "MEDIUM", null);
        String conversationId = createConversation(owner);
        String stale = appendAction(owner, conversationId, "Update Draft outline", "Proposal: Rename Draft outline.",
                Map.of("actionType", "UPDATE_TASK", "actionTargetId", taskId,
                        "actionPayload", Map.of("expectedTitle", "Draft outline", "changes", Map.of("title", "Final outline"))));
        mockMvc.perform(put("/api/tasks/" + taskId).session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("title", "Newer outline"))))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + stale + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("TASK_CHANGED_REVIEW_AGAIN"));

        String dismiss = appendAction(owner, conversationId, "Delete Newer outline", "Proposal: Delete task Newer outline?",
                Map.of("actionType", "DELETE_TASK", "actionTargetId", taskId,
                        "actionPayload", Map.of("expectedTitle", "Newer outline")));
        mockMvc.perform(patch("/api/ai/conversations/" + conversationId + "/messages/" + dismiss + "/decision")
                        .session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"DISMISSED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/tasks/" + taskId).session(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Newer outline"));
    }

    private String appendAction(MockHttpSession owner, String conversationId, String request, String proposal, Map<String, Object> action) throws Exception {
        var payload = new java.util.HashMap<String, Object>(action);
        payload.put("content", request);
        payload.put("assistantContent", proposal);
        MvcResult result = mockMvc.perform(post("/api/ai/conversations/" + conversationId + "/messages").session(owner).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(payload)))
                .andExpect(status().isOk()).andReturn();
        var messages = mapper.readTree(result.getResponse().getContentAsString()).get("messages");
        return messages.get(messages.size() - 1).get("id").asText();
    }

    private String createTask(MockHttpSession owner, String title, String priority, String description) throws Exception {
        var body = new java.util.HashMap<String, Object>(); body.put("title", title); body.put("priority", priority); body.put("description", description);
        MvcResult response = mockMvc.perform(post("/api/tasks").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body))).andExpect(status().isCreated()).andReturn();
        return mapper.readTree(response.getResponse().getContentAsString()).get("id").asText();
    }

    private String createConversation(MockHttpSession owner) throws Exception {
        MvcResult response = mockMvc.perform(post("/api/ai/conversations").session(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isCreated()).andReturn();
        return mapper.readTree(response.getResponse().getContentAsString()).get("id").asText();
    }

    private MockHttpSession login(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("name", "Chat Tasks", "email", email, "password", "password123", "timezone", "UTC"))))
                .andExpect(status().isCreated());
        MvcResult response = mockMvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk()).andReturn();
        return (MockHttpSession) response.getRequest().getSession(false);
    }
}
