# 3D University API

Java 21과 Docker Desktop을 사용합니다. 저장소 루트의 .env.example을 .env로 복사하고 DB_PASSWORD에 로컬 비밀번호를 입력합니다. 기존 DB 볼륨이 있으면 초기 생성 시 사용한 값을 사용합니다.

PowerShell에서 저장소 루트를 기준으로 실행합니다.

```powershell
docker compose up -d --wait
$env:DB_PASSWORD = (Get-Content .env | ConvertFrom-StringData).DB_PASSWORD
Set-Location api
.\gradlew.bat bootRun
```

- [상태 확인](http://localhost:8080/api/health)
- [Swagger UI](http://localhost:8080/swagger-ui/index.html)
- [OpenAPI JSON](http://localhost:8080/v3/api-docs)

api 폴더에서 `./gradlew test`를 실행하면 별도의 H2 메모리 DB를 사용합니다.

## 건물별 게시판

빌드 시 web/public/data/buildings.json을 포함합니다. 건물 목록이 변경되면 다시 빌드합니다.
브라우저는 첫 목록 요청부터 `credentials: "include"`를 지정합니다. 서버는 1년간 유효한 HttpOnly UUID 쿠키로 작성자를 구분합니다. 쿠키를 지우면 이전 작성 권한을 복구할 수 없습니다.

| 메서드 | 경로 | 입력 |
| --- | --- | --- |
| GET | /api/posts | buildingId=way%2F172246888&page=0&size=20 (최신순, 최대 100개) |
| POST | /api/posts | buildingId, title, content |
| GET | /api/posts/{id} | 게시글 상세 |
| PUT | /api/posts/{id} | title, content |
| DELETE | /api/posts/{id} | 댓글과 좋아요도 삭제 |
| GET | /api/posts/{id}/comments | 작성순 |
| POST | /api/posts/{id}/comments | content |
| DELETE | /api/posts/{id}/comments/{commentId} | 댓글 작성자만 가능 |
| PUT | /api/posts/{id}/like | 중복 등록 방지 |
| DELETE | /api/posts/{id}/like | 좋아요 취소 |

요청 본문은 JSON입니다. 제목은 120자, 본문은 5000자, 댓글은 1000자까지 허용합니다.
응답의 mine은 본인 작성 여부, liked는 본인 좋아요 여부입니다.
잘못된 입력은 400, 작성 권한 불일치는 403, 없는 글과 댓글은 404로 응답합니다.

현재 설정은 로컬 개발용입니다. 배포 전에는 HTTPS, 허용 출처, CSRF 보호와 데이터베이스 마이그레이션을 구성하세요.
