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

[팀 명세](https://app.notion.com/p/33f9b2801ee7804fa5ecefe0913666b7?v=33f9b2801ee780d1a769000cfea7842c)에 맞춘 API입니다. 빌드 시 web/public/data/buildings.json을 포함하므로 건물이 바뀌면 다시 빌드합니다.

첫 목록 조회부터 fetch에 `credentials: "include"`를 사용합니다. 서버가 발급하는 campus_visitor 쿠키는 HttpOnly이고 1년간 유지됩니다. 쿠키를 지우면 이전 글의 작성 권한을 복구할 수 없습니다. 내 글 조회·삭제, 수정, 좋아요 요청에는 기존 쿠키가 필요합니다.

| 메서드 | 경로 | 입력 및 응답 |
| --- | --- | --- |
| GET | /api/posts | buildingId=way%2F172246893&page=0&size=20 → buildingId, items, page, size, hasNext |
| GET | /api/posts/{postId} | 게시글 상세와 images, createdAt, updatedAt |
| POST | /api/posts | FormData에 buildingId, title, content, 선택 사항인 images를 담아 전송. 상세 객체 반환 (201) |
| PATCH | /api/posts/{postId} | FormData로 title, content, images, removeImageIds 중 변경할 값만 전송 |
| DELETE | /api/posts/{postId} | 첨부 파일과 댓글도 삭제 (204). 표의 /api/posts/{postId}/delete도 지원 |
| GET | /api/posts/me | page, size → items, totalCount, page, size, hasNext. 항목에 buildingId와 buildingName 포함 |
| POST | /api/posts/me/bulk-delete | JSON `{"postIds":[1,3]}` → deletedCount, deletedPostIds. 타인 글이나 없는 글 포함 시 전부 취소 |
| DELETE | /api/posts/me | 모든 건물의 본인 작성 글 삭제 → deletedCount |
| PUT | /api/posts/{postId}/like | postId, likeCount, isLiked |
| DELETE | /api/posts/{postId}/like | postId, likeCount, isLiked |

목록은 최신순이며 한 페이지에 1~100개를 요청할 수 있습니다. 첫 사진이 thumbnailUrl이며 사진이 없으면 null입니다. isMine은 본인 작성 여부, isLiked는 본인 좋아요 여부입니다. 날짜는 한국 시각(+09:00)입니다.

제목은 100자, 본문은 3,000자까지입니다. JPEG, PNG, GIF를 파일당 5MB, 2,500만 화소 이하로 최대 3장까지 첨부할 수 있습니다. images와 removeImageIds는 같은 키로 반복해서 추가합니다. 브라우저가 multipart 경계를 지정하도록 Content-Type은 직접 설정하지 않습니다. 이미지 URL은 API 서버 기준입니다.

```js
const form = new FormData()
form.append("buildingId", "way/172246893")
form.append("title", "도서관 이용 안내")
form.append("content", "시험 기간 운영 시간입니다.")
for (const file of files) form.append("images", file)
const response = await fetch("http://localhost:8080/api/posts", {
  method: "POST", credentials: "include", body: form
})
```

오류 응답 예시를 참고하세요.

```json
{"code":"NOT_POST_OWNER","message":"삭제 권한이 없는 게시글이 포함되어 있습니다.","field":"postIds"}
```

기존 댓글 조회·작성(GET/POST /api/posts/{id}/comments)과 삭제(DELETE /api/posts/{id}/comments/{commentId})도 유지합니다. 배포 전 HTTPS, CORS, CSRF 보호와 DB 마이그레이션을 구성하세요.
