package com.kmu.api.campus;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(indexes = @Index(columnList="place_id,id"))
class PlaceTip {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(name="place_id", nullable=false)
    String placeId;
    UUID visitorId;
    String author;
    String message;
    String tag;
    Instant createdAt = Instant.now();
}
