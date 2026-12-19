# 3D 국민대학교

국민대학교 캠퍼스를 웹에서 3D로 걸어다닐 수 있는 프로젝트입니다. (멋쟁이사자처럼 국민대 해커톤 1팀)

- 바닥: Esri 위성사진을 입힌 지형 (고도 데이터, 운동장·코트는 평평하게)
- 건물: OpenStreetMap 건물 50개. 이름 있는 25개는 건물별로 모델링 (`web/src/buildings/custom/`), 나머지는 창문 외벽 기본 모양
- 찻길·보행로·계단·횡단보도, 버스정류장·분수·기념비·차단기(OSM), 가로등·벤치(보행로 따라 배치), 숲(나무), 해 그림자
- 캐릭터: Rapier 물리 캐릭터 컨트롤러, 3인칭 카메라. F 키로 자유 카메라

## 실행

```bash
cd web
npm install
npm run dev
```

브라우저에서 화면을 클릭하면 마우스로 시점 회전, WASD 이동, Shift 달리기, Space 점프, Esc 마우스 해제.
F 키: 자유 카메라 (WASD, Space/E 위, Ctrl/Q 아래, Shift 빠르게). 다시 F로 걷기.

## 구조

```
web/                      프론트엔드 (Vite + React + TypeScript)
  src/App.tsx             3D 씬 조립
  src/scene/              바닥·나무·해·이름표(World), 길·시설물(Streets), 캐릭터(Player), 자유 카메라(FreeCam)
  src/buildings/kit.tsx   건물 모델링 공용 도구 (Mass, SlopedRoof, Entrance, 창문 재질 등)
  src/buildings/custom/   건물별 모델. 파일 하나 추가하면 자동 적용 (README 참고)
  public/data/            캠퍼스 데이터 (커밋되어 있으므로 다시 받을 필요 없음)
    buildings.json        건물 [{id, name, height, footprint:[[x,z],...]}]  (단위 m)
    paths.json            길
    greens.json           숲·공원·운동장 영역 (나무 배치용)
    details.json          길가 시설물·운동장/코트 영역 (scripts/fetch-details.mjs)
    terrain.json          지형 높이 격자 4m (scripts/fetch-terrain.mjs, AWS Terrain Tiles 약 30m 해상도를 평활화)
    satellite.jpg         위성사진 (meta.json의 bbox에 맞춰 자름)
    meta.json             bbox, 원점(위경도), 크기
  scripts/fetch-campus.mjs  데이터 다시 받기: cd web && node scripts/fetch-campus.mjs
api/                      (예정) 백엔드
```

좌표계: 원점 = bbox 중심, x = 동쪽(m), z = 남쪽(m), y = 위.
`buildings.json`의 `heightSource`가 `estimate`인 높이는 층수를 어림한 값입니다. 개별 모델 파일이 있는 건물은 그 파일의 높이가 우선합니다.

## 데이터 출처

- 건물/길: © OpenStreetMap contributors (ODbL)
- 위성사진: Imagery © Esri (World Imagery)
- 지형 고도: AWS Terrain Tiles (Mapzen, SRTM 등). `web/public/data/terrain-kmu.json`(`scripts/import-kmu-terrain.mjs`로 생성, Source: kmu-campus-map)이 있으면 그 지형을 우선 씀
- 건물 모델 19동 + 부지·도로 모델 (`web/public/models/`): Source: kmu-campus-map
- 기본 화면은 상세 지형 + 모델만 보이는 모드. 예전 장면(위성 사진 땅, OSM 길·계단·나무)은 주소 뒤에 `?scene=legacy`
- 하늘 HDRI kloofendal_48d_partly_cloudy_puresky, 잔디 텍스처 leafy_grass: Poly Haven (CC0)

## 특정 지점 바로 보기

주소 뒤에 `?cam=x,y,z,yaw,pitch` 를 붙이면 그 자리에서 자유 카메라로 시작해요 (예: `http://localhost:5179/?cam=72,37,104,-0.6,-0.15` = 콘서트홀 앞 필로티). 잘못된 곳을 알려줄 때 이 주소를 같이 주면 바로 찾아갈 수 있어요.
