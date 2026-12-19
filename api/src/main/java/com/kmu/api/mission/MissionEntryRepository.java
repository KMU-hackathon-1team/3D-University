package com.kmu.api.mission;

import org.springframework.data.jpa.repository.JpaRepository;

interface MissionEntryRepository extends JpaRepository<MissionEntry, Long> {}
