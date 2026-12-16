package com.lifeos.backend.ai.chat;

import java.util.List;
import java.util.UUID;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiMessageRepository extends JpaRepository<AiMessage, UUID> {
    List<AiMessage> findAllByConversationIdOrderByCreatedAtAscIdAsc(UUID conversationId);
    Optional<AiMessage> findByIdAndConversationId(UUID id, UUID conversationId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from AiMessage m where m.id = :id and m.conversation.id = :conversationId")
    Optional<AiMessage> findByIdAndConversationIdForUpdate(@Param("id") UUID id, @Param("conversationId") UUID conversationId);
}
