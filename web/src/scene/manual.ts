// OSM·고도 데이터로는 안 나오는 곳을 위성사진·팀원 지적으로 직접 고친 목록
import type { XZ } from '../buildings/kit'
import type { PathData } from './World'

/** 평평한 광장 (지형을 이 높이로 다듬고 포장면을 깜) */
export const PLAZAS: { name: string; polygon: XZ[] }[] = [
  // 체육관 앞(남서쪽) 평지: 경영관에서 올라오는 길의 짧은 갈래(service 573175930)가 여기로 들어옴
  { name: '체육관 앞 광장', polygon: [[186, 66], [193, 60], [202, 57], [207, 63], [208, 73], [201, 80], [194, 79], [187, 73]] },
]

/** OSM 길을 바꿔 그림: id → 대신 쓸 길들 */
const REPLACE: Record<number, PathData[]> = {
  // 법학관 → 영빈관 한 줄 긴 계단(steps 560449173)을: 법학관에서 체육관 앞 광장까지 짧은 계단 + 광장에서 영빈관 쪽으로 내려가는 계단
  560449173: [
    { id: 560449173_1, kind: 'steps', points: [[181, 69], [187, 72.5]] },
    { id: 560449173_2, kind: 'footway', points: [[187, 72.5], [191, 76], [199, 81.5]] },
    { id: 560449173_3, kind: 'steps', points: [[199, 81.5], [229, 102]] },
  ],
}

export function applyPathFixes(paths: PathData[]) {
  return paths.flatMap((p) => REPLACE[p.id] ?? [p])
}
