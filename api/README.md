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
