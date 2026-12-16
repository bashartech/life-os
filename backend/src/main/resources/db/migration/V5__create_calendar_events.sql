CREATE TABLE calendar_events (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description VARCHAR(5000),
    start_at TIMESTAMP WITH TIME ZONE NOT NULL,
    end_at TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(20) NOT NULL,
    location VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_calendar_events_type CHECK (event_type IN ('APPOINTMENT', 'EVENT')),
    CONSTRAINT chk_calendar_events_status CHECK (status IN ('SCHEDULED', 'CANCELLED')),
    CONSTRAINT chk_calendar_events_time CHECK (start_at < end_at)
);

CREATE INDEX idx_calendar_events_user_start_at ON calendar_events (user_id, start_at);
CREATE INDEX idx_calendar_events_user_status_start ON calendar_events (user_id, status, start_at);
