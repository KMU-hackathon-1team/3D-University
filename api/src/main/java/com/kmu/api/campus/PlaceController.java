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
                 String badge, String imageUrl, Double x, Double z, String shotId) {}
    record Tip(String id, String placeId, String emoji, String text, int likes, String author, boolean senior) {}
    record PlaceInfo(String representativeMenu, String priceRange,
                     String businessHours, String hoursNote) {}
    record Detail(Place place, boolean liked, List<Tip> posts, PlaceInfo info) {}
    record Favorite(boolean liked) {}
    record Receipt(long reportId, String status, Instant createdAt) {}

    static final Set<String> CATEGORIES = Set.of("food","date","cat","freeTime","solo","photo");
    private static final Set<String> LANDMARKS = Set.of("gate","mirae","bugak","library","gonghak");

    private static final Map<String, PlaceInfo> PLACE_INFO = Map.of(
        "플레이스엔", new PlaceInfo("연유바게트","3,300원 (대표 메뉴)","확인 필요","학기·방학별 운영시간 상이"),
        "지하세계", new PlaceInfo("점포별 상이","점포별 상이","점포별 상이","배밭골 식당가"),
        "꿀사발 떡볶이", new PlaceInfo("국물떡볶이","7,500~16,000원","10:00~21:00","일요일 영업 여부 확인 필요"),
        "천원의 아침", new PlaceInfo("학생식당 조식","1,000원","2026년 판매 종료","학교 공지 참고"),
        "정릉시장", new PlaceInfo("점포별 상이","점포별 상이","점포별 상이","정릉시장")
    );

    private final EntityManager db;
    private final Visitor visitor;
    private final com.kmu.api.global.config.AdminToken admin;

    PlaceController(EntityManager db, Visitor visitor, com.kmu.api.global.config.AdminToken admin) {
        this.db = db;
        this.visitor = visitor;
        this.admin = admin;
    }

    @GetMapping("/places")
    @Transactional(readOnly=true)
    public List<Place> places() {
        var result = new ArrayList<Place>();
        var reports = db.createQuery("from PlaceReport where approved=true order by id desc", PlaceReport.class)
                .getResultList();
        for (var r : reports) {
            result.add(new Place("report-" + r.id,r.name,r.category,r.memo,0,0,
                    r.createdAt.atZone(ZoneId.of("Asia/Seoul")).toLocalDate() + " 등록",null,
                    r.photo == null ? null : "/api/places/" + r.id + "/photo",r.x,r.z,r.placeId));
        }
        return result;
    }

    private Place find(String id) {
        return places().stream().filter(p -> p.id.equals(id)).findFirst()
                .orElseThrow(() -> new ApiError(404,"PLACE_NOT_FOUND","등록된 장소가 없습니다.","id"));
    }

    @GetMapping("/places/{id}")
    @Transactional(readOnly=true)
    public Detail detail(@PathVariable String id, @RequestParam(defaultValue="5") int limit) {
        var place = find(id);
        var favorite = db.find(PlaceFavorite.class, visitor.id() + ":" + id);
        var posts = new ArrayList<Tip>();
        var recent = db.createQuery("from PlaceTip where placeId = :id order by id desc", PlaceTip.class)
                .setParameter("id",id).setMaxResults(Math.clamp(limit, 1, 200)).getResultList();
        recent.forEach(t -> posts.add(tip(t)));

        return new Detail(
            place,
            favorite != null,
            posts,
            "food".equals(place.category()) ? PLACE_INFO.get(place.name()) : null
        );
    }

    private Tip tip(PlaceTip t) {
        String text = t.tag == null ? t.message : "[" + t.tag + "] " + t.message;
        return new Tip("tip-" + t.id,t.placeId,"✏️",text,0,
                visitor.id().equals(t.visitorId) ? "나" : t.author,false);
    }

    record NewTip(String text, String tag, Double x, Double z, String category) {}

    @PostMapping("/places/{id}/posts")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Tip write(@PathVariable String id, @RequestBody NewTip input) {
        var place = find(id);
        var me = visitor.require();
        if (input.text == null || input.text.isBlank() || input.text.length()>120) throw ApiError.invalid("text");
        if (input.tag != null && !Set.of("친구랑","혼밥","데이트").contains(input.tag)) throw ApiError.invalid("tag");
        if (input.x == null || input.z == null || !Double.isFinite(input.x) || !Double.isFinite(input.z))
            throw ApiError.invalid("position");
        if (place.x == null || Math.hypot(input.x-place.x,input.z-place.z)>18)
            throw new ApiError(409,"OUT_OF_RANGE","장소에 더 가까이 이동해 주세요.","position");
        var profile = db.find(CampusProfile.class,me);
        var t = new PlaceTip();
        t.placeId = id;
        t.visitorId = me;
        t.author = profile == null ? "익명" : profile.nickname;
        t.message = input.text.strip();
        t.tag = input.tag;
        db.persist(t);
        return tip(t);
    }

    @PutMapping("/places/{id}/favorite")
    @Transactional
    public Favorite favorite(@PathVariable String id, @RequestBody FavoriteInput input) {
        if (input.liked == null) throw ApiError.invalid("liked");
        find(id);
        String key = visitor.require() + ":" + id;
        var old = db.find(PlaceFavorite.class, key);
        if (input.liked && old == null) db.persist(new PlaceFavorite(key));
        if (!input.liked && old != null) db.remove(old);
        return new Favorite(input.liked);
    }

    record FavoriteInput(Boolean liked) {}

    @GetMapping("/places/{reportId}/photo")
    @Transactional(readOnly=true)
    public ResponseEntity<byte[]> photo(@PathVariable long reportId) {
        var r = db.find(PlaceReport.class, reportId);
        if (r == null || !r.approved || r.photo == null) return ResponseEntity.notFound().build();
        var photo = (ReportPhoto) org.hibernate.Hibernate.unproxy(r.photo);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.type))
                .header("X-Content-Type-Options","nosniff").body(photo.bytes);
    }

    record NewPlace(String name, String category, String description, Double x, Double z) {}

    // 데모 데이터 입력용 (/admin/posts, 관리자 토큰), 승인 없이 바로 지도에 뜸
    @PostMapping("/places")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Place addPlace(@RequestHeader(value="X-Admin-Token", required=false) String token, @RequestBody NewPlace in) {
        admin.check(token);
        if (in.x == null || in.z == null || !Double.isFinite(in.x) || !Double.isFinite(in.z)
                || Math.abs(in.x)>419 || Math.abs(in.z)>345) throw ApiError.invalid("position");
        if (in.name == null || in.name.isBlank() || in.name.length()>40) throw ApiError.invalid("name");
        if (in.description != null && in.description.length()>200) throw ApiError.invalid("description");
        if (in.category == null || !CATEGORIES.contains(in.category)) throw ApiError.invalid("category");
        var r = new PlaceReport();
        r.visitorId = visitor.id();
        r.x = in.x;
        r.z = in.z;
        r.lat = 37.61157045 - in.z / 111320;
        r.lng = 126.995973 + in.x / (111320 * Math.cos(Math.toRadians(37.61157045)));
        r.name = in.name.strip();
        r.category = in.category;
        r.memo = in.description == null ? "" : in.description.strip();
        r.approved = true;
        db.persist(r);
        return find("report-" + r.id);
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

    // ---- /admin 페이지용 (관리자 토큰) ----
    private PlaceReport report(String id) {
        PlaceReport r = null;
        if (id.startsWith("report-")) {
            try { r = db.find(PlaceReport.class, Long.parseLong(id.substring(7))); } catch (NumberFormatException ignored) {}
        }
        if (r == null || !r.approved) throw new ApiError(404,"PLACE_NOT_FOUND","등록된 장소가 없습니다.","id");
        return r;
    }

    private PlaceTip placeTip(String placeId, String tipId) {
        PlaceTip t = null;
        if (tipId.startsWith("tip-")) {
            try { t = db.find(PlaceTip.class, Long.parseLong(tipId.substring(4))); } catch (NumberFormatException ignored) {}
        }
        if (t == null || !t.placeId.equals(placeId)) throw new ApiError(404,"POST_NOT_FOUND","없는 글입니다.","postId");
        return t;
    }

    @PostMapping(value="/places/{id}/photo", consumes="multipart/form-data")
    @Transactional
    public Place setPhoto(@RequestHeader(value="X-Admin-Token", required=false) String token,
                          @PathVariable String id, @RequestPart MultipartFile photo) {
        admin.check(token);
        var r = report(id);
        r.photo = ReportPhoto.upload(photo);
        db.flush();
        return find(id);
    }

    @PatchMapping("/places/{id}")
    @Transactional
    public Place editPlace(@RequestHeader(value="X-Admin-Token", required=false) String token,
                           @PathVariable String id, @RequestBody NewPlace in) {
        admin.check(token);
        var r = report(id);
        if (in.name != null) {
            if (in.name.isBlank() || in.name.length()>40) throw ApiError.invalid("name");
            r.name = in.name.strip();
        }
        if (in.category != null) {
            if (!CATEGORIES.contains(in.category)) throw ApiError.invalid("category");
            r.category = in.category;
        }
        if (in.description != null) {
            if (in.description.length()>200) throw ApiError.invalid("description");
            r.memo = in.description.strip();
        }
        db.flush();
        return find(id);
    }

    @DeleteMapping("/places/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deletePlace(@RequestHeader(value="X-Admin-Token", required=false) String token, @PathVariable String id) {
        admin.check(token);
        var r = report(id);
        db.createQuery("delete from PlaceTip where placeId = :id").setParameter("id", id).executeUpdate();
        db.createQuery("delete from PlaceFavorite where favoriteKey like :k").setParameter("k", "%:" + id).executeUpdate();
        db.remove(r);
    }

    record EditTip(String text, String category) {}

    @PatchMapping("/places/{id}/posts/{postId}")
    @Transactional
    public Tip editPost(@RequestHeader(value="X-Admin-Token", required=false) String token,
                        @PathVariable String id, @PathVariable String postId, @RequestBody EditTip in) {
        admin.check(token);
        var t = placeTip(id, postId);
        if (in.text == null || in.text.isBlank() || in.text.length()>120) throw ApiError.invalid("text");
        t.message = in.text.strip();
        t.tag = null;
        return tip(t);
    }

    @DeleteMapping("/places/{id}/posts/{postId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deletePost(@RequestHeader(value="X-Admin-Token", required=false) String token,
                           @PathVariable String id, @PathVariable String postId) {
        admin.check(token);
        db.remove(placeTip(id, postId));
    }
}