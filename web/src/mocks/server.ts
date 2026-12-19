// 목업 API: 서버 없이 /api 경로를 이 기기(localStorage) 데이터로 흉내 낸다.
// 실제 서버를 쓰려면 VITE_USE_API=1 로 빌드·실행 (src/api.ts).
import { SPOTS } from "../constants/spots";
import { places } from "./places";
import type { Place } from "../types/place";
import { missions } from "./missions";
import { addPin, addPost, pins, topPosts } from "./posts";
import { completeMission, doneMissions } from "../utils/missionProgress";

const RADIUS_M = 18;
const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) =>
  localStorage.setItem(key, JSON.stringify(value));
const json = (options?: RequestInit) =>
  JSON.parse(String(options?.body ?? "{}"));
const fail = (message: string) => {
  throw new Error(message);
};

const allPlaces = () => [
  ...places.map((p) => ({
    ...p,
    x: SPOTS[p.id]?.x ?? null,
    z: SPOTS[p.id]?.z ?? null,
  })),
  ...read<Place[]>("customPlaces", []), // /admin/posts 에서 추가한 장소
];

// /admin/missions 에서 추가한 미션 (이 기기에만)
type Added = {
  id: string;
  spot: string;
  name: string;
  emoji: string;
  title: string;
  description: string;
  x: number;
  z: number;
  action: string;
};

const added = () => read<Added[]>("customMissions", []);
const allMissions = () => [
  ...missions.map((m) => ({
    ...m,
    name: SPOTS[m.spot]?.name ?? m.spot,
    x: SPOTS[m.spot]?.x ?? 0,
    z: SPOTS[m.spot]?.z ?? 0,
  })),
  ...added(),
];

function today() {
  const done = doneMissions();
  const items = allMissions().map((m) => ({ ...m, done: done.includes(m.id) }));
  return {
    date: new Date().toLocaleDateString("sv"),
    items,
    recommendedId: items.find((m) => !m.done)?.id ?? null,
    doneCount: items.filter((m) => m.done).length,
    totalCount: items.length,
    radiusMeters: RADIUS_M,
  };
}

export async function mockApi(
  path: string,
  options?: RequestInit,
): Promise<unknown> {
  const method = options?.method ?? "GET";
  const [route, id, sub] = path
    .split("?")[0]
    .split("/")
    .map(decodeURIComponent);

  if (route === "profile") {
    if (method === "PUT") {
      const profile = json(options);
      write("onboardingProfile", profile);
      return profile;
    }
    return read("onboardingProfile", null);
  }
  if (route === "missions") {
    if (method === "POST") {
      const { spot, name, emoji, title, description, x, z, action } =
        json(options);
      if (!name?.trim() || !title?.trim())
        fail("장소 이름과 미션 제목을 써 주세요.");
      if (!Number.isFinite(x) || !Number.isFinite(z))
        fail("캠퍼스 좌표 x와 z를 함께 보내 주세요.");
      const m = {
        id: "c" + Date.now(),
        spot: spot || "custom",
        name: name.trim(),
        emoji: emoji?.trim() || "📍",
        title: title.trim(),
        description: description?.trim() ?? "",
        x,
        z,
        action,
      };
      write("customMissions", [...added(), m]);
      return m;
    }
    if (method === "PUT" && sub === "complete") {
      if (!allMissions().some((m) => m.id === id)) fail("없는 미션이에요.");
      const wasDone = doneMissions().includes(id);
      completeMission(id);
      return {
        id,
        done: true,
        newlyCompleted: !wasDone,
        completedAt: new Date().toISOString(),
      };
    }
    return today();
  }
  if (route === "pins") {
    if (method !== "POST") return pins();
    const { text, tag, x, z, category } = json(options);
    if (!text?.trim() || text.length > 120) fail("글은 1~120자로 써 주세요.");
    if (!Number.isFinite(x) || !Number.isFinite(z))
      fail("위치를 알 수 없어요.");
    return addPin(x, z, text.trim(), tag, category);
  }
  if (route === "place-reports") {
    const body = options?.body as FormData;
    const report = Object.fromEntries(
      [...body.entries()].filter(([k]) => k !== "photo"),
    );
    write("placeReports", [
      ...read<unknown[]>("placeReports", []),
      { ...report, createdAt: new Date().toISOString() },
    ]);
    return {
      reportId: Date.now(),
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };
  }
  if (route === "places") {
    if (!id && method === "POST") {
      const { name, category, description, x, z } = json(options);
      if (!name?.trim() || !category)
        fail("장소 이름과 카테고리를 골라 주세요.");
      if (!Number.isFinite(x) || !Number.isFinite(z))
        fail("위치를 알 수 없어요.");
      const place = {
        id: "report-" + Date.now(),
        name: name.trim(),
        category,
        description: description?.trim() ?? "",
        recommendationCount: 0,
        seniorRecommendationCount: 0,
        updatedLabel: "방금 등록",
        x,
        z,
      };
      write("customPlaces", [...read<unknown[]>("customPlaces", []), place]);
      return place;
    }
    if (!id) return allPlaces();
    const place =
      allPlaces().find((p) => p.id === id) ?? fail("없는 장소예요.");
    const liked = read<string[]>("favorites", []);
    if (sub === "favorite") {
      const on = !!json(options).liked;
      write(
        "favorites",
        on ? [...new Set([...liked, id])] : liked.filter((x) => x !== id),
      );
      return { liked: on };
    }
    if (sub === "posts") {
      const { text, tag } = json(options);
      if (!text?.trim() || text.length > 120)
        fail("후기는 1~120자로 써 주세요.");
      return addPost(id, text.trim(), tag);
    }
    return {
      place,
      liked: liked.includes(id),
      posts: topPosts(id, 5).map((p) => ({ ...p, senior: !!p.senior })),
      info: null,
    };
  }
  return fail("목업에 없는 경로예요: " + path);
}