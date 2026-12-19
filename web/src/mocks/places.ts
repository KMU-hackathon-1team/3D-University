import type { Place } from "../types/place";

export const places: Omit<Place, "x" | "z">[] = []; // 실제 장소는 /admin/posts 에서 넣는다
