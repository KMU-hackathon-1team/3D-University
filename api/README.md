# 3D University API

Java 21과 Docker Desktop을 사용합니다. 저장소 루트의 .env.example을 .env로 복사하고 DB_PASSWORD에 로컬 비밀번호를 입력합니다. 기존 DB 볼륨이 있으면 초기 생성 시 사용한 값을 사용합니다.

PowerShell에서 저장소 루트를 기준으로 실행합니다.

```powershell
docker compose up -d --wait
$env:DB_PASSWORD = (Get-Content .env | ConvertFrom-StringData).DB_PASSWORD
Set-Location api
.\gradlew.bat bootRun
```

다른 PowerShell 창에서 저장소 루트 기준으로 아래 명령을 실행합니다.

```powershell
Set-Location web
npm.cmd ci
npm.cmd run dev
```

[웹](http://localhost:5173/)에서 /api 요청을 Vite가 localhost:8080으로 전달합니다. 배포 시에도 /api를 같은 호스트의 Spring Boot 서버로 연결합니다. [Swagger UI](http://localhost:8080/swagger-ui/index.html)와 [OpenAPI JSON](http://localhost:8080/v3/api-docs)에서 실행 중인 API를 확인합니다.

## 프론트 화면과 API

| 화면 | 메서드와 경로 | 동작 |
| --- | --- | --- |
| 온보딩 | GET /api/profile | 첫 요청에서 익명 쿠키를 설정합니다. 프로필이 없으면 응답 본문은 비어 있습니다. |
| 온보딩 | PUT /api/profile | name(1~12자), role(freshman 또는 student), character(rabbit 또는 cat)를 저장합니다. |
| 지도·명소 랭킹 | GET /api/places | 등록된 명소와 좌표를 조회합니다. 웹에서 검색, 카테고리 필터와 추천순·선배 픽순 정렬을 적용합니다. |
| 명소 상세 | GET /api/places/{id} | place, liked, posts(좋아요 순 최대 5개)를 반환합니다. |
| 3D 한 줄 후기 | POST /api/places/{id}/posts | JSON `{"text":"혼밥하기 좋아요","tag":"혼밥","x":115,"z":35}`. 18m 안에서 1~120자, 선택 태그는 친구랑·혼밥·데이트입니다. |
| 찜 | PUT /api/places/{id}/favorite | JSON `{"liked":true}`로 저장하고 false로 취소합니다. 개인 찜은 공개 추천 수에 영향을 주지 않습니다. |
| 명소 제보 | POST /api/place-reports | multipart/form-data로 아래 필드를 전송합니다. |
| 제보 사진 | GET /api/places/{reportId}/photo | 승인한 제보만 조회할 수 있습니다. 목록이 반환한 imageUrl을 사용합니다. |

온보딩 예시

```json
{"name":"캠퍼스친구","role":"freshman","character":"rabbit"}
```

프로필과 찜, 한 줄 후기, 미션은 HttpOnly 쿠키 campus_visitor에 연결됩니다. 웹은 기존 로컬 프로필을 처음 한 번만 이전합니다. 이후에는 쿠키가 사라지면 새 방문자로 시작합니다. 기존 로컬 제보는 자동으로 전송하지 않습니다.

### 명소 제보

- name(필수, 최대 40자), category(food, date, cat, freeTime, solo, photo), x, z(캠퍼스 좌표)가 필요합니다. 위경도는 서버에서 계산합니다.
- 기존 장소에 맞춘 경우 placeId를 전송합니다. memo는 최대 200자, photo는 JPEG, PNG, GIF 중 하나이며 5MB와 2,500만 화소까지 받습니다.
- 성공 시 201과 reportId, status(PENDING), createdAt을 반환합니다. 승인 전에는 지도, 랭킹, 사진을 공개하지 않습니다.
- 검토 화면은 없습니다. 운영자가 DB에서 place_report의 해당 행을 확인해 approved를 true로 변경하면 다음 목록 조회에 반영됩니다. 사진이 없으면 연결된 장소의 3D 이미지가 있을 때 사용합니다.
- 기본 명소 5개와 선배 추천 글 7개, 추천 수는 웹 시안의 초기 데이터입니다. 찜, 미션, 프로필, 한 줄 후기와 제보는 PostgreSQL에 저장됩니다.

### 제외된 기능

질문·꿀팁 탭은 화면에서 준비 중입니다. 예전 건물 게시글·댓글·게시글 좋아요·이미지 및 테스트용 health 경로는 Gradle 빌드에서 제외했습니다. 기존 DB 테이블은 삭제하지 않습니다. 예전 게시판 명세와 현재 API가 다르므로 실행 중인 Swagger를 기준으로 확인합니다.

api 폴더에서 `./gradlew test`를 실행하면 H2 메모리 DB로 테스트합니다. 웹은 web 폴더에서 `npm run build`로 검증합니다.

## 오늘의 미션

웹의 3D 도착 팝업(#64)을 기준으로 **도착 반경은 18m**입니다. 이전 노션 명세의 15m와 별도 시작 단계는 더 이상 사용하지 않습니다. 도착 팝업에서 나중에를 선택하면 서버 요청이 없습니다.

| 메서드와 경로 | 입력 | 응답 (200) |
| --- | --- | --- |
| GET /api/missions | filter=all 또는 todo, done. x와 z는 함께 생략 가능 | date, totalCount, doneCount, radiusMeters, recommendedId, items |
| PUT /api/missions/{id}/complete | JSON `{"x":95,"z":214,"action":"PHOTO"}` | id, done, newlyCompleted, completedAt |

- 매일 한국 시각 자정에 새 날짜로 전환합니다. 첫 완료만 newlyCompleted가 true입니다.
- 현재 위치를 모르면 첫 미완료 미션을 추천합니다. 미래관과 정문의 기본 위치가 같아 /explore?place=mirae&mission=m1처럼 미션 ID도 함께 넘깁니다.
- 촬영(PHOTO), 방문(VISIT), 인사(GREET)는 웹에서 수행합니다. 서버는 웹이 보낸 3D 좌표와 동작 종류를 확인합니다. 실제 GPS나 사진 진위를 검증하지 않습니다. 기념사진은 사용자가 자신의 기기에 저장할 수 있습니다.
- 반경 초과는 409 OUT_OF_RANGE, 잘못된 동작은 400 INVALID_ACTION, 없는 미션은 404 MISSION_NOT_FOUND로 응답합니다.

## 개발 참고

3D 장면을 새로 촬영하는 Vite 개발용 파일 쓰기 기능은 기본적으로 꺼져 있습니다. 필요한 경우에만 로컬에서 SAVE_SHOTS=1로 개발 서버를 실행합니다. 배포 시 HTTPS와 허용 출처, CSRF 보호, DB 마이그레이션을 구성합니다.
