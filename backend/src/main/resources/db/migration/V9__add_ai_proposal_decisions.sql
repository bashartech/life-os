ALTER TABLE ai_messages
    ADD COLUMN approval_status VARCHAR(16)
    CHECK (approval_status IS NULL OR approval_status IN ('PENDING','APPROVED','DISMISSED'));
