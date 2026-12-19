package com.kmu.api.mission;

import com.kmu.api.campus.Visitor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/missions")
class MissionController {
    static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    static final int RADIUS = 18;

    enum Action { PHOTO, VISIT, GREET }
    record Mission(String id, String spot, String name, String emoji, String title, String description,
                   int x, int z, Action action) {}
    // Keep identifiers and coordinates aligned with web/src/constants/spots.ts.
    static final List<Mission> MISSIONS = List.of(
        new Mission("m1","mirae","미래관","🏛️","미래관 앞에서 미션 수행하기",
                "미래관 입구 표지판을 찾아 캐릭터와 사진을 찍어요",95,214,Action.PHOTO),
        new Mission("m2","bugak","북악관","🌿","북악관 옥상정원에서 사진 남기기",
                "북악관 옥상정원에서 캐릭터와 사진을 찍어요",74,-33,Action.PHOTO),
        new Mission("m3","library","성곡도서관","📚","성곡도서관 열람실 찾아가기",
                "성곡도서관 열람실을 찾아가요",-166,-98,Action.VISIT),
        new Mission("m4","gate","정문","🦁","정문 앞 학교 상징물과 인사하기",
                "정문 앞 학교 상징물에 인사해요",95,214,Action.GREET),
        new Mission("m5","gonghak","공학관","🐱","공학관 뒤 고양이 구역 방문하기",
                "공학관 뒤 고양이 구역을 찾아가요",-150,-70,Action.VISIT)
    );

    record NewMission(String spot, String name, String emoji, String title, String description,
                      Integer x, Integer z, Action action) {}
    record Position(Double x, Double z, Action action) {}
    record Item(String id, String spot, String name, String emoji, String title, String description,
                int x, int z, Action action, Double distanceMeters, boolean nearby,
                boolean done, OffsetDateTime completedAt) {}
    record Today(LocalDate date, int totalCount, long doneCount, int radiusMeters,
                 String recommendedId, List<Item> items) {}
    record Completion(String id, boolean done, boolean newlyCompleted, OffsetDateTime completedAt) {}
    record ErrorBody(String code, String message, String field) {}

    private final MissionRepository repo;
    private final Visitor visitor;
    private final MissionEntryRepository entries;

    MissionController(MissionRepository repo, Visitor visitor, MissionEntryRepository entries) {
        this.repo = repo;
        this.visitor = visitor;
        this.entries = entries;
    }

    private List<Mission> all() {
        var list = new ArrayList<>(MISSIONS);
        entries.findAll().forEach(e -> list.add(e.toMission()));
        return list;
    }

    private static boolean blank(String s) { return s == null || s.isBlank() || s.length() > 100; }

    // shortcut: 인증 없는 데모 데이터 입력용, 실제 운영 전엔 막거나 지우기
    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Mission add(@RequestBody NewMission n) {
        if (blank(n.title()) || blank(n.name()))
            throw new Failure(400,"INVALID_INPUT","장소 이름과 미션 제목을 써 주세요.","title");
        if (n.x() == null || n.z() == null || Math.abs(n.x()) > 10000 || Math.abs(n.z()) > 10000)
            throw new Failure(400,"INVALID_INPUT","캠퍼스 좌표 x와 z를 함께 보내 주세요.","position");
        if (n.description() != null && n.description().length() > 255)
            throw new Failure(400,"INVALID_INPUT","설명은 255자까지 쓸 수 있어요.","description");
        if (n.action() == null)
            throw new Failure(400,"INVALID_INPUT","수행 동작을 골라 주세요.","action");
        var clean = new NewMission(blank(n.spot()) ? "custom" : n.spot().trim(), n.name().trim(),
                blank(n.emoji()) ? "📍" : n.emoji().trim(), n.title().trim(),
                n.description() == null ? "" : n.description().trim(), n.x(), n.z(), n.action());
        return entries.save(new MissionEntry(clean)).toMission();
    }

    static class Failure extends RuntimeException {
        final int status;
        final ErrorBody body;
        Failure(int status, String code, String message, String field) {
            super(message);
            this.status = status;
            body = new ErrorBody(code, message, field);
        }
    }

    @ExceptionHandler(Failure.class)
    ResponseEntity<ErrorBody> error(Failure ex) {
        return ResponseEntity.status(ex.status).body(ex.body);
    }

    private Mission mission(String id) {
        return all().stream().filter(m -> m.id.equals(id)).findFirst()
                .orElseThrow(() -> new Failure(404,"MISSION_NOT_FOUND","존재하지 않는 미션입니다.","id"));
    }

    private double distance(Mission m, Position pos) {
        if (pos.x == null || pos.z == null || !Double.isFinite(pos.x) || !Double.isFinite(pos.z)
                || Math.abs(pos.x) > 10000 || Math.abs(pos.z) > 10000)
            throw new Failure(400,"INVALID_INPUT","캠퍼스 좌표 x와 z를 함께 보내 주세요.","position");
        return Math.hypot(m.x - pos.x, m.z - pos.z);
    }

    private void checkArrival(Mission m, Position pos) {
        if (distance(m, pos) > RADIUS)
            throw new Failure(409,"OUT_OF_RANGE","미션 장소에 더 가까이 이동해 주세요.","position");
    }

    private Item item(Mission m, Position pos, MissionProgress p) {
        Double d = pos == null ? null : distance(m, pos);
        return new Item(m.id, m.spot, m.name, m.emoji, m.title, m.description, m.x, m.z,
                m.action, d, d != null && d <= RADIUS, p != null && p.completedAt != null,
                p == null || p.completedAt == null ? null : p.completedAt.atZoneSameInstant(SEOUL).toOffsetDateTime());
    }

    @GetMapping
    public Today today(@RequestParam(defaultValue="all") String filter,
                       @RequestParam(required=false) Double x, @RequestParam(required=false) Double z) {
        if (!Set.of("all","todo","done").contains(filter))
            throw new Failure(400,"INVALID_INPUT","all, todo, done 중 하나를 선택해 주세요.","filter");
        LocalDate day = LocalDate.now(SEOUL);
        Map<String,MissionProgress> progress = new HashMap<>();
        repo.findByVisitorIdAndDay(visitor.id(), day).forEach(p -> progress.put(p.missionId, p));
        Position pos = x == null && z == null ? null : new Position(x,z,null);
        var all = all().stream().map(m -> item(m,pos,progress.get(m.id))).toList();
        String next = all.stream().filter(i -> !i.done)
                .min(Comparator.comparingDouble(i -> i.distanceMeters == null ? 0 : i.distanceMeters))
                .map(Item::id).orElse(null);
        var shown = all.stream().filter(i -> filter.equals("all") || i.done == filter.equals("done")).toList();
        return new Today(day, all.size(), all.stream().filter(Item::done).count(), RADIUS, next, shown);
    }

    private MissionProgress progress(UUID me, LocalDate day, String id) {
        var existing = repo.findByVisitorIdAndDayAndMissionId(me,day,id);
        if (existing.isPresent()) return existing.get();
        try {
            return repo.saveAndFlush(new MissionProgress(me,day,id));
        } catch (DataIntegrityViolationException concurrentStart) {
            return repo.findByVisitorIdAndDayAndMissionId(me,day,id).orElseThrow(() -> concurrentStart);
        }
    }
    @PutMapping("/{id}/complete")
    public Completion complete(@PathVariable String id, @RequestBody Position pos) {
        Mission m = mission(id);
        UUID me = visitor.require();
        checkArrival(m,pos);
        if (pos.action != m.action)
            throw new Failure(400,"INVALID_ACTION","미션의 수행 동작을 확인해 주세요.","action");
        var now = OffsetDateTime.now(SEOUL);
        var p = progress(me,now.toLocalDate(),id);
        boolean first = repo.finish(p.id,now) == 1;
        var completed = repo.findById(p.id).orElseThrow().completedAt;
        return new Completion(id,true,first,completed.atZoneSameInstant(SEOUL).toOffsetDateTime());
    }
}
