// 게시물 목업. placeId = 게시판 장소 id (= spots.ts 키라 3D 그 자리에서 뜸)
export type Post = {
  id: string;
  placeId: string;
  emoji: string;
  text: string;
  likes: number;
  author: string;
  senior?: boolean;
};

export const posts: Post[] = []; // 실제 글은 /admin/posts 에서 넣는다

// 목업 모드에서 내가 쓴 글은 이 기기(localStorage)에만
const MINE = "myPosts";
const mine = (): Post[] => {
  try {
    return JSON.parse(localStorage.getItem(MINE) ?? "[]");
  } catch {
    return [];
  }
};

/** 장소의 인기글 (좋아요 순, 같으면 최신 글 먼저) */
export const topPosts = (placeId: string, n = 3) =>
  [...mine().reverse(), ...posts]
    .filter((p) => p.placeId === placeId)
    .sort((a, b) => b.likes - a.likes)
    .slice(0, n);

export function addPost(placeId: string, text: string, tag?: string) {
  const post: Post = { id: `my-${Date.now()}`, placeId, emoji: "✏️", text: tag ? `[${tag}] ${text}` : text, likes: 0, author: "나" };
  localStorage.setItem(MINE, JSON.stringify([...mine(), post]));
  return post;
}

// 장소 근처가 아닌 곳에 쓴 글: 그 자리 좌표로 핀이 됨
export type Pin = Omit<Post, "placeId"> & { x: number; z: number; category?: import("../types/place").PlaceCategory | null };
const PINS = "myPins";
export const pins = (): Pin[] => {
  try {
    return JSON.parse(localStorage.getItem(PINS) ?? "[]");
  } catch {
    return [];
  }
};
export function addPin(x: number, z: number, text: string, tag?: string, category?: Pin["category"]) {
  const pin: Pin = { id: `pin-${Date.now()}`, x, z, emoji: "📌", text: tag ? `[${tag}] ${text}` : text, likes: 0, author: "나", category };
  localStorage.setItem(PINS, JSON.stringify([...pins(), pin]));
  return pin;
}
