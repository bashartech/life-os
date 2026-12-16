CREATE TABLE recurrence_rules (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    event_id UUID REFERENCES calendar_events(id) ON DELETE CASCADE,
    frequency VARCHAR(10) NOT NULL,
    interval_value INTEGER NOT NULL,
    days_of_week VARCHAR(80),
    end_date DATE,
    timezone VARCHAR(80) NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_recurrence_owner CHECK ((task_id IS NOT NULL AND event_id IS NULL) OR (task_id IS NULL AND event_id IS NOT NULL)),
    CONSTRAINT chk_recurrence_frequency CHECK (frequency IN ('DAILY', 'WEEKLY', 'MONTHLY')),
    CONSTRAINT chk_recurrence_interval CHECK (interval_value BETWEEN 1 AND 365),
    CONSTRAINT chk_recurrence_status CHECK (status IN ('ACTIVE', 'CANCELLED')),
    CONSTRAINT uq_recurrence_task UNIQUE (task_id),
    CONSTRAINT uq_recurrence_event UNIQUE (event_id)
);

CREATE INDEX idx_recurrence_user_status ON recurrence_rules (user_id, status);

ALTER TABLE tasks ADD COLUMN recurrence_rule_id UUID REFERENCES recurrence_rules(id) ON DELETE CASCADE;
ALTER TABLE tasks ADD COLUMN recurrence_occurrence_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE tasks ADD COLUMN recurrence_exception BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tasks ADD CONSTRAINT chk_task_recurrence_occurrence CHECK ((recurrence_rule_id IS NULL) = (recurrence_occurrence_at IS NULL));
ALTER TABLE tasks ADD CONSTRAINT uq_task_recurrence_occurrence UNIQUE (recurrence_rule_id, recurrence_occurrence_at);
CREATE INDEX idx_tasks_recurrence_rule_occurrence ON tasks (recurrence_rule_id, recurrence_occurrence_at);

ALTER TABLE calendar_events ADD COLUMN recurrence_rule_id UUID REFERENCES recurrence_rules(id) ON DELETE CASCADE;
ALTER TABLE calendar_events ADD COLUMN recurrence_occurrence_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE calendar_events ADD COLUMN recurrence_exception BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE calendar_events ADD CONSTRAINT chk_event_recurrence_occurrence CHECK ((recurrence_rule_id IS NULL) = (recurrence_occurrence_at IS NULL));
ALTER TABLE calendar_events ADD CONSTRAINT uq_event_recurrence_occurrence UNIQUE (recurrence_rule_id, recurrence_occurrence_at);
CREATE INDEX idx_events_recurrence_rule_occurrence ON calendar_events (recurrence_rule_id, recurrence_occurrence_at);
