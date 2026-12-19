// 미션 목업. spot = constants/spots.ts 키 (그 건물 앞에 가면 미션이 뜸)
export type Mission = {
  id: string;
  spot: string;
  emoji: string;
  title: string;
  done?: boolean;
};

export const missions: Mission[] = [
  { id: "m1", spot: "mirae", emoji: "🏛️", title: "미래관 앞에서 미션 수행하기" },
  { id: "m2", spot: "bugak", emoji: "🌿", title: "북악관 옥상정원에서 사진 남기기" },
  { id: "m3", spot: "library", emoji: "📚", title: "성곡도서관 열람실 찾아가기" },
  { id: "m4", spot: "gate", emoji: "🦁", title: "정문 앞 학교 상징물과 인사하기" },
  { id: "m5", spot: "gonghak", emoji: "🐱", title: "공학관 뒤 고양이 구역 방문하기", done: true },
];
