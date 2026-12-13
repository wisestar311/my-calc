# 인수인계

## 지금 상태 (2026-12-09)

- 계산기는 `index.html`과 `src/`의 브라우저용 코드로 구성되어 있다. 계산 엔진은 `src/calc.js`, 화면과 테마 및 작은 창 처리는 `src/ui.js`, 모양과 테마 색은 `src/style.css`에 있다.
- 시스템·라이트·다크·세피아 테마 선택이 있다. 선택값은 가능한 경우 localStorage `mycalc.theme`에 저장된다. 테마는 계산기(`.calculator`)와 계산기가 들어 있는 문서의 `<html>`(원래 탭 또는 작은 창)에 붙어 페이지 배경까지 바뀐다.
- **`data-theme` 속성의 뜻**: 사용자가 고른 값이 아니라 "실제로 보일 테마"(`light`/`dark`/`sepia`)다. `system`은 JS가 `prefers-color-scheme`를 보고 `light`/`dark`로 바꿔 붙인다. 사용자가 고른 값은 `mycalc.theme`과 `ui.js`의 `theme` 변수, 선택 상자에만 있다.
- 테마 적용 규칙은 두 곳에 있다: `index.html` `<head>`의 인라인 스크립트(첫 그리기 전 적용)와 `src/ui.js`의 `effectiveTheme()`/`applyTheme()`. 규칙을 바꾸면 둘 다 고친다.
- 지원 환경(Chrome/Edge)에서는 `⧉` 버튼으로 Document Picture-in-Picture 작은 창을 연다. Windows·macOS 독립 실행 앱(설계도 5단계)과 OS 위젯 등록은 구현되지 않았다.
- 시계나 메모 위젯의 소스와 실행 코드는 이 저장소에 없다.

## 이번 변경

이전 작업에서 남긴 제안 2개를 반영했다.

1. **첫 화면 번쩍임 방지**: `index.html` `<head>`(스타일시트 링크 앞)에 짧은 인라인 스크립트를 넣었다. 저장된 테마를 읽어(잘못된 값·저장소 오류는 `system`으로 처리) 실제 테마를 `<html data-theme>`에 붙인다. 그래서 다크를 저장해 두었을 때 밝은 화면이 잠깐 보이지 않는다.
2. **다크 색을 한 곳에만 정의**: `src/style.css`에서 `@media (prefers-color-scheme: dark) { [data-theme="system"] … }` 블록(다크 색 중복)을 지웠다. 대신 `src/ui.js`에 `effectiveTheme()`를 추가해 `system`을 `light`/`dark`로 바꿔 붙이고, `matchMedia` `change` 이벤트로 운영체제 설정이 바뀌면 바로 따라간다(구형 `addListener`도 대비). 이제 다크 색은 `[data-theme="dark"]` 한 줄만 고치면 된다.
- `docs/USER_GUIDE.md` 테마 절에 위 두 동작을 한 문단으로 적었다.
- `calc.js`·`tests/`는 바꾸지 않았다.
- 설계도에서 벗어난 점: D3은 "일반 `<script>` 2개"라고 적었지만 `<head>`에 인라인 스크립트 1개가 늘었다(외부 파일이 아니므로 file:// 실행에는 문제 없음). 또 설계도 6장은 `mycalc.theme` 값을 `system|light|dark`로 적었지만 이전 작업에서 추가된 `sepia`를 그대로 유지했다.

## 남은 일

1. Chrome/Edge에서 `index.html`을 file://로 열어 확인한다: 다크 저장 후 새로고침 시 밝은 화면 번쩍임이 없는지, 네 테마 전환 시 계산기와 페이지 배경이 함께 바뀌는지, 시스템 선택 상태에서 OS 라이트/다크를 바꾸면 바로 따라가는지, 작은 창에서도 같은지.
2. 5단계(Tauri) 때 확인: Tauri의 CSP 설정이 인라인 스크립트를 막지 않는지. 막으면 해시를 CSP에 넣거나 스크립트를 별도 파일(`src/theme-boot.js`)로 빼야 한다.
3. 설계도 D3(스크립트 개수)과 6장 `mycalc.theme` 값 목록(`sepia`)을 지금 상태에 맞게 고칠지 결정한다.
4. 시계·메모 위젯과의 동시 실행 문제를 조사하려면 해당 위젯의 소스와 실행 환경이 필요하다.
5. 설계도의 Windows·macOS 데스크톱 셸(5단계)은 아직 없으며, OS 위젯 등록 요청도 미구현이다.

## 확인한 것과 확인하지 못한 것

- `node --test` 42건 통과(계산 엔진 테스트이며 화면·테마 검증은 아님).
- **확인하지 못한 것**: 이 작업 환경에 브라우저가 없어 실제 화면에서 번쩍임 제거, 테마 표시, OS 설정 변경 추종, 작은 창 동작을 확인하지 못했다. `node --check src/ui.js` 문법 검사는 실행 승인이 나지 않아 돌리지 못했다(`node --test`는 `ui.js`와 `index.html`을 읽지 않는다).
