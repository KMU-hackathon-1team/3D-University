package com.kmu.api.campus;

import jakarta.persistence.*;

@Entity
class PlaceFavorite {
    @Id String favoriteKey;
    protected PlaceFavorite() {}
    PlaceFavorite(String key) { favoriteKey = key; }
}
