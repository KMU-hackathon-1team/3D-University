package com.kmu.api.board;

import jakarta.persistence.EntityManager;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class ImageController {
    private final EntityManager db;
    ImageController(EntityManager db) { this.db = db; }

    @GetMapping("/images/{postId}/{imageId}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> get(@PathVariable long postId, @PathVariable long imageId) {
        var image = db.find(PostImage.class, imageId);
        if (image == null || !db.getEntityManagerFactory().getPersistenceUnitUtil()
                .getIdentifier(image.post).equals(postId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.type))
                .header("X-Content-Type-Options", "nosniff").body(image.data.getBytes());
    }
}
