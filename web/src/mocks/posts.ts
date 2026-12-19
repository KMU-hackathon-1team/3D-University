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

export const posts: Post[] = [
  { id: "p1", placeId: "3", emoji: "🔥", text: "어묵튀김 꼭 추가하세요", likes: 32, author: "국문 23", senior: true },
  { id: "p2", placeId: "3", emoji: "📷", text: "가게 앞 치즈냥이 오늘도 있음", likes: 19, author: "시디 24" },
  { id: "p3", placeId: "3", emoji: "❓", text: "혼밥 괜찮아요? 자리 넉넉해요", likes: 7, author: "경영 25" },
  { id: "p4", placeId: "4", emoji: "🍚", text: "8시 반 전에 가야 안 끊겨요", likes: 21, author: "컴공 22", senior: true },
  { id: "p5", placeId: "4", emoji: "💡", text: "학생증 꼭 챙기세요", likes: 9, author: "기계 24" },
  { id: "p6", placeId: "1", emoji: "🌿", text: "본부관 앞 잔디 공강 명당", likes: 14, author: "법학 23", senior: true },
  { id: "p7", placeId: "2", emoji: "🍲", text: "부대찌개 2인분부터인데 양 많아요", likes: 11, author: "건축 24" },
];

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
export type Pin = Omit<Post, "placeId"> & { x: number; z: number };
const PINS = "myPins";
export const pins = (): Pin[] => {
  try {
    return JSON.parse(localStorage.getItem(PINS) ?? "[]");
  } catch {
    return [];
  }
};
export function addPin(x: number, z: number, text: string, tag?: string) {
  const pin: Pin = { id: `pin-${Date.now()}`, x, z, emoji: "📌", text: tag ? `[${tag}] ${text}` : text, likes: 0, author: "나" };
  localStorage.setItem(PINS, JSON.stringify([...pins(), pin]));
  return pin;
}
