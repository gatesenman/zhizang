# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

지장: 로컬 지식과 북마크 관리 데스크톱 앱

**최신 릴리스:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (미리 보기 릴리스)

## 스크린샷

![작업 공간: 분류 트리, 간결한 표, 페이지 미리보기](docs/screenshots/v1.0/01-workbench-preview.webp)

*작업 공간: 분류 트리, 간결한 표, 페이지 미리보기, 자동 정리 결과와 메모*

| | |
| --- | --- |
| ![카드 보기](docs/screenshots/v1.0/02-card-view.webp)<br>*표지와 자리 표시자가 있는 카드 보기* | ![표 보기](docs/screenshots/v1.0/03-table-view.webp)<br>*간결한 표 보기* |
| ![다크 테마](docs/screenshots/v1.0/04-dark-theme.webp)<br>*다크 테마* | ![지식 그래프](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*지식 그래프: 레이블과 분류별 색상* |
| ![확인 필요](docs/screenshots/v1.0/06-needs-attention.webp)<br>*확인 필요: 가져오기 실패 및 유효하지 않은 링크* | ![백그라운드 활동](docs/screenshots/v1.0/07-activity-panel.webp)<br>*백그라운드 활동: 정보 가져오기, 링크 검사, 동기화* |
| ![설정](docs/screenshots/v1.0/08-settings.webp)<br>*설정* | ![첫 실행 마법사](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*첫 실행 마법사* |

## 기능

- **데스크톱 작업 공간**: 앱 메뉴가 있는 사용자 지정 제목 표시줄; 크기를 조정할 수 있고 창 크기와 위치를 기억하는 세 개의 창(사이드바 / 목록 / 미리보기); 카드 보기와 간결한 표 보기; 라이트, 다크, 시스템 테마; 설정, 지식 그래프, 통계는 별도 보기.
- **키보드와 컨텍스트 메뉴**: 북마크, 분류, 태그에서 오른쪽 클릭 메뉴 사용; 화살표 키, Enter, Delete, F2, Shift+F10 키보드 조작, 명령 팔레트(Ctrl+K), 바로 가기 목록(Ctrl+/).
- **북마크 관리**: FTS5 전체 검색, 분류 트리, 색상 태그, 별표 / 나중에 읽기 / 고정, 휴지통, 드래그 앤 드롭 분류, 필터링된 전체 결과에 대한 일괄 작업. 가상화 목록으로 페이지 나누기 없이 20,000+개 북마크를 스크롤할 수 있습니다.
- **실행 취소**: 삭제, 이동, 일괄 태그 지정, 별표, 읽음 상태 변경을 알림에서 또는 Ctrl+Z로 실행 취소할 수 있습니다(최근 20단계).
- **빠른 저장**: 시스템 트레이, 클립보드의 링크를 저장하는 전역 바로 가기(기본 Ctrl+Alt+S, 변경 가능), 창에 링크 끌어 놓기; 브라우저 확장 프로그램과 MCP 서버도 제공됩니다.
- **자동 정리**: 제목 / 설명 / 아이콘 / 표지를 자동으로 가져옵니다. AI가 설명, 태그, 분류를 생성합니다(OpenAI 호환, DeepSeek / Tongyi / Zhipu 프리셋과 사용자 지정 키 지원). API 키가 없어도 기본 사이트 규칙, 사용자 규칙, 유사한 북마크로 분류와 태그를 지정합니다. 결과에는 “auto”가 표시되며 적용하거나 되돌릴 수 있습니다.
- **링크 상태**: 가져오기에 실패한 링크를 자동 재시도합니다(1분, 5분, 30분, 2시간, 12시간). “확인 필요” 보기에서 가져오기 실패, 유효하지 않음, 리디렉션된 링크를 모아 일괄 재시도, Web Archive 링크로 교체, 리디렉션 URL 사용을 처리할 수 있습니다.
- **백그라운드 상태**: 상태 표시줄에 정보 가져오기 진행률(일시 중지 / 재개), 링크 검사 진행률, 동기화 오류를 표시합니다. 활동 패널에는 최근 오류가 표시되며 항목별로 재시도할 수 있습니다.
- **지식 그래프와 시맨틱 검색**: 레이블이 있는 노드를 분류 또는 도메인별 색상으로 표시하고, 마우스를 올리면 인접 노드를 강조합니다. 클릭해 북마크를 열거나 태그 / 분류로 필터링할 수 있습니다. 임베딩은 로컬 모델, API 또는 TF-IDF 대체 방식으로 생성하며 모두 로컬에 저장합니다.
- **아카이브 / 가져오기**: 페이지 전체 정적 아카이브(오프라인에서 읽기 가능), 링크 일괄 붙여넣기, HTML / JSON / CSV / YAML 가져오기와 내보내기, 중복 감지와 병합, 스마트 폴더, 방문 통계 히트맵.
- **상용 기능**: 기기 바인딩과 오프라인 유예 기간이 있는 활성화 코드 라이선스, 클라우드 동기화, 온라인 코드 구매 포털, 구성 가능한 백엔드(결제 / 이메일 / 로그인 채널 정책을 교체할 수 있음).
- **품질**: 단위 테스트와 CI에서 xvfb를 통해 실제 Electron 창을 구동하는 Playwright 스모크 테스트.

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

## 데스크톱 앱 실행 및 테스트

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # 개발 모드

pnpm --filter @zhicang/desktop test           # 단위 테스트
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright 데스크톱 스모크 테스트
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # 헤드리스 Linux
```

## 기여

이슈와 풀 리퀘스트를 환영합니다. 저장소에 CONTRIBUTING.md, SECURITY.md 또는 CODE_OF_CONDUCT.md가 있으면 해당 문서를 따라 주세요.

## 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참고하세요.

## 업데이트 확인

- **현재 버전**: 이 저장소의 `package.json` / `VERSION` 또는 앱의 정보 대화상자에서 확인할 수 있습니다.
- **최신 릴리스**: [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest)를 열거나 데스크톱 앱에서 **도움말 → 업데이트 확인…**을 선택하세요.
- **업데이트**: 설치된 데스크톱 앱은 최신 릴리스 설치 프로그램을 다운로드하고 열 수 있습니다. 소스 체크아웃은 `git pull`한 뒤 문서에 따라 다시 설치하세요.
- **명령줄 확인(선택 사항)**:

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
