package com.kmu.api.board;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.core.annotation.Order;

class BoardError extends RuntimeException {
    record Body(String code, String message, String field) {}
    final int status;
    final Body body;

    BoardError(int status, String code, String message, String field) {
        super(message);
        this.status = status;
        body = new Body(code, message, field);
    }

    static BoardError invalid(String field) {
        return new BoardError(400, "INVALID_INPUT", "잘못된 요청입니다.", field);
    }
}

@RestControllerAdvice
@Order(0)
class BoardErrors {
    @ExceptionHandler(BoardError.class)
    ResponseEntity<BoardError.Body> handle(BoardError error) {
        return ResponseEntity.status(error.status).body(error.body);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<BoardError.Body> large() {
        return handle(new BoardError(413, "IMAGE_TOO_LARGE", "이미지 용량이 제한을 초과했습니다.", "images"));
    }

    @ExceptionHandler({org.springframework.web.bind.ServletRequestBindingException.class,
            org.springframework.beans.TypeMismatchException.class,
            org.springframework.web.bind.MethodArgumentNotValidException.class,
            org.springframework.web.method.annotation.HandlerMethodValidationException.class,
            org.springframework.http.converter.HttpMessageNotReadableException.class})
    ResponseEntity<BoardError.Body> invalid(Exception ex) {
        return handle(BoardError.invalid(null));
    }
}
