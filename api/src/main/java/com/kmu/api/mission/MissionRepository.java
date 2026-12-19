package com.kmu.api.mission;

import org.springframework.data.jpa.repository.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

interface MissionRepository extends JpaRepository<MissionProgress, Long> {
    List<MissionProgress> findByVisitorIdAndDay(UUID visitorId, LocalDate day);
    Optional<MissionProgress> findByVisitorIdAndDayAndMissionId(UUID visitorId, LocalDate day, String missionId);

    @Transactional
    @Modifying
    @Query("update MissionProgress m set m.completedAt = :now where m.id = :id and m.completedAt is null")
    int finish(Long id, OffsetDateTime now);
}
