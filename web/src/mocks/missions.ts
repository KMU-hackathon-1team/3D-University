// 미션 목업. spot = constants/spots.ts 키 (그 건물 앞에 가면 미션이 뜸)
export type Mission = {
  id: string;
  spot: string;
  emoji: string;
  title: string;
  description: string;
  action: "PHOTO" | "GREET" | "VISIT";
};

export const missions: Mission[] = [
  { id: "m1", spot: "mirae", emoji: "🏛️", title: "미래관 앞에서 미션 수행하기", description: "미래관 입구 표지판을 찾아 캐릭터와 사진을 찍어요", action: "PHOTO" },
  { id: "m2", spot: "bugak", emoji: "🌿", title: "북악관 옥상정원에서 사진 남기기", description: "북악관 옥상정원에서 캐릭터와 사진을 찍어요", action: "PHOTO" },
  { id: "m3", spot: "library", emoji: "📚", title: "성곡도서관 열람실 찾아가기", description: "성곡도서관 열람실을 찾아가요", action: "VISIT" },
  { id: "m4", spot: "gate", emoji: "🦁", title: "정문 앞 학교 상징물과 인사하기", description: "정문 앞 학교 상징물에 인사해요", action: "GREET" },
  { id: "m5", spot: "gonghak", emoji: "🐱", title: "공학관 뒤 고양이 구역 방문하기", description: "공학관 뒤 고양이 구역을 찾아가요", action: "VISIT" },
];
