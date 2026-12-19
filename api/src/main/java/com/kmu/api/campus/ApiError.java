package com.kmu.api.campus;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.core.annotation.Order;

class ApiError extends RuntimeException {
    record Body(String code, String message, String field) {}
    final int status;
    final Body body;

    ApiError(int status, String code, String message, String field) {
        super(message);
        this.status = status;
        body = new Body(code, message, field);
    }

    static ApiError invalid(String field) {
        return new ApiError(400, "INVALID_INPUT", "잘못된 요청입니다.", field);
    }
}

@RestControllerAdvice
@Order(0)
class ApiErrors {
    @ExceptionHandler(ApiError.class)
    ResponseEntity<ApiError.Body> handle(ApiError error) {
        return ResponseEntity.status(error.status).body(error.body);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ApiError.Body> large() {
        return handle(new ApiError(413, "IMAGE_TOO_LARGE", "이미지 용량이 제한을 초과했습니다.", "images"));
    }

    @ExceptionHandler({org.springframework.web.bind.ServletRequestBindingException.class,
            org.springframework.beans.TypeMismatchException.class,
            org.springframework.web.bind.MethodArgumentNotValidException.class,
            org.springframework.web.method.annotation.HandlerMethodValidationException.class,
            org.springframework.http.converter.HttpMessageNotReadableException.class})
    ResponseEntity<ApiError.Body> invalid(Exception ex) {
        return handle(ApiError.invalid(null));
    }
}
