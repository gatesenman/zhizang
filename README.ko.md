# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

지장: 로컬 지식과 북마크 관리 데스크톱 앱

**최신 릴리스:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (미리 보기 릴리스)

지장: 로컬 지식과 북마크 관리 데스크톱 앱

## 스크린샷

![작업대와 로컬 페이지 미리보기](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*작업대와 로컬 페이지 미리보기*

![작업대와 메모](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*작업대와 메모*

![다크 레이아웃](docs/layout-polish/screenshots/暗色布局.webp)

*다크 레이아웃*

![전체 너비 목록](docs/layout-polish/screenshots/全宽列表.webp)

*전체 너비 목록*

![설정과 데이터 디렉터리](docs/screenshots/设置与数据目录-0.2验收.webp)

*설정과 데이터 디렉터리*

![첫 실행 마법사](docs/screenshots/首次运行向导-0.2验收.webp)

*첫 실행 마법사*

## 기능

- **북마크 관리**: 목록/카드 보기, FTS5 전체 검색, 분류 트리, 색상 태그, 별표/나중에 읽기/고정, 휴지통, 끌어서 분류, 일괄 작업, 바로 가기 메뉴, 명령 팔레트(Ctrl+K).
- **AI 기능**: 제목 / 설명 / 아이콘 자동 수집, AI로 설명 / 태그 / 분류 자동 생성(OpenAI 호환, DeepSeek / 통의 / 지푸 프리셋, 사용자 지정 KEY 지원), 오른쪽 AI 패널의 자연어 검색(키가 없으면 키워드 검색으로 내려감).
- **보관 / 가져오기**: 사이트의 완전한 정적 보관(본문 + 이미지를 data URI로 인라인, 오프라인에서 읽을 수 있음), 링크 일괄 붙여넣기 가져오기, HTML / JSON / CSV / YAML 가져오기와 내보내기, 깨진 링크 검출, 중복 검출과 병합, 스마트 폴더, 방문 통계 히트맵.
- **상용 기능**: 기기 바인딩과 오프라인 유예가 있는 활성화 코드 라이선스, 클라우드 동기화, 온라인으로 코드를 사는 유료 포털, 구성 가능한 백엔드(결제 / 메일 / 로그인 경로 정책은 플러그 방식으로 바꿀 수 있음).
- ---

## 요구 사항

`.env.example`을 보세요. 주요 항목:

| 변수 | 설명 |
| --- | --- |
| `PORT` | 백엔드 포트(기본 3001) |
| `DATABASE_URL` | Postgres 연결 문자열. 설정하지 않으면 SQLite를 씀 |
| `JWT_SECRET` | 인증 비밀. 운영에서는 반드시 바꿔야 함 |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | 라이선스 RS256 키 경로 |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | 대외 주소 |
| `NEXT_PUBLIC_API_BASE` | 포털이 백엔드에 도달하는 주소(빌드 때 주입) |

결제 / 메일 경로를 비워 두면 로컬 mock / console을 써서 먼저 흐름을 통과한 뒤 나중에 자격 정보를 넣을 수 있습니다.

## 설치

```bash
pnpm install
cp .env.example .env   # 필요에 따라 수정
```

## 기여

이슈와 풀 리퀘스트를 환영합니다. 저장소에 CONTRIBUTING.md, SECURITY.md 또는 CODE_OF_CONDUCT.md가 있으면 해당 문서를 따라 주세요.

## 라이선스

이 저장소에는 LICENSE 파일이 없어 라이선스가 지정되지 않았습니다.

## 版本检查与更新

- **当前版本**：见本仓库 `package.json` / `VERSION` / 应用关于对话框中的版本号。
- **检查最新版**：打开 [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest)，或在桌面应用中使用 **帮助 → 检查更新…**（若提供）。
- **在线更新**：桌面安装版可从关于/帮助入口下载最新 Release 安装包并打开安装；库与 CLI 请使用对应包管理器或 `git pull` 后按文档重新安装。
- **命令行检查（可选）**：

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```

## 版权说明

Copyright © 2026 gaosichun540（ken · https://x.com/gaosichun540）

