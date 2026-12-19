package com.kmu.api.mission;

import jakarta.persistence.*;
import java.time.*;
import java.util.UUID;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"visitor_id","mission_day","mission_id"}))
class MissionProgress {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(name="visitor_id", nullable=false)
    UUID visitorId;
    @Column(name="mission_day", nullable=false)
    LocalDate day;
    @Column(name="mission_id", nullable=false)
    String missionId;
    OffsetDateTime completedAt;

    protected MissionProgress() {}

    MissionProgress(UUID visitorId, LocalDate day, String missionId) {
        this.visitorId = visitorId;
        this.day = day;
        this.missionId = missionId;
    }
}
