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
    String author, message, tag;
    Instant createdAt = Instant.now();
}

@RestController
@RequestMapping("/api/pins")
class PinController {
    record Pin(String id, double x, double z, String emoji, String text, int likes, String author) {}

    private final EntityManager db;
    private final Visitor visitor;

    PinController(EntityManager db, Visitor visitor) {
        this.db = db;
        this.visitor = visitor;
    }

    private Pin pin(BoardPin p) {
        String text = p.tag == null ? p.message : "[" + p.tag + "] " + p.message;
        return new Pin("pin-" + p.id, p.x, p.z, "📌", text, 0, visitor.id().equals(p.visitorId) ? "나" : p.author);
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
        var profile = db.find(CampusProfile.class, me);
        var p = new BoardPin();
        p.x = input.x(); p.z = input.z(); p.visitorId = me;
        p.author = profile == null ? "익명" : profile.nickname;
        p.message = input.text().strip();
        p.tag = input.tag();
        db.persist(p);
        return pin(p);
    }
}
