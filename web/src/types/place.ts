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
  imageUrl?: string;
  badge?: PlaceBadge;
};
