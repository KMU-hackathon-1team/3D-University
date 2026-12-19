package com.kmu.api.board;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
class BoardComment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    UUID owner;
    @Column(length = 1000)
    String content;
    Instant createdAt = Instant.now();
}
