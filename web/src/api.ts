import type { Place, PlaceCategory, PlaceInfo } from "./types/place";
import type { OnboardingProfile } from "./types/user";
import { getOnboardingProfile } from "./utils/onboarding";
import { SPOTS } from "./constants/spots";
import { mockApi } from "./mocks/server";

// 지금은 목업 데이터로 동작. 실제 Spring Boot 서버는 VITE_USE_API=1 일 때만 사용
const USE_SERVER = import.meta.env.VITE_USE_API === "1";

export type Mission = {
  id: string;
  spot: string;
  name?: string;
  imageUrl?: string | null;
  title: string;
  emoji: string;
  description: string;
  x: number;
  z: number;
  action: "PHOTO" | "GREET" | "VISIT";
  done: boolean;
};
export type Tip = {
  id: string;
  emoji: string;
  text: string;
  likes: number;
  author: string;
  senior: boolean;
};
export type Pin = {
  id: string;
  x: number;
  z: number;
  emoji: string;
  text: string;
  likes: number;
  author: string;
  category?: PlaceCategory | null;
};
export type Detail = {
  place: Place;
  posts: Tip[];
  liked: boolean;
  info: PlaceInfo | null;
};
export type Today = {
  date: string;
  items: Mission[];
  recommendedId: string | null;
  doneCount: number;
  totalCount: number;
  radiusMeters: number;
};

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  if (!USE_SERVER) return (await mockApi(path, options)) as T;
  const response = await fetch("/api/" + path, {
    credentials: "include",
    ...options,
  });
  const body = await response.text();
  if (!response.ok) {
    let message = "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.";
    try {
      const e = JSON.parse(body);
      message = e.message || e.detail || message;
    } catch {
      /* proxy error */
    }
    throw new Error(message);
  }
  return JSON.parse(body || "null") as T;
}

export function put<T>(path: string, value: unknown) {
  return api<T>(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}

export async function saveProfile(profile: OnboardingProfile) {
  const saved = await put<OnboardingProfile>("profile", profile);
  localStorage.setItem("onboardingProfile", JSON.stringify(saved));
}

export async function bootstrap() {
  const profile = await api<OnboardingProfile | null>("profile");
  const previous = getOnboardingProfile();
  if (profile)
    localStorage.setItem("onboardingProfile", JSON.stringify(profile));
  else if (previous && !localStorage.getItem("profileMigrated"))
    await saveProfile(previous);
  else localStorage.removeItem("onboardingProfile");
  localStorage.setItem("profileMigrated", "1");

  const places = await api<Place[]>("places");
  for (const { id, name, x, z } of places) {
    if (x != null && z != null) SPOTS[id] = { name, x, z };
  }
  return { places, onboarded: !!getOnboardingProfile() };
}