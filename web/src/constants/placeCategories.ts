import {
  Camera,
  Cat,
  Clock,
  Crown,
  Heart,
  Soup,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PlaceFilter } from "../types/place";

export const placeCategories: Record<
  PlaceFilter,
  { label: string; Icon: LucideIcon }
> = {
  senior: { label: "선배 픽", Icon: Crown },
  food: { label: "식당", Icon: Soup },
  date: { label: "데이트", Icon: Heart },
  cat: { label: "고양이", Icon: Cat },
  freeTime: { label: "공강시간", Icon: Clock },
  solo: { label: "혼밥", Icon: UserRound },
  photo: { label: "포토 스팟", Icon: Camera },
};
