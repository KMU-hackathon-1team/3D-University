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
    record Detail(Place place, boolean liked, List<Tip> posts) {}
    record Favorite(boolean liked) {}
    record Receipt(long reportId, String status, Instant createdAt) {}
    private static final Set<String> CATEGORIES = Set.of("food","date","cat","freeTime","solo","photo");
    private static final Set<String> LANDMARKS = Set.of("gate","mirae","bugak","library","gonghak");
    private static final List<Place> INITIAL = List.of(
        new Place("1","플레이스엔","food","만원대 맛집 · 교내 명당",32,24,"오늘 확인","senior",null,115d,35d,"1"),
        new Place("2","지하세계","food","제육 · 부대찌개 · 정문 앞",27,19,"어제 확인","senior",null,80d,208d,"2"),
        new Place("3","꿀사발 떡볶이","food","국물떡볶이 · 정문 건너편",19,12,"2일 전 확인","hot",null,45d,262d,"3"),
        new Place("4","천원의 아침","food","학식 아침 · 1,000원",15,9,"3일 전 확인",null,null,-18d,152d,"4"),
        new Place("5","정릉시장","food","시장 간식 · 수업 후",6,4,"등록 5일째",null,null,null,null,null)
    );

    private static final List<Tip> TIPS = List.of(
        new Tip("p1","3","🔥","어묵튀김 꼭 추가하세요",32,"국문 23",true),
        new Tip("p2","3","📷","가게 앞 치즈냥이 오늘도 있음",19,"시디 24",false),
        new Tip("p3","3","❓","혼밥 괜찮아요? 자리 넉넉해요",7,"경영 25",false),
        new Tip("p4","4","🍚","8시 반 전에 가야 안 끊겨요",21,"컴공 22",true),
        new Tip("p5","4","💡","학생증 꼭 챙기세요",9,"기계 24",false),
        new Tip("p6","1","🌿","본부관 앞 잔디 공강 명당",14,"법학 23",true),
        new Tip("p7","2","🍲","부대찌개 2인분부터인데 양 많아요",11,"건축 24",false)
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
    public Detail detail(@PathVariable String id) {
        var place = find(id);
        var favorite = db.find(PlaceFavorite.class, visitor.id() + ":" + id);
        var posts = new ArrayList<>(TIPS.stream().filter(t -> t.placeId.equals(id))
                .sorted(Comparator.comparingInt(Tip::likes).reversed()).toList());
        var recent = db.createQuery("from PlaceTip where placeId = :id order by id desc", PlaceTip.class)
                .setParameter("id",id).setMaxResults(5).getResultList();
        recent.forEach(t -> posts.add(tip(t)));
        // Preserve a slot for the latest local contribution alongside the popular tips.
        return new Detail(place, favorite != null, posts.stream().limit(5).toList());
    }

    private Tip tip(PlaceTip t) {
        String text = t.tag == null ? t.message : "[" + t.tag + "] " + t.message;
        return new Tip("tip-" + t.id,t.placeId,"✏️",text,0,
                visitor.id().equals(t.visitorId) ? "나" : t.author,false);
    }

    record NewTip(String text, String tag, Double x, Double z) {}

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

    // shortcut: 인증 없는 데모 데이터 입력용 (/admin/posts), 승인 없이 바로 지도에 뜸. 운영 전엔 막기
    @PostMapping("/places")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Place addPlace(@RequestBody NewPlace in) {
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
}
