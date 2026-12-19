package com.kmu.api.board;

import jakarta.persistence.*;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.IOException;

@Entity
class PostImage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    BoardPost post;
    String type;
    @OneToOne(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    ImageData data;

    static PostImage upload(BoardPost post, MultipartFile file) {
        var image = new PostImage();
        image.post = post;
        try (var stream = new MemoryCacheImageInputStream(file.getInputStream())) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw unsupported();
            var reader = readers.next();
            try {
                reader.setInput(stream);
                image.type = switch (reader.getFormatName().toUpperCase(java.util.Locale.ROOT)) {
                    case "JPEG" -> "image/jpeg";
                    case "PNG" -> "image/png";
                    case "GIF" -> "image/gif";
                    default -> throw unsupported();
                };
                if ((long) reader.getWidth(0) * reader.getHeight(0) > 25000000) throw unsupported();
                reader.read(0);
            } finally {
                reader.dispose();
            }
            image.data = new ImageData();
            image.data.bytes = file.getBytes();
            return image;
        } catch (IOException | IllegalArgumentException ex) {
            throw unsupported();
        }
    }

    private static BoardError unsupported() {
        return new BoardError(415, "UNSUPPORTED_IMAGE", "지원하지 않는 이미지 형식입니다.", "images");
    }
}

@Entity
class ImageData {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(length = 5242880)
    byte[] bytes;
    public byte[] getBytes() { return bytes; }
}
