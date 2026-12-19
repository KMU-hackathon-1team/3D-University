/**
 * 장면 모드 (주소 ?scene=)
 * - 'full' (기본): 상세 지형(잔디) + 건물·부지·도로 GLB 모델 + 우리 OSM 길·계단·광장·나무·모델 없는 건물
 * - 'kmu': 상세 지형 + GLB 모델만
 * - 'legacy': full과 같고 땅만 위성 사진
 */
export type SceneMode = 'full' | 'kmu' | 'legacy'
const q = new URLSearchParams(location.search).get('scene')
export const SCENE_MODE: SceneMode = q === 'kmu' || q === 'legacy' ? q : 'full'
export const KMU = SCENE_MODE === 'kmu'
