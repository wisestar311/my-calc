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

  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    const mapped = KEY_MAP[event.key] || event.key;
    if (/^[0-9.+*/%=-]$/.test(mapped) || mapped === "back" || mapped === "clear") {
      event.preventDefault();
      input(mapped);
    }
  });

  render(Calc.view(state));
})();
