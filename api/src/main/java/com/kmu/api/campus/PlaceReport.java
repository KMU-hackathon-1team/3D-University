package com.kmu.api.campus;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
class PlaceReport {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    UUID visitorId;
    String placeId;
    String name;
    String category;
    String memo;
    double x;
    double z;
    double lat;
    double lng;
    Instant createdAt = Instant.now();
    boolean approved;
    @OneToOne(fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    ReportPhoto photo;
}
