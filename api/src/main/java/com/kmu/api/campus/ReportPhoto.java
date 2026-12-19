package com.kmu.api.campus;

import jakarta.persistence.*;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.IOException;

@Entity
public class ReportPhoto {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String type;
    @Column(length = 5242880)
    byte[] bytes;
    public String type() { return type; }
    public byte[] bytes() { return bytes; }

    public static ReportPhoto upload(MultipartFile file) {
        var image = new ReportPhoto();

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

            image.bytes = file.getBytes();
            return image;
        } catch (IOException | IllegalArgumentException ex) {
            throw unsupported();
        }
    }

    private static ApiError unsupported() {
        return new ApiError(415, "UNSUPPORTED_IMAGE", "지원하지 않는 이미지 형식입니다.", "images");
    }
}
