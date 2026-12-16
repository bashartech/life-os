CREATE TABLE reminders (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    event_id UUID REFERENCES calendar_events(id) ON DELETE CASCADE,
    source_reminder_id UUID REFERENCES reminders(id) ON DELETE CASCADE,
    reminder_type VARCHAR(24) NOT NULL,
    recurring_template BOOLEAN NOT NULL DEFAULT FALSE,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    lead_minutes INTEGER,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    processing_started_at TIMESTAMP WITH TIME ZONE,
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reminders_one_resource CHECK (task_id IS NULL OR event_id IS NULL),
    CONSTRAINT chk_reminders_type_link CHECK (
        (reminder_type IN ('TASK_DEADLINE','OVERDUE') AND task_id IS NOT NULL AND event_id IS NULL)
        OR (reminder_type = 'APPOINTMENT' AND event_id IS NOT NULL AND task_id IS NULL)
        OR reminder_type = 'CUSTOM'
    ),
    CONSTRAINT chk_reminders_lead CHECK (lead_minutes IS NULL OR lead_minutes BETWEEN 0 AND 525600),
    CONSTRAINT chk_reminders_status CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED','CANCELLED')),
    CONSTRAINT chk_reminders_type CHECK (reminder_type IN ('TASK_DEADLINE','APPOINTMENT','CUSTOM','OVERDUE'))
);
CREATE INDEX idx_reminders_due ON reminders(status, scheduled_at);
CREATE INDEX idx_reminders_user ON reminders(user_id, scheduled_at);
CREATE INDEX idx_reminders_task ON reminders(task_id, status);
CREATE INDEX idx_reminders_event ON reminders(event_id, status);

CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reminder_id UUID UNIQUE REFERENCES reminders(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    notification_type VARCHAR(24) NOT NULL CHECK (notification_type IN ('TASK_DEADLINE','APPOINTMENT','CUSTOM','OVERDUE')),
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, read_at, created_at DESC);
