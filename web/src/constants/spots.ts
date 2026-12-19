// 3D 캠퍼스 안 장소 위치 인덱스. 키 = 게시판 장소 id (mocks/places), 그 밖은 건물 앞 (미션 장소, mocks/missions)
// 좌표는 장면 좌표(m): x 동쪽, z 남쪽, 원점 = data/meta.json origin. 위치는 지도에서 눈대중으로 잡은 값
// shortcut: 손으로 넣은 목업 좌표, 백엔드에 장소 위치(위경도)가 생기면 그걸 장면 좌표로 바꿔 쓰기
export type Spot = { name: string; x: number; z: number }

export const SPOTS: Record<string, Spot> = {
  gate: { name: '정문', x: 95, z: 214 },
  '1': { name: '플레이스엔', x: 115, z: 35 }, // 본부관 앞 (기본 시작 위치)
  '2': { name: '지하세계', x: 80, z: 208 }, // 정문 앞
  '3': { name: '꿀사발 떡볶이', x: 45, z: 262 }, // 정문 건너편
  '4': { name: '천원의 아침', x: -18, z: 152 }, // 종합복지관 학생식당 앞
  // 정릉시장은 3D 캠퍼스 밖이라 없음
  mirae: { name: '미래관', x: 95, z: 214 }, // 정문 쪽 보도
  bugak: { name: '북악관', x: 74, z: -33 }, // 북악관 남쪽 보행로
  library: { name: '성곡도서관', x: -166, z: -98 }, // 도서관·글로벌센터 앞 광장
  gonghak: { name: '공학관', x: -150, z: -70 }, // 광장 남쪽 공학관 모서리
}

// 2D 지도(위경도) ↔ 3D 장면 좌표. 3D 데이터를 만든 식(scripts/fetch-campus.mjs)과 같아서 지도 핀이 3D 같은 자리에 찍힘
const LAT0 = 37.61157045, LNG0 = 126.99597299999999 // data/meta.json origin
const M_LAT = 111320, M_LNG = 111320 * Math.cos((LAT0 * Math.PI) / 180)
export const toXZ = (lat: number, lng: number) => ({ x: (lng - LNG0) * M_LNG, z: -(lat - LAT0) * M_LAT })
export const toLatLng = (x: number, z: number) => ({ lat: LAT0 - z / M_LAT, lng: LNG0 + x / M_LNG })

/** 주소 ?place=<id>의 장소. 모르는 id면 ?x=&z= 좌표 (관리 페이지에서 만든 미션 자리), 둘 다 없으면 null */
export function spotFromUrl(search = location.search) {
  const q = new URLSearchParams(search)
  const id = q.get('place')
  if (id && SPOTS[id]) return { id, ...SPOTS[id] }
  const x = Number(q.get('x')), z = Number(q.get('z'))
  return q.has('x') && q.has('z') && Number.isFinite(x) && Number.isFinite(z) ? { id: id ?? 'here', name: '미션 장소', x, z } : null
}
