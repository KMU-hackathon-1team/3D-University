package com.kmu.api.global.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;

/** 데모 데이터 추가 API(/admin 페이지)용 토큰. ADMIN_TOKEN 이 비어 있으면(로컬 개발·테스트) 검사하지 않는다 */
@Component
public class AdminToken {
    private final String token;

    public AdminToken(@Value("${ADMIN_TOKEN:}") String token) {
        this.token = token;
    }

    public void check(String given) {
        if (token.isBlank()) return;
        if (given == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), given.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "관리자 토큰이 맞지 않아요.");
    }
}
