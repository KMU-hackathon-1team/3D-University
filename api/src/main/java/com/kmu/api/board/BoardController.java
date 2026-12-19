package com.kmu.api.board;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.*;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/posts")
@Transactional
class BoardController {
    private final EntityManager db;
    private final Visitor visitor;
    private final Map<String,String> buildings = new HashMap<>();

    BoardController(EntityManager db, Visitor visitor, ObjectMapper mapper) throws IOException {
        this.db = db;
        this.visitor = visitor;
        try (var input = new ClassPathResource("buildings.json").getInputStream()) {
            mapper.readTree(input).forEach(node -> buildings.put(node.get("id").asString(), node.path("name").asString("")));
        }
    }

    record ImageView(long imageId, String url) {}
    record Detail(long postId, String buildingId, String title, String content, boolean isMine,
                  int likeCount, boolean isLiked, List<ImageView> images,
                  OffsetDateTime createdAt, OffsetDateTime updatedAt) {}
    record Item(long postId, String title, String thumbnailUrl, boolean isMine, int likeCount,
                boolean isLiked, OffsetDateTime createdAt) {}
    record Mine(long postId, String buildingId, String buildingName, String title, String thumbnailUrl,
                boolean isMine, int likeCount, boolean isLiked, OffsetDateTime createdAt) {}
    record BuildingPage(String buildingId, List<Item> items, int page, int size, boolean hasNext) {}
    record MyPage(List<Mine> items, long totalCount, int page, int size, boolean hasNext) {}
    record Selection(List<Long> postIds) {}
    record Deleted(int deletedCount, List<Long> deletedPostIds) {}
    record Like(long postId, int likeCount, boolean isLiked) {}
    record NewComment(@NotBlank @Size(max=1000) String content) {}
    record CommentView(long id, String content, Instant createdAt, boolean mine) {}

    private OffsetDateTime time(Instant instant) {
        return instant.atOffset(ZoneOffset.ofHours(9));
    }

    private String url(BoardPost p, PostImage image) {
        return "/images/" + p.id + "/" + image.id;
    }

    private Item item(BoardPost p) {
        UUID me = visitor.id();
        return new Item(p.id, p.title, p.images.isEmpty() ? null : url(p, p.images.getFirst()),
                me.equals(p.owner), p.likes.size(), p.likes.contains(me), time(p.createdAt));
    }

    private Detail view(BoardPost p) {
        var i = item(p);
        return new Detail(p.id, p.buildingId, p.title, p.content, i.isMine, i.likeCount, i.isLiked,
                p.images.stream().map(img -> new ImageView(img.id, url(p, img))).toList(),
                i.createdAt, time(p.updatedAt == null ? p.createdAt : p.updatedAt));
    }

    private CommentView view(BoardComment c) {
        return new CommentView(c.id, c.content, c.createdAt, visitor.id().equals(c.owner));
    }

    private void checkBuilding(String id) {
        if (id == null || id.isBlank()) throw BoardError.invalid("buildingId");
        if (!buildings.containsKey(id))
            throw new BoardError(404, "BUILDING_NOT_FOUND", "존재하지 않는 건물입니다.", "buildingId");
    }

    private void checkOwner(UUID owner) {
        if (!visitor.require().equals(owner))
            throw new BoardError(403, "NOT_POST_OWNER", "작성자만 변경할 수 있습니다.", null);
    }

    private BoardPost find(long id, LockModeType lock) {
        if (id <= 0) throw BoardError.invalid("postId");
        var post = db.find(BoardPost.class, id, lock);
        if (post == null) throw new BoardError(404, "POST_NOT_FOUND", "존재하지 않거나 삭제된 게시글입니다.", null);
        return post;
    }

    private int offset(int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE)
            throw BoardError.invalid("page");
        return page * size;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public BuildingPage list(@RequestParam String buildingId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        checkBuilding(buildingId);
        visitor.id();
        var posts = db.createQuery("from BoardPost where buildingId = :building order by id desc", BoardPost.class)
                .setParameter("building", buildingId).setFirstResult(offset(page, size)).setMaxResults(size + 1)
                .getResultList();
        return new BuildingPage(buildingId, posts.stream().limit(size).map(this::item).toList(),
                page, size, posts.size() > size);
    }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    public MyPage mine(@RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        UUID me = visitor.require();
        int start = offset(page, size);
        long total = db.createQuery("select count(p) from BoardPost p where owner = :me", Long.class)
                .setParameter("me", me).getSingleResult();
        var posts = db.createQuery("from BoardPost where owner = :me order by id desc", BoardPost.class)
                .setParameter("me", me).setFirstResult(start).setMaxResults(size).getResultList();
        return new MyPage(posts.stream().map(p -> {
            var i = item(p);
            return new Mine(p.id, p.buildingId, buildings.get(p.buildingId), p.title, i.thumbnailUrl,
                    true, i.likeCount, i.isLiked, i.createdAt);
        }).toList(), total, page, size, (long) start + size < total);
    }

    @PostMapping("/me/bulk-delete")
    public Deleted bulk(@RequestBody Selection selection) {
        UUID me = visitor.require();
        if (selection.postIds == null || selection.postIds.isEmpty())
            throw new BoardError(400, "EMPTY_POST_IDS", "삭제할 게시글을 선택해 주세요.", "postIds");
        if (selection.postIds.stream().anyMatch(id -> id == null || id <= 0)) throw BoardError.invalid("postIds");
        var ids = selection.postIds.stream().distinct().toList();
        var posts = db.createQuery("from BoardPost where id in :ids order by id", BoardPost.class)
                .setParameter("ids", ids).setLockMode(LockModeType.PESSIMISTIC_WRITE).getResultList();
        if (posts.size() != ids.size())
            throw new BoardError(404, "POST_NOT_FOUND", "존재하지 않거나 삭제된 게시글이 포함되어 있습니다.", "postIds");
        if (posts.stream().anyMatch(p -> !me.equals(p.owner)))
            throw new BoardError(403, "NOT_POST_OWNER", "삭제 권한이 없는 게시글이 포함되어 있습니다.", "postIds");
        posts.forEach(db::remove);
        return new Deleted(ids.size(), ids);
    }

    @DeleteMapping("/me")
    public Map<String,Integer> deleteMine() {
        var posts = db.createQuery("from BoardPost where owner = :me order by id", BoardPost.class)
                .setParameter("me", visitor.require()).setLockMode(LockModeType.PESSIMISTIC_WRITE).getResultList();
        posts.forEach(db::remove);
        return Map.of("deletedCount", posts.size());
    }

    private String checked(String text, int max, String field) {
        if (text == null || text.isBlank() || text.length() > max) throw BoardError.invalid(field);
        return text.strip();
    }

    private void attach(BoardPost p, List<MultipartFile> files) {
        if (files == null) return;
        if (p.images.size() + files.size() > 3)
            throw new BoardError(400, "IMAGE_COUNT_EXCEEDED", "이미지는 최대 3장까지 첨부할 수 있습니다.", "images");
        for (var file : files) {
            var image = PostImage.upload(p, file);
            p.images.add(image);
            db.persist(image);
        }
    }

    @PostMapping(consumes="multipart/form-data")
    @ResponseStatus(CREATED)
    public Detail create(@RequestParam String buildingId, @RequestParam String title, @RequestParam String content,
                         @RequestPart(required=false) List<MultipartFile> images) {
        checkBuilding(buildingId);
        var p = new BoardPost();
        p.owner = visitor.id();
        p.buildingId = buildingId;
        p.title = checked(title, 100, "title");
        p.content = checked(content, 3000, "content");
        db.persist(p);
        attach(p, images);
        return view(p);
    }

    @GetMapping("/{postId}")
    @Transactional(readOnly = true)
    public Detail detail(@PathVariable long postId) {
        return view(find(postId, LockModeType.NONE));
    }

    @PatchMapping(value="/{postId}", consumes="multipart/form-data")
    public Detail edit(@PathVariable long postId, @RequestParam(required=false) String title,
            @RequestParam(required=false) String content, @RequestParam(required=false) List<Long> removeImageIds,
            @RequestPart(required=false) List<MultipartFile> images) {
        var p = find(postId, LockModeType.PESSIMISTIC_WRITE);
        checkOwner(p.owner);
        if (title == null && content == null && images == null && removeImageIds == null) throw BoardError.invalid(null);
        if (title != null) p.title = checked(title, 100, "title");
        if (content != null) p.content = checked(content, 3000, "content");
        if (removeImageIds != null) {
            if (!p.images.stream().map(img -> img.id).toList().containsAll(removeImageIds))
                throw new BoardError(400, "INVALID_IMAGE_ID", "유효하지 않은 이미지 ID입니다.", "removeImageIds");
            p.images.removeIf(img -> removeImageIds.contains(img.id));
        }
        attach(p, images);
        p.updatedAt = Instant.now();
        return view(p);
    }

    @DeleteMapping({"/{postId}", "/{postId}/delete"})
    @ResponseStatus(NO_CONTENT)
    public void delete(@PathVariable long postId) {
        var p = find(postId, LockModeType.PESSIMISTIC_WRITE);
        checkOwner(p.owner);
        db.remove(p);
    }

    @GetMapping("/{id}/comments")
    @Transactional(readOnly = true)
    public List<CommentView> comments(@PathVariable long id) {
        return find(id, LockModeType.NONE).comments.stream().map(this::view).toList();
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(CREATED)
    public CommentView comment(@PathVariable long id, @Valid @RequestBody NewComment input) {
        var p = find(id, LockModeType.PESSIMISTIC_WRITE);
        var c = new BoardComment();
        c.owner = visitor.id();
        c.content = input.content.strip();
        p.comments.add(c);
        db.persist(c);
        return view(c);
    }

    @DeleteMapping("/{id}/comments/{commentId}")
    @ResponseStatus(NO_CONTENT)
    public void removeComment(@PathVariable long id, @PathVariable long commentId) {
        var p = find(id, LockModeType.PESSIMISTIC_WRITE);
        var comment = p.comments.stream().filter(c -> c.id == commentId).findFirst()
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "댓글이 없습니다."));
        checkOwner(comment.owner);
        p.comments.remove(comment);
    }

    @PutMapping("/{postId}/like")
    public Like like(@PathVariable long postId) {
        var p = find(postId, LockModeType.PESSIMISTIC_WRITE);
        p.likes.add(visitor.require());
        return new Like(postId, p.likes.size(), true);
    }

    @DeleteMapping("/{postId}/like")
    public Like unlike(@PathVariable long postId) {
        var p = find(postId, LockModeType.PESSIMISTIC_WRITE);
        p.likes.remove(visitor.require());
        return new Like(postId, p.likes.size(), false);
    }
}
