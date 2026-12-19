/**
 * 장면 모드
 * - 'kmu' (기본): 상세 지형 + 건물·부지·도로 GLB 모델만 (잔디 땅). 우리 OSM 길·계단·나무·절차 건물은 숨김
 * - 'legacy': 예전 장면 (위성 사진 땅, OSM 길·계단·광장·나무·절차 건물). 주소에 ?scene=legacy
 */
export type SceneMode = 'kmu' | 'legacy'
export const SCENE_MODE: SceneMode = new URLSearchParams(location.search).get('scene') === 'legacy' ? 'legacy' : 'kmu'
export const KMU = SCENE_MODE === 'kmu'
