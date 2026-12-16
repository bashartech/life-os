package com.lifeos.backend.common.error;

import java.time.Instant;
import java.util.List;

public class ApiError {
    private final ErrorBody error;

    public ApiError(String code, String message, List<String> details) {
        this.error = new ErrorBody(code, message, details == null ? List.of() : details, Instant.now());
    }

    public ErrorBody getError() { return error; }

    public record ErrorBody(String code, String message, List<String> details, Instant timestamp) {}
}
