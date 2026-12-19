package com.kmu.api.board;

import jakarta.servlet.http.*;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

import java.time.Duration;
import java.util.UUID;

@Component
@RequestScope
public class Visitor {
    private final UUID id;
    private boolean existing;

    public UUID require() {
        if (!existing) throw new BoardError(401, "INVALID_USER_TOKEN", "사용자 식별 정보가 없거나 유효하지 않습니다.", null);
        return id;
    }

    Visitor(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "private, no-store");
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if ("campus_visitor".equals(cookie.getName()) &&
                        cookie.getValue().matches("[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}")) {
                    existing = true;
                    id = UUID.fromString(cookie.getValue());
                    return;
                }
            }
        }
        id = UUID.randomUUID();
        response.addHeader("Set-Cookie", ResponseCookie.from("campus_visitor", id.toString())
                .path("/api").httpOnly(true).secure(request.isSecure())
                .sameSite("Lax").maxAge(Duration.ofDays(365)).build().toString());
    }

    public UUID id() {
        return id;
    }
}
