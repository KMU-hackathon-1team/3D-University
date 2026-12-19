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
import java.time.Instant;
import java.util.*;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/posts")
@Transactional
class BoardController {
    private final EntityManager db;
    private final Visitor visitor;
    private final Set<String> buildings = new HashSet<>();

    BoardController(EntityManager db, Visitor visitor, ObjectMapper mapper) throws IOException {
        this.db = db;
        this.visitor = visitor;
        try (var input = new ClassPathResource("buildings.json").getInputStream()) {
            mapper.readTree(input).forEach(node -> buildings.add(node.get("id").asString()));
        }
    }

    record CreatePost(@NotBlank String buildingId, @NotBlank @Size(max=120) String title,
                      @NotBlank @Size(max=5000) String content) {}
    record EditPost(@NotBlank @Size(max=120) String title, @NotBlank @Size(max=5000) String content) {}
    record NewComment(@NotBlank @Size(max=1000) String content) {}
    record PostView(long id, String buildingId, String title, String content, Instant createdAt,
                    boolean mine, int likeCount, boolean liked, int commentCount) {}
    record CommentView(long id, String content, Instant createdAt, boolean mine) {}

    private PostView view(BoardPost p) {
        UUID me = visitor.id();
        return new PostView(p.id, p.buildingId, p.title, p.content, p.createdAt,
                me.equals(p.owner), p.likes.size(), p.likes.contains(me), p.comments.size());
    }

    private CommentView view(BoardComment c) {
        return new CommentView(c.id, c.content, c.createdAt, visitor.id().equals(c.owner));
    }

    private void checkBuilding(String id) {
        if (!buildings.contains(id)) throw new ResponseStatusException(BAD_REQUEST, "등록되지 않은 건물입니다.");
    }

    private void checkOwner(UUID owner) {
        if (!visitor.id().equals(owner)) throw new ResponseStatusException(FORBIDDEN, "작성자만 변경할 수 있습니다.");
    }

    private BoardPost find(long id, LockModeType lock) {
        var post = db.find(BoardPost.class, id, lock);
        if (post == null) throw new ResponseStatusException(NOT_FOUND, "게시글이 없습니다.");
        return post;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<PostView> list(@RequestParam String buildingId,
            @RequestParam(defaultValue="0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue="20") @Min(1) @Max(100) int size) {
        checkBuilding(buildingId);
        visitor.id();
        return db.createQuery("from BoardPost where buildingId = :building order by id desc", BoardPost.class)
                .setParameter("building", buildingId).setFirstResult(page * size).setMaxResults(size)
                .getResultList().stream().map(this::view).toList();
    }

    @PostMapping
    @ResponseStatus(CREATED)
    public PostView create(@Valid @RequestBody CreatePost input) {
        checkBuilding(input.buildingId);
        var p = new BoardPost();
        p.owner = visitor.id();
        p.buildingId = input.buildingId;
        p.title = input.title.strip();
        p.content = input.content.strip();
        db.persist(p);
        return view(p);
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public PostView detail(@PathVariable long id) {
        return view(find(id, LockModeType.NONE));
    }

    @PutMapping("/{id}")
    public PostView edit(@PathVariable long id, @Valid @RequestBody EditPost input) {
        var p = find(id, LockModeType.PESSIMISTIC_WRITE);
        checkOwner(p.owner);
        p.title = input.title.strip();
        p.content = input.content.strip();
        return view(p);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(NO_CONTENT)
    public void delete(@PathVariable long id) {
        var p = find(id, LockModeType.PESSIMISTIC_WRITE);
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

    @PutMapping("/{id}/like")
    @ResponseStatus(NO_CONTENT)
    public void like(@PathVariable long id) {
        find(id, LockModeType.PESSIMISTIC_WRITE).likes.add(visitor.id());
    }

    @DeleteMapping("/{id}/like")
    @ResponseStatus(NO_CONTENT)
    public void unlike(@PathVariable long id) {
        find(id, LockModeType.PESSIMISTIC_WRITE).likes.remove(visitor.id());
    }
}
