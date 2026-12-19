export type PlaceCategory =
  | "food"
  | "date"
  | "cat"
  | "freeTime"
  | "solo"
  | "photo";

export type PlaceFilter = "senior" | PlaceCategory;

export type PlaceBadge = "senior" | "hot";

export type Place = {
  id: string;
  name: string;
  category: PlaceCategory;
  description: string;
  recommendationCount: number;
  seniorRecommendationCount: number;
  updatedLabel: string;
  x: number | null;
  z: number | null;
  shotId?: string | null;
  imageUrl?: string | null;
  badge?: PlaceBadge | null;
};

export type PlaceInfo = {
  representativeMenu: string;
  priceRange: string;
  businessHours: string;
  hoursNote: string;
};
