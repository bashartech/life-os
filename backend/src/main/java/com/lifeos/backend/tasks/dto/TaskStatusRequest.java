package com.lifeos.backend.tasks.dto;

import com.lifeos.backend.tasks.TaskStatus;
import jakarta.validation.constraints.NotNull;

public class TaskStatusRequest {
    @NotNull private TaskStatus status;
    public TaskStatus getStatus() { return status; }
    public void setStatus(TaskStatus status) { this.status = status; }
}
