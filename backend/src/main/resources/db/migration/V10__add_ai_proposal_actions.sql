ALTER TABLE ai_messages
    ADD COLUMN action_type VARCHAR(32)
    CHECK (action_type IS NULL OR action_type IN ('COMPLETE_TASK'));

ALTER TABLE ai_messages
    ADD COLUMN action_target_id UUID;

ALTER TABLE ai_messages
    ADD CONSTRAINT ck_ai_message_action_target
    CHECK ((action_type IS NULL AND action_target_id IS NULL)
        OR (action_type IS NOT NULL AND action_target_id IS NOT NULL));
