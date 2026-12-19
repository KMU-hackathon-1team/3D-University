package com.kmu.api.board;

import jakarta.servlet.http.*;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

import java.time.Duration;
import java.util.UUID;

@Component
@RequestScope
class Visitor {
    private final UUID id;

    Visitor(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "private, no-store");
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if ("campus_visitor".equals(cookie.getName()) &&
                        cookie.getValue().matches("[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}")) {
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

    UUID id() {
        return id;
    }
}
