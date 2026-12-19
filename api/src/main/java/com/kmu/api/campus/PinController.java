package com.kmu.api.campus;

import jakarta.persistence.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.*;

// 장소 근처가 아닌 자리에 남긴 글 (3D 글판·2D 지도 핀)
@Entity
class BoardPin {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    double x, z;
    UUID visitorId;
    String author, message, tag, category; // category: 지도 카테고리 필터용 (없어도 됨)
    Instant createdAt = Instant.now();
}

@RestController
@RequestMapping("/api/pins")
class PinController {
    record Pin(String id, double x, double z, String emoji, String text, int likes, String author, String category) {}

    private final EntityManager db;
    private final Visitor visitor;
    private final com.kmu.api.global.config.AdminToken admin;

    PinController(EntityManager db, Visitor visitor, com.kmu.api.global.config.AdminToken admin) {
        this.db = db;
        this.visitor = visitor;
        this.admin = admin;
    }

    private BoardPin find(String id) {
        BoardPin p = null;
        if (id.startsWith("pin-")) {
            try { p = db.find(BoardPin.class, Long.parseLong(id.substring(4))); } catch (NumberFormatException ignored) {}
        }
        if (p == null) throw new ApiError(404,"POST_NOT_FOUND","없는 글입니다.","id");
        return p;
    }

    // /admin/posts 에서 3D 핀 글 고치기·지우기 (관리자 토큰)
    @PatchMapping("/{id}")
    @Transactional
    public Pin edit(@RequestHeader(value="X-Admin-Token", required=false) String token,
                    @PathVariable String id, @RequestBody PlaceController.EditTip in) {
        admin.check(token);
        var p = find(id);
        if (in.text() != null) {
            if (in.text().isBlank() || in.text().length() > 120) throw ApiError.invalid("text");
            p.message = in.text().strip();
            p.tag = null;
        }
        if (in.category() != null) {
            if (!in.category().isEmpty() && !PlaceController.CATEGORIES.contains(in.category())) throw ApiError.invalid("category");
            p.category = in.category().isEmpty() ? null : in.category();
        }
        return pin(p);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@RequestHeader(value="X-Admin-Token", required=false) String token, @PathVariable String id) {
        admin.check(token);
        db.remove(find(id));
    }

    private Pin pin(BoardPin p) {
        String text = p.tag == null ? p.message : "[" + p.tag + "] " + p.message;
        return new Pin("pin-" + p.id, p.x, p.z, "📌", text, 0, visitor.id().equals(p.visitorId) ? "나" : p.author, p.category);
    }

    @GetMapping
    public List<Pin> all() {
        return db.createQuery("from BoardPin order by id", BoardPin.class).getResultList().stream().map(this::pin).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Pin write(@RequestBody PlaceController.NewTip input) {
        var me = visitor.require();
        if (input.text() == null || input.text().isBlank() || input.text().length() > 120) throw ApiError.invalid("text");
        if (input.tag() != null && !Set.of("친구랑","혼밥","데이트").contains(input.tag())) throw ApiError.invalid("tag");
        if (input.x() == null || input.z() == null || !Double.isFinite(input.x()) || !Double.isFinite(input.z())
                || Math.abs(input.x()) > 10000 || Math.abs(input.z()) > 10000) throw ApiError.invalid("position");
        if (input.category() != null && !PlaceController.CATEGORIES.contains(input.category())) throw ApiError.invalid("category");
        var profile = db.find(CampusProfile.class, me);
        var p = new BoardPin();
        p.category = input.category();
        p.x = input.x(); p.z = input.z(); p.visitorId = me;
        p.author = profile == null ? "익명" : profile.nickname;
        p.message = input.text().strip();
        p.tag = input.tag();
        db.persist(p);
        return pin(p);
    }
}
