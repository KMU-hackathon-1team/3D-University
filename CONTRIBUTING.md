# 협업 규칙 (해커톤용, 마감 12/20 08:00)

빠르게 올리는 게 우선입니다. 리뷰 기다리지 않고 **본인이 PR 만들고 바로 머지**합니다.

## 담당 폴더

| 사람 | 역할 | 주로 만지는 곳 |
|------|------|----------------|
| 강민지 | 프론트 | `web/` |
| 서재민, 조인서 | 백엔드 | `api/`, `compose.yaml` |
| 우예빈 | 기획·디자인 | `docs/`, `web/public/` 이미지·에셋 |

남의 폴더를 고쳐야 하면 단톡에 한 줄 남기고 고칩니다. `README.md`, `package.json`, `compose.yaml` 같은 공용 파일은 작게, 자주 머지합니다.

## 작업 흐름 (이슈 → 브랜치 → PR → 셀프 머지)

기록을 남기려고 **모든 작업은 이슈 하나 + PR 하나**로 남깁니다. 리뷰어는 없습니다. 본인이 만들고 본인이 머지합니다.

```bash
# 1. 이슈 만들기 (번호가 나옵니다. 예: #7)
gh issue create --title "웹: 로그인 화면" --body "할 일 한두 줄" --assignee @me

# 2. 브랜치 만들고 작업
git switch main && git pull
git switch -c feat/web-login
git add . && git commit -m "feat(web): 로그인 화면"
git push -u origin feat/web-login

# 3. PR 만들고 바로 머지 (본문에 Closes #7 → 머지되면 이슈 자동으로 닫힘)
gh pr create --fill --body "Closes #7"
gh pr merge --squash --delete-branch
```

웹에서 해도 됩니다: Issues → New issue → "작업" 템플릿, PR 본문에 `Closes #번호`.
5분 안에 끝나는 아주 작은 수정(오타 등)은 이슈 없이 PR만 올려도 됩니다.

- `main`에 직접 push 하지 않고 PR로 올립니다 (기록 남기기용, 리뷰는 필수 아님).
- 머지는 **Squash merge** 하나만 켜져 있습니다. 머지하면 브랜치는 자동 삭제됩니다.
- 브랜치는 짧게 (1~2시간 안에 머지). 오래 들고 있을수록 충돌이 커집니다.
- 머지 전에 `main`을 받아서 (`git pull origin main`) 충돌이 있으면 본인이 풀고 올립니다.
- 머지 후 `npm run build`가 깨지지 않았는지 한 번 확인합니다.

## 브랜치 이름

`종류/영역-내용` 예: `feat/web-map-marker`, `fix/api-login-500`, `docs/readme`

## 커밋 메시지

`종류(영역): 무엇을 했는지` (한국어 OK)

| 종류 | 언제 |
|------|------|
| `feat` | 기능 추가 |
| `fix` | 버그 수정 |
| `style` | 디자인·CSS |
| `refactor` | 동작 그대로 코드 정리 |
| `docs` | 문서 |
| `chore` | 설정, 패키지, 배포 |

영역: `web`, `api`, `db`, `infra`, `docs`

## 충돌 줄이는 법

- 같은 파일을 둘이 동시에 크게 고치지 않습니다. 시작 전에 단톡에 "○○ 파일 작업중" 한 줄.
- 큰 컴포넌트는 파일을 나눠서 만듭니다 (`App.tsx`에 다 넣지 않기).
- API 모양(요청/응답)이 바뀌면 프론트에 먼저 알립니다.
- `package-lock.json` 충돌은 `main` 쪽을 받고 `npm install` 다시 돌리면 됩니다.

## 하지 말 것

- 비밀값(`.env`, API 키, DB 비밀번호) 커밋 금지. `.env.example`에 키 이름만 적습니다.
- `git push --force`로 `main` 덮어쓰기 금지.
- `node_modules`, `dist` 커밋 금지 (`.gitignore`에 있음).
