package com.kmu.api.board;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.*;

@Entity
@Table(indexes = @Index(columnList = "building_id,id"))
class BoardPost {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(name = "building_id", nullable = false)
    String buildingId;
    UUID owner;
    String title;
    @Column(length = 5000)
    String content;
    Instant createdAt = Instant.now();

    @ElementCollection
    @CollectionTable(name = "post_likes", joinColumns = @JoinColumn(name = "post_id"),
            uniqueConstraints = @UniqueConstraint(columnNames = {"post_id", "visitor"}))
    @Column(name = "visitor")
    Set<UUID> likes = new HashSet<>();

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "post_id")
    @OrderBy("id ASC")
    List<BoardComment> comments = new ArrayList<>();
}
