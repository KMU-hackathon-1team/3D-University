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
                   int x, int z, Action action, String imageUrl) {}

    record NewMission(String spot, String name, String emoji, String title, String description,
                      Integer x, Integer z, Action action) {}
    record Position(Double x, Double z, Action action) {}
    record Item(String id, String spot, String name, String emoji, String title, String description,
                int x, int z, Action action, Double distanceMeters, boolean nearby,
                boolean done, OffsetDateTime completedAt, String imageUrl) {}
    record Today(LocalDate date, int totalCount, long doneCount, int radiusMeters,
                 String recommendedId, List<Item> items) {}
    record Completion(String id, boolean done, boolean newlyCompleted, OffsetDateTime completedAt) {}
    record ErrorBody(String code, String message, String field) {}

    private final MissionRepository repo;
    private final Visitor visitor;
    private final MissionEntryRepository entries;
    private final com.kmu.api.global.config.AdminToken admin;

    MissionController(MissionRepository repo, Visitor visitor, MissionEntryRepository entries,
                      com.kmu.api.global.config.AdminToken admin) {
        this.repo = repo;
        this.visitor = visitor;
        this.entries = entries;
        this.admin = admin;
    }

    private List<Mission> all() {
        return entries.findAll().stream().map(MissionEntry::toMission).toList();
    }

    private static boolean blank(String s) { return s == null || s.isBlank() || s.length() > 100; }

    // 데모 데이터 입력용 (/admin/missions, 관리자 토큰)
    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Mission add(@RequestHeader(value="X-Admin-Token", required=false) String token, @RequestBody NewMission n) {
        admin.check(token);
        return entries.save(new MissionEntry(clean(n))).toMission();
    }

    private MissionEntry entry(String id) {
        try {
            if (id.startsWith("c")) return entries.findById(Long.parseLong(id.substring(1))).orElseThrow();
        } catch (RuntimeException ignored) {}
        throw new Failure(404,"MISSION_NOT_FOUND","존재하지 않는 미션입니다.","id");
    }

    @PutMapping("/{id}")
    public Mission edit(@RequestHeader(value="X-Admin-Token", required=false) String token,
                        @PathVariable String id, @RequestBody NewMission n) {
        admin.check(token);
        var e = entry(id);
        e.set(clean(n));
        return entries.save(e).toMission();
    }

    @PostMapping(value="/{id}/photo", consumes="multipart/form-data")
    @org.springframework.transaction.annotation.Transactional
    public Mission setPhoto(@RequestHeader(value="X-Admin-Token", required=false) String token,
                            @PathVariable String id, @RequestPart org.springframework.web.multipart.MultipartFile photo) {
        admin.check(token);
        var e = entry(id);
        e.photo = com.kmu.api.campus.ReportPhoto.upload(photo);
        return entries.saveAndFlush(e).toMission();
    }

    @GetMapping("/{id}/photo")
    @org.springframework.transaction.annotation.Transactional(readOnly=true)
    public ResponseEntity<byte[]> photo(@PathVariable String id) {
        var e = entry(id);
        if (e.photo == null) return ResponseEntity.notFound().build();
        var p = (com.kmu.api.campus.ReportPhoto) org.hibernate.Hibernate.unproxy(e.photo);
        return ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(p.type()))
                .header("X-Content-Type-Options","nosniff").body(p.bytes());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void delete(@RequestHeader(value="X-Admin-Token", required=false) String token, @PathVariable String id) {
        admin.check(token);
        entries.delete(entry(id));
    }

    private NewMission clean(NewMission n) {
        if (blank(n.title()) || blank(n.name()))
            throw new Failure(400,"INVALID_INPUT","장소 이름과 미션 제목을 써 주세요.","title");
        if (n.x() == null || n.z() == null || Math.abs(n.x()) > 10000 || Math.abs(n.z()) > 10000)
            throw new Failure(400,"INVALID_INPUT","캠퍼스 좌표 x와 z를 함께 보내 주세요.","position");
        if (n.description() != null && n.description().length() > 255)
            throw new Failure(400,"INVALID_INPUT","설명은 255자까지 쓸 수 있어요.","description");
        if (n.action() == null)
            throw new Failure(400,"INVALID_INPUT","수행 동작을 골라 주세요.","action");
        return new NewMission(blank(n.spot()) ? "custom" : n.spot().trim(), n.name().trim(),
                blank(n.emoji()) ? "📍" : n.emoji().trim(), n.title().trim(),
                n.description() == null ? "" : n.description().trim(), n.x(), n.z(), n.action());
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
                p == null || p.completedAt == null ? null : p.completedAt.atZoneSameInstant(SEOUL).toOffsetDateTime(),
                m.imageUrl);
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
