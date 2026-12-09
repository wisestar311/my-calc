# 인수인계

## 지금 상태

`docs/DESIGN.md`(v0.5) 7장의 1~4단계(순수 계산 엔진, 단위 테스트, 기본 웹 위젯 화면, 클릭·키보드 연결, 계산 방식 선택 D11/R12, README 계산 규칙 R1~R12 및 알려진 한계 7줄)가 작업 트리에 구현되어 있다. 5단계 데스크톱 셸(`src-tauri/`), 6단계 선택 기능(결과 복사, 테마, 계산 기록, 천 단위 쉼표, 창 위치 기억, 전역 단축키), `package.json` 및 빌드 도구는 범위 밖이라 만들지 않았다.

### 파일 구성

- `src/calc.js`: 순수 계산 엔진 (`createState(options?)`, `setMode(state, mode)`, `press(state, key)`, `view(state)`, `formatNumber(n)`). `mode`는 `"precedence"`(기본) | `"immediate"`이며, `globalThis.Calc` 및 `module.exports` 양쪽 내보내기를 지원한다.
- `tests/calc.test.js`: `node:test` + `node:assert/strict` 기반 단위 테스트 42건. 5.1 사례 표 36행(`CASES`) 반복 테스트와 별도 테스트 6건(R12 방식 독립성, R12 `setMode` 및 `createState` mode 옵션, D5 불변성 2종 확장, `formatNumber` 직접 호출, R7 넘침).
- `index.html`: 일반 `<script>` 2개(`src/calc.js` → `src/ui.js`) 로드, 외부 URL 없음, 표시창 왼쪽 위 방식 토글 버튼(`×÷우선` / `순서대로`, `title`·`aria-label` 포함), 4×5 버튼 격자 및 접근성 속성(`aria-label`, `aria-live="polite"`).
- `src/style.css`: 기본 260×380px(최소 220×320px), CSS 변수 기반 스타일, `.screen-top` 상단 바(`.mode-toggle` + `.expression`)와 4×5 격자(`.keys button` 최소 44px, `.keys button.operator` 강조색).
- `src/ui.js`: IIFE 구조. 시작 시 `localStorage` `mycalc.mode`를 읽어 `Calc.createState({ mode })`로 초기화(없거나 잘못됐거나 `localStorage` 접근 실패 시 기본값 `"precedence"`), 토글 클릭 시 `state = Calc.setMode(state, next); render(Calc.view(state));` 실행 후 `mycalc.mode` 저장. 나머지 입력 흐름(`state = Calc.press(state, key); render(Calc.view(state));`), 클릭·키보드 매핑, 긴 숫자 글자 축소 유지.
- `README.md`: 실행·테스트 방법, 계산 규칙(R1~R12) 요약, 알려진 한계(5.2절 7줄).
- `docs/USER_GUIDE.md`: 기본 사용 설명서(계산 방식 전환 및 저장 안내 반영).

## 이번 변경 (2026-12-09, 4단계 계산 방식 선택)

- `src/calc.js`:
  - 상태에 `mode`(`"precedence"` | `"immediate"`) 추가, `createState(options?)`·`setMode(state, mode)` 구현, `view(state)` 반환값에 `mode` 추가(오류 상태 포함).
  - R12 구현: `"immediate"` 방식에서 `computeTokens` 왼쪽→오른쪽 계산, 연산자 입력 시 중간값 즉시 계산 및 0으로 나누기/비유한 결과 즉시 `오류` 처리, `setMode` 시 AC 초기화(같은 mode 또는 알 수 없는 mode면 입력 상태 그대로 반환), 모든 상태 전이에서 `mode` 유지 및 불변성(D5) 준수.
- `tests/calc.test.js`:
  - `run(seq, mode = "precedence")`로 확장.
  - `CASES`를 `docs/DESIGN.md` 5.1 표 36행(R12 4행 추가, 네 번째 값 `"immediate"`, 테스트 이름에 `[순서]` 표시)과 순서·개수까지 일치시킴.
  - 별도 테스트 추가/확장: R12 방식 독립성(R3·R12 외 30행을 `"immediate"`로 재실행), R12 `setMode` 및 `createState` mode 옵션, D5 불변성 확장(깊게 얼린 상태로 `setMode` 호출, JSON 직렬화·복원 후 `mode` 유지).
- `index.html`, `src/style.css`:
  - 표시창 왼쪽 위에 `#mode-toggle` 버튼(`×÷우선` / `순서대로`, `title`, `aria-label`) 배치, `<title>`을 `my-calc`로 정리.
  - `.keys button`과 `.mode-toggle` 스타일을 분리해 260×380px 안에서 잘림·스크롤 없이 배치하고 `.keys button.operator` 명시도 유지.
- `src/ui.js`:
  - `localStorage` `mycalc.mode` 읽기/저장(`try/catch`로 예외 안전 처리), 시작 시 `Calc.createState({ mode })` 호출, 토글 클릭 시 `Calc.setMode` 호출 및 버튼 텍스트·`title`·`aria-label` 갱신.
- `README.md`, `docs/USER_GUIDE.md`, `docs/HANDOVER.md`:
  - `README.md`에 R3·R5 문구 정비, R12 및 대표 예시 추가, 알려진 한계 5.2절 7줄 반영.
  - 사용 설명서와 인수인계장을 4단계 완료 상태에 맞게 갱신.

## 확인한 것

- `node --test`: 2026-12-09 재실행(Node v22.23.5)에서 개별 테스트 이름까지 출력되며 **42건 중 42건 통과**(fail 0, cancelled 0, skipped 0). 사례 표 36건과 별도 테스트 6건이며 모든 이름이 규칙/결정 ID(R1~R12, D5)로 시작한다. 이 재실행에서는 수정할 실패가 없어 코드를 바꾸지 않았다. (이전 환경에서는 파일 단위 1건으로만 보고되어 `node tests/calc.test.js`로 개별 결과를 확인했었다.)
- `node --check src/calc.js`, `node --check src/ui.js`, `node --check tests/calc.test.js`: 모두 문법 오류 없음.
- `grep -nE "document|window|eval|new Function|__TAURI__" src/calc.js`: **0줄**.
- `grep -n "__TAURI__" src/ui.js`: **0줄**.
- `grep -nE "https?://|type=\"module\"" index.html src/style.css src/ui.js src/calc.js`: **0줄**.
- `tests/calc.test.js`의 `CASES`(36행)와 `docs/DESIGN.md` 5.1 사례 표(36행) 대조: 행 수·순서·기대값·방식 모두 일치(다른 행 0건).
- `README.md` 계산 규칙(R1~R12)·예시 및 알려진 한계(7줄)와 `docs/DESIGN.md` 5장·5.2절 대조: 모두 일치.

## 확인하지 못한 것

- **브라우저 `file://` 실화면 수동 검증**: CLI 환경에 GUI 브라우저가 없어 `index.html`을 `file://`로 직접 열어 다음 항목을 실제로 눈으로 확인하지 못했다.
  - 토글 전환 후 새로고침 시 `localStorage` `mycalc.mode` 유지 여부(일부 브라우저는 `file://`에서 `localStorage`를 제한할 수 있음).
  - 두 방식 각각으로 12개 수식을 마우스·키보드로 눌러 본 실제 화면 출력.
  - 260×380px에서 `.mode-toggle`, `.expression`, `.display`, 4×5 격자 및 15자리 숫자 표시의 잘림·스크롤 0건 여부.
  - 개발자도구 콘솔 오류 0건, 네트워크 탭 외부 요청 0건 여부.

## 남은 일

1. 실제 브라우저에서 `index.html`을 `file://`로 열어 위 "확인하지 못한 것" 항목(토글 전환·새로고침 유지, 12개 수식 마우스/키보드 입력, 260×380 레이아웃, 콘솔/네트워크 탭)을 수동 확인한다.
2. 데스크톱 래퍼 종류(Tauri 2 기본안 vs Electron) 및 미정 항목을 확정한 뒤 5단계(`src-tauri/` 데스크톱 셸 및 `.gitignore` 보강)를 진행한다.
3. 필요 시 6단계(선택 기능) 및 7단계(OS별 빌드·설치·미서명 경고 우회 안내)를 진행한다.
