// 미션 목업. spot = constants/spots.ts 키 (그 건물 앞에 가면 미션이 뜸)
export type Mission = {
  id: string;
  spot: string;
  emoji: string;
  title: string;
  description: string;
  action: "PHOTO" | "GREET" | "VISIT";
};

export const missions: Mission[] = []; // 실제 미션은 /admin/missions 에서 넣는다
