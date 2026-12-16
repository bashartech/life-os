ALTER TABLE ai_messages ADD COLUMN action_kind VARCHAR(32);
ALTER TABLE ai_messages
    ADD CONSTRAINT ck_ai_message_action_kind
    CHECK (action_kind IS NULL OR action_kind IN ('CREATE_TASK', 'UPDATE_TASK', 'DELETE_TASK'));
ALTER TABLE ai_messages ADD COLUMN action_payload TEXT;
ALTER TABLE ai_messages DROP CONSTRAINT ck_ai_message_action_target;

ALTER TABLE ai_messages
    ADD CONSTRAINT ck_ai_message_action_target
    CHECK (
        (action_type IS NULL AND action_kind IS NULL AND action_target_id IS NULL AND action_payload IS NULL)
        OR (action_type = 'COMPLETE_TASK' AND action_kind IS NULL AND action_target_id IS NOT NULL AND action_payload IS NULL)
        OR (action_type IS NULL AND action_kind = 'CREATE_TASK' AND action_target_id IS NULL AND action_payload IS NOT NULL)
        OR (action_type IS NULL AND action_kind IN ('UPDATE_TASK', 'DELETE_TASK') AND action_target_id IS NOT NULL AND action_payload IS NOT NULL)
    );
