(function () {
  "use strict";

  const KEY_MAP = Object.assign(Object.create(null), {
    Enter: "=",
    Backspace: "back",
    Escape: "clear",
  });

  const MODE_STORAGE_KEY = "mycalc.mode";
  const MODE_META = {
    precedence: {
      text: "×÷우선",
      title: "우선순위 방식 (2+3×4=14) — 눌러서 입력 순서 방식으로 전환",
      ariaLabel: "계산 방식: 우선순위 (2+3×4=14). 눌러서 순서대로 방식으로 전환",
    },
    immediate: {
      text: "순서대로",
      title: "입력 순서 방식 (2+3×4=20) — 눌러서 우선순위 방식으로 전환",
      ariaLabel: "계산 방식: 순서대로 (2+3×4=20). 눌러서 우선순위 방식으로 전환",
    },
  };

  function loadSavedMode() {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === "precedence" || saved === "immediate") {
        return saved;
      }
    } catch (_) {
      // Ignore storage access errors
    }
    return undefined;
  }

  function saveMode(mode) {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch (_) {
      // Ignore storage access errors
    }
  }

  const calculator = document.querySelector(".calculator");
  const themeSelect = document.getElementById("theme-select");
  const themes = ["system", "light", "dark", "sepia"];
  let theme = "system";
  try {
    const saved = localStorage.getItem("mycalc.theme");
    if (themes.includes(saved)) theme = saved;
  } catch (_) {}
  // "system"은 운영체제 밝기 설정에 따라 실제로 보일 테마(light/dark)로 바꿔 data-theme에 붙인다.
  // 그래서 style.css에는 다크 색이 [data-theme="dark"] 한 곳에만 있다. index.html <head>의 짧은 스크립트도 같은 규칙을 쓴다.
  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function effectiveTheme() {
    if (theme !== "system") return theme;
    return darkQuery && darkQuery.matches ? "dark" : "light";
  }
  // 계산기가 지금 들어 있는 문서(원래 탭 또는 작은 창)의 <html>에도 테마를 붙여 배경까지 바꾼다.
  function applyTheme() {
    const shown = effectiveTheme();
    calculator.dataset.theme = shown;
    calculator.ownerDocument.documentElement.dataset.theme = shown;
    document.documentElement.dataset.theme = shown;
    themeSelect.value = theme;
  }
  // "시스템"을 고른 상태에서 운영체제가 라이트↔다크로 바뀌면 바로 따라간다.
  if (darkQuery) {
    const onSystemChange = function () { if (theme === "system") applyTheme(); };
    if (darkQuery.addEventListener) darkQuery.addEventListener("change", onSystemChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSystemChange);
  }
  themeSelect.addEventListener("change", function () {
    theme = themes.includes(themeSelect.value) ? themeSelect.value : "system";
    applyTheme();
    try { localStorage.setItem("mycalc.theme", theme); } catch (_) {}
  });

  let state = Calc.createState({ mode: loadSavedMode() });
  const display = document.getElementById("display");
  const expression = document.getElementById("expression");
  const modeToggle = document.getElementById("mode-toggle");

  function render(result) {
    const meta = MODE_META[result.mode] || MODE_META.precedence;
    modeToggle.textContent = meta.text;
    modeToggle.title = meta.title;
    modeToggle.setAttribute("aria-label", meta.ariaLabel);
    expression.textContent = result.expr;
    display.textContent = result.display;
    display.style.fontSize = "36px";
    while (display.scrollWidth > display.clientWidth && parseFloat(display.style.fontSize) > 12) {
      display.style.fontSize = (parseFloat(display.style.fontSize) - 1) + "px";
    }
  }

  function input(key) {
    state = Calc.press(state, key);
    render(Calc.view(state));
  }

  modeToggle.addEventListener("click", function () {
    const next = Calc.view(state).mode === "precedence" ? "immediate" : "precedence";
    state = Calc.setMode(state, next);
    const nextView = Calc.view(state);
    render(nextView);
    saveMode(nextView.mode);
  });

  document.querySelector(".keys").addEventListener("click", function (event) {
    const button = event.target.closest("button[data-key]");
    if (button) {
      input(button.dataset.key);
    }
  });

  function handleKeydown(event) {
    if (event.target.closest && event.target.closest("select, input, textarea, [contenteditable]")) return;
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const mapped = KEY_MAP[event.key] || event.key;
    if (/^[0-9.+*/%=-]$/.test(mapped) || mapped === "back" || mapped === "clear") {
      event.preventDefault();
      input(mapped);
    }
  }

  document.addEventListener("keydown", handleKeydown);

  const widgetButton = document.getElementById("widget-button");
  const placeholder = document.getElementById("widget-placeholder");
  const returnButton = document.getElementById("widget-return");
  let widgetWindow = null;
  let opening = false;

  function restoreCalculator() {
    if (!widgetWindow) return;
    widgetWindow.document.removeEventListener("keydown", handleKeydown);
    placeholder.before(calculator);
    placeholder.hidden = true;
    widgetButton.hidden = false;
    widgetWindow = null;
    render(Calc.view(state));
    widgetButton.focus();
  }

  if ("documentPictureInPicture" in window) {
    widgetButton.hidden = false;
    widgetButton.addEventListener("click", async function () {
      if (opening || widgetWindow) return;
      opening = true;
      try {
        const pip = await window.documentPictureInPicture.requestWindow({ width: 260, height: 380 });
        widgetWindow = pip;
        const style = pip.document.createElement("link");
        style.rel = "stylesheet";
        style.href = new URL("src/style.css", document.baseURI).href;
        pip.document.head.appendChild(style);
        pip.document.addEventListener("keydown", handleKeydown);
        pip.addEventListener("pagehide", restoreCalculator, { once: true });
        widgetButton.hidden = true;
        placeholder.hidden = false;
        pip.document.body.appendChild(calculator);
        applyTheme();
        render(Calc.view(state));
      } catch (_) {
        if (widgetWindow) {
          const failedWindow = widgetWindow;
          restoreCalculator();
          failedWindow.close();
        }
      } finally {
        opening = false;
      }
    });
    returnButton.addEventListener("click", function () {
      if (widgetWindow) {
        const pip = widgetWindow;
        restoreCalculator();
        pip.close();
      }
    });
  }

  applyTheme();
  render(Calc.view(state));
})();
