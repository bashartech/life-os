package com.lifeos.backend.common.error;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void domainErrorsUseTheSharedEnvelopeAndPreserveTheirStatus() {
        var response = handler.handleApi(new ApiException("CONFLICT", "Already exists", HttpStatus.CONFLICT.value()));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getError().code()).isEqualTo("CONFLICT");
        assertThat(response.getBody().getError().message()).isEqualTo("Already exists");
        assertThat(response.getBody().getError().details()).isEqualTo(List.of());
        assertThat(response.getBody().getError().timestamp()).isNotNull();
    }
}
