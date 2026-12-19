package com.kmu.api.campus;

import jakarta.persistence.EntityManager;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api")
class PlaceController {
    record Place(String id, String name, String category, String description,
                 int recommendationCount, int seniorRecommendationCount, String updatedLabel,
                 String badge, String imageUrl, Double x, Double z) {}
    record Receipt(long reportId, String status, Instant createdAt) {}
    private static final Set<String> CATEGORIES = Set.of("food","date","cat","freeTime","solo","photo");
    private static final Set<String> LANDMARKS = Set.of("gate","mirae","bugak","library","gonghak");
    private static final List<Place> INITIAL = List.of(
        new Place("1","플레이스엔","food","만원대 맛집 · 교내 명당",32,24,"오늘 확인","senior",null,115d,35d),
        new Place("2","지하세계","food","제육 · 부대찌개 · 정문 앞",27,19,"어제 확인","senior",null,80d,208d),
        new Place("3","꿀사발 떡볶이","food","국물떡볶이 · 정문 건너편",19,12,"2일 전 확인","hot",null,45d,262d),
        new Place("4","천원의 아침","food","학식 아침 · 1,000원",15,9,"3일 전 확인",null,null,-18d,152d),
        new Place("5","정릉시장","food","시장 간식 · 수업 후",6,4,"등록 5일째",null,null,null,null)
    );

    private final EntityManager db;
    private final Visitor visitor;

    PlaceController(EntityManager db, Visitor visitor) {
        this.db = db;
        this.visitor = visitor;
    }

    @GetMapping("/places")
    @Transactional(readOnly=true)
    public List<Place> places() {
        var result = new ArrayList<>(INITIAL);
        var reports = db.createQuery("from PlaceReport where approved=true order by id desc", PlaceReport.class)
                .getResultList();
        for (var r : reports) {
            result.add(new Place("report-" + r.id,r.name,r.category,r.memo,0,0,
                    r.createdAt.atZone(ZoneId.of("Asia/Seoul")).toLocalDate() + " 등록",null,
                    r.photo == null ? null : "/api/places/" + r.id + "/photo",r.x,r.z));
        }
        return result;
    }

    @GetMapping("/places/{reportId}/photo")
    @Transactional(readOnly=true)
    public ResponseEntity<byte[]> photo(@PathVariable long reportId) {
        var r = db.find(PlaceReport.class, reportId);
        if (r == null || !r.approved || r.photo == null) return ResponseEntity.notFound().build();
        var photo = (ReportPhoto) org.hibernate.Hibernate.unproxy(r.photo);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.type))
                .header("X-Content-Type-Options","nosniff").body(photo.bytes);
    }

    @PostMapping(value="/place-reports", consumes="multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Receipt report(@RequestParam(required=false) String placeId,
                          @RequestParam double x, @RequestParam double z,
                          @RequestParam String name, @RequestParam String category,
                          @RequestParam(defaultValue="") String memo,
                          @RequestPart(required=false) MultipartFile photo) {
        if (!Double.isFinite(x) || !Double.isFinite(z) || Math.abs(x)>419 || Math.abs(z)>345)
            throw ApiError.invalid("position");
        if (name.isBlank() || name.length()>40) throw ApiError.invalid("name");
        if (memo.length()>200) throw ApiError.invalid("memo");
        if (!CATEGORIES.contains(category)) throw ApiError.invalid("category");
        if (placeId != null && !LANDMARKS.contains(placeId) &&
                places().stream().noneMatch(p -> p.id.equals(placeId) && p.x != null && Math.hypot(p.x-x,p.z-z)<30))
            throw ApiError.invalid("placeId");
        var r = new PlaceReport();
        r.visitorId = visitor.id();
        r.placeId = placeId;
        r.x = x;
        r.z = z;
        r.lat = 37.61157045 - z / 111320;
        r.lng = 126.995973 + x / (111320 * Math.cos(Math.toRadians(37.61157045)));
        r.name = name.strip();
        r.category = category;
        r.memo = memo.strip();
        if (photo != null) r.photo = ReportPhoto.upload(photo);
        db.persist(r);
        return new Receipt(r.id,"PENDING",r.createdAt);
    }
}
