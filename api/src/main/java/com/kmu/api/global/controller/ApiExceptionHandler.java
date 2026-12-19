package com.kmu.api.global.controller;

import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

// Spring MVC validation, parsing and status exceptions use RFC 9457 ProblemDetail.
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
}
