package com.kmu.api.campus;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@Entity
class CampusProfile {
    @Id UUID id;
    String nickname;
    String campusRole;
    String avatar;
}

@RestController
@RequestMapping("/api/profile")
class ProfileController {
    record Profile(@NotBlank @Size(max=12) String name,
                   @NotNull @Pattern(regexp="freshman|student") String role,
                   @NotNull @Pattern(regexp="rabbit|cat") String character) {}

    private final EntityManager db;
    private final Visitor visitor;

    ProfileController(EntityManager db, Visitor visitor) {
        this.db = db;
        this.visitor = visitor;
    }

    @GetMapping
    public Profile read() {
        var p = db.find(CampusProfile.class, visitor.id());
        return p == null ? null : new Profile(p.nickname, p.campusRole, p.avatar);
    }

    @PutMapping
    @Transactional
    public Profile save(@Valid @RequestBody Profile input) {
        var p = new CampusProfile();
        p.id = visitor.id();
        p.nickname = input.name.strip();
        p.campusRole = input.role;
        p.avatar = input.character;
        db.merge(p);
        return new Profile(p.nickname, p.campusRole, p.avatar);
    }
}
