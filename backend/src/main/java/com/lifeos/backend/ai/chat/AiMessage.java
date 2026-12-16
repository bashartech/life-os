package com.lifeos.backend.ai.chat;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_messages")
public class AiMessage {
    @Id @GeneratedValue private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "conversation_id", nullable = false) private AiConversation conversation;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private AiMessageRole role;
    @Enumerated(EnumType.STRING) @Column(name = "message_type", nullable = false, length = 16) private AiMessageType type = AiMessageType.CHAT;
    @Enumerated(EnumType.STRING) @Column(name = "approval_status", length = 16) private AiProposalDecision approvalStatus;
    @Enumerated(EnumType.STRING) @Column(name = "action_type", length = 32) private AiProposalActionType actionType;
    @Enumerated(EnumType.STRING) @Column(name = "action_kind", length = 32) private AiProposalActionType actionKind;
    @Column(name = "action_target_id") private UUID actionTargetId;
    @Column(name = "action_payload", columnDefinition = "text") private String actionPayload;
    @Column(nullable = false, columnDefinition = "text") private String content;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    @PrePersist void onCreate() { if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public AiConversation getConversation() { return conversation; }
    public void setConversation(AiConversation conversation) { this.conversation = conversation; }
    public AiMessageRole getRole() { return role; }
    public void setRole(AiMessageRole role) { this.role = role; }
    public AiMessageType getType() { return type; }
    public void setType(AiMessageType type) { this.type = type; }
    public AiProposalDecision getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(AiProposalDecision approvalStatus) { this.approvalStatus = approvalStatus; }
    public AiProposalActionType getActionType() { return actionType; }
    public void setActionType(AiProposalActionType actionType) { this.actionType = actionType; }
    public AiProposalActionType getActionKind() { return actionKind; }
    public void setActionKind(AiProposalActionType actionKind) { this.actionKind = actionKind; }
    public AiProposalActionType getEffectiveActionType() { return actionType != null ? actionType : actionKind; }
    public UUID getActionTargetId() { return actionTargetId; }
    public void setActionTargetId(UUID actionTargetId) { this.actionTargetId = actionTargetId; }
    public String getActionPayload() { return actionPayload; }
    public void setActionPayload(String actionPayload) { this.actionPayload = actionPayload; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
