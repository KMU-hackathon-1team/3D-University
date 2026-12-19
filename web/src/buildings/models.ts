// 건물 GLB 모델 (public/models/). 있는 건물은 절차 모델 대신 이걸 그림. -site/-ground/-road 등은 건물과 땅을 잇는 부지(옹벽·계단·마당·도로)
// Source: kmu-campus-map (building models)
export const MODELS: Record<string, string[]> = {
  'way/172646936': ['modular-building.glb'], // 본부관
  'way/172246889': ['bugakgwan.glb'],
  'way/172246892': ['beobhakgwan.glb', 'beobhakgwan-site.glb'],
  'way/172246888': ['cheyukgwan.glb', 'cheyukgwan-site.glb', 'cheyukgwan-road-ne.glb'],
  'way/172536209': ['concert-hall.glb', 'concert-hall-site.glb'],
  'way/172918337': ['gonghakgwan.glb', 'gonghakgwan-site.glb', 'gonghakgwan-eastroad.glb'],
  'way/579857197': ['gukjegwan.glb', 'gukjegwan-site.glb'],
  'way/172646933': ['gwahakgwan.glb', 'gwahakgwan-site.glb', 'gwahakgwan-ground.glb', 'gwahakgwan-southroad.glb'],
  'way/579857196': ['gyeongsanggwan.glb', 'gyeongsanggwan-site.glb'],
  'way/172646935': ['gyeongyeonggwan.glb', 'gyeongyeonggwan-site.glb'],
  'way/172246894': ['johyeonggwan.glb', 'johyeonggwan-site.glb'],
  'way/172646937': ['jonghap-bokjigwan.glb', 'jonghap-bokjigwan-site.glb'],
  'relation/6983647': ['mirae-gwan.glb', 'mirae-gwan-site.glb'],
  'way/172646941': ['pyeongsaeng-gyoyuk-silgigwan.glb', 'pyeongsaeng-gyoyuk-silgigwan-site.glb', 'pyeongsaeng-gyoyuk-silgigwan-street.glb'],
  'way/672438755': ['saenghwalgwan-d.glb', 'saenghwalgwan-d-core.glb', 'saenghwalgwan-d-site.glb', 'saenghwalgwan-d-ground.glb', 'saenghwalgwan-d-nwroad.glb'],
  'way/432296243': ['saenghwalgwan.glb', 'saenghwalgwan-site.glb', 'saenghwalgwan-site-west.glb', 'saenghwalgwan-street.glb'],
  'way/470221350': ['sanhak-hyeopnyeokgwan.glb', 'sanhak-hyeopnyeokgwan-site.glb', 'sanhak-hyeopnyeokgwan-ground.glb', 'sanhak-hyeopnyeokgwan-jeongneung.glb'],
  'way/172246893': ['seonggok-library.glb', 'seonggok-library-site.glb'],
  'way/172646938': ['yesulgwan.glb', 'yesulgwan-site.glb'],
}
// 모델 좌표계는 원점이 같고(126.99597, 37.61157) 남북 1도를 110540m로 계산 → 우리는 111320m. 남북 위치를 이 비율만큼 보정
export const Z_FIX = 111320 / 110540 - 1

/** 모델을 원본 지형에 놓을 때 쓰던 높이 보정(m) */
export const OFFSET_Y: Record<string, number> = {
  'way/172246889': -12.7, // 북악관
  'way/172918337': -2.5, // 공학관
  'way/579857197': -8, // 국제관
  'way/579857196': -8, // 경상관
  'way/172646935': -4.8, // 경영관
}
