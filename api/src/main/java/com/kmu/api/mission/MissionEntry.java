package com.kmu.api.mission;

import jakarta.persistence.*;

// 데모용으로 /admin/missions 에서 추가한 미션
@Entity
class MissionEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String spot, name, emoji, title, description;
    int x, z;
    @Enumerated(EnumType.STRING)
    MissionController.Action action;

    protected MissionEntry() {}

    MissionEntry(MissionController.NewMission n) {
        set(n);
    }

    void set(MissionController.NewMission n) {
        spot = n.spot(); name = n.name(); emoji = n.emoji(); title = n.title(); description = n.description();
        x = n.x(); z = n.z(); action = n.action();
    }

    MissionController.Mission toMission() {
        return new MissionController.Mission("c" + id, spot, name, emoji, title, description, x, z, action);
    }
}
