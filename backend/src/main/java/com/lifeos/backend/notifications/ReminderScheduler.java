package com.lifeos.backend.notifications;

import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReminderScheduler {
    private final ReminderService service;
    public ReminderScheduler(ReminderService service) { this.service = service; }

    @Scheduled(fixedDelayString = "${lifeos.reminders.poll-ms:30000}")
    public void processDueReminders() {
        for (UUID id : service.dueIds()) {
            try { service.deliverOne(id); }
            catch (RuntimeException ex) { service.markFailed(id); }
        }
    }
}
