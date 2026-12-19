# 3D 국민대학교

국민대학교 캠퍼스를 웹에서 3D로 걸어다닐 수 있는 프로젝트입니다. (멋쟁이사자처럼 국민대 해커톤 1팀)

- 바닥: Esri 위성사진 (평면)
- 건물: OpenStreetMap 건물 외곽선을 높이만큼 돌출 (50개)
- 캐릭터: Rapier 물리 캐릭터 컨트롤러, 3인칭 카메라

## 실행

```bash
cd web
npm install
npm run dev
```

브라우저에서 화면을 클릭하면 마우스로 시점 회전, WASD 이동, Shift 달리기, Space 점프, Esc 마우스 해제.

## 구조

```
web/                      프론트엔드 (Vite + React + TypeScript)
  src/App.tsx             3D 씬 (바닥, 건물, 캐릭터, 건물 이름표)
  public/data/            캠퍼스 데이터 (커밋되어 있으므로 다시 받을 필요 없음)
    buildings.json        건물 [{id, name, height, footprint:[[x,z],...]}]  (단위 m)
    paths.json            길 (아직 화면에 안 그림)
    satellite.jpg         위성사진 (meta.json의 bbox에 맞춰 자름)
    meta.json             bbox, 원점(위경도), 크기
  scripts/fetch-campus.mjs  데이터 다시 받기: cd web && node scripts/fetch-campus.mjs
api/                      (예정) 백엔드
```

좌표계: 원점 = bbox 중심, x = 동쪽(m), z = 남쪽(m), y = 위.
OSM에 높이 정보가 없는 건물은 10m로 되어 있습니다. `buildings.json`의 `height`를 고치면 바로 반영됩니다.

## 데이터 출처

- 건물/길: © OpenStreetMap contributors (ODbL)
- 위성사진: Imagery © Esri (World Imagery)
