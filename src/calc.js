(function () {
  "use strict";

  const OPS = new Set(["+", "-", "*", "/"]);
  const DIGITS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  const MODES = new Set(["precedence", "immediate"]);
  const MAX_DIGITS = 15;
  const OP_SYMBOL = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  function normalizeMode(mode) {
    return MODES.has(mode) ? mode : "precedence";
  }

  function createState(options) {
    const mode =
      options && typeof options === "object"
        ? normalizeMode(options.mode)
        : "precedence";
    return {
      mode,
      tokens: [],
      current: "0",
      lastOp: null,
      justEvaluated: false,
      error: false,
    };
  }

  function createErrorState(mode) {
    return {
      mode: normalizeMode(mode),
      tokens: [],
      current: "0",
      lastOp: null,
      justEvaluated: false,
      error: true,
    };
  }

  function setMode(state, mode) {
    if (!MODES.has(mode)) {
      return state;
    }
    const currentMode = normalizeMode(state && state.mode);
    if (currentMode === mode) {
      return state;
    }
    return createState({ mode });
  }

  function cloneLastOp(lastOp) {
    return lastOp ? { op: lastOp.op, operand: lastOp.operand } : null;
  }

  function countDigits(str) {
    let count = 0;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      if (ch >= "0" && ch <= "9") {
        count += 1;
      }
    }
    return count;
  }

  function formatNumber(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) {
      return "오류";
    }
    if (n === 0) {
      return "0";
    }

    const rounded = Number(n.toPrecision(12));
    if (!Number.isFinite(rounded)) {
      return "오류";
    }
    if (rounded === 0) {
      return "0";
    }

    const abs = Math.abs(rounded);
    const expStr = rounded.toExponential(11);

    if (abs >= 1e15 || abs < 1e-9) {
      return expStr
        .replace(/(\.\d*?[1-9])0+(?=e)/, "$1")
        .replace(/\.0+(?=e)/, "");
    }

    const negative = expStr[0] === "-";
    const unsigned = negative ? expStr.slice(1) : expStr;
    const parts = unsigned.split("e");
    const digits = parts[0].replace(".", "");
    const exp = parseInt(parts[1], 10);
    const sign = negative ? "-" : "";

    if (exp >= 0) {
      const intLen = exp + 1;
      if (intLen >= digits.length) {
        return sign + digits + "0".repeat(intLen - digits.length);
      }
      const intPart = digits.slice(0, intLen);
      const fracPart = digits.slice(intLen).replace(/0+$/, "");
      return fracPart ? sign + intPart + "." + fracPart : sign + intPart;
    }

    const fracPart = ("0".repeat(-exp - 1) + digits).replace(/0+$/, "");
    return sign + "0." + fracPart;
  }

  function computeTokens(tokens, mode) {
    if (!tokens || tokens.length === 0) {
      return 0;
    }

    if (normalizeMode(mode) === "immediate") {
      let acc = tokens[0];
      for (let i = 1; i < tokens.length; i += 2) {
        const op = tokens[i];
        const rhs = tokens[i + 1];
        if (op === "/" && rhs === 0) {
          return null;
        }
        if (op === "+") {
          acc = acc + rhs;
        } else if (op === "-") {
          acc = acc - rhs;
        } else if (op === "*") {
          acc = acc * rhs;
        } else if (op === "/") {
          acc = acc / rhs;
        }
        if (!Number.isFinite(acc)) {
          return null;
        }
      }
      return acc === 0 ? 0 : acc;
    }

    let reduced = [tokens[0]];
    for (let i = 1; i < tokens.length; i += 2) {
      const op = tokens[i];
      const rhs = tokens[i + 1];
      if (op === "*" || op === "/") {
        const lhs = reduced[reduced.length - 1];
        if (op === "/" && rhs === 0) {
          return null;
        }
        const res = op === "*" ? lhs * rhs : lhs / rhs;
        if (!Number.isFinite(res)) {
          return null;
        }
        reduced = reduced.slice(0, -1).concat(res);
      } else {
        reduced = reduced.concat(op, rhs);
      }
    }

    let acc = reduced[0];
    for (let i = 1; i < reduced.length; i += 2) {
      const op = reduced[i];
      const rhs = reduced[i + 1];
      acc = op === "+" ? acc + rhs : acc - rhs;
      if (!Number.isFinite(acc)) {
        return null;
      }
    }

    return acc === 0 ? 0 : acc;
  }

  function handleDigit(state, digit) {
    const mode = normalizeMode(state.mode);
    if (state.error || state.justEvaluated) {
      return {
        mode,
        tokens: [],
        current: digit,
        lastOp: null,
        justEvaluated: false,
        error: false,
      };
    }

    let nextCurrent;
    if (state.current === "" || state.current.includes("e") || state.current.includes("E")) {
      nextCurrent = digit;
    } else if (state.current === "0") {
      nextCurrent = digit;
    } else if (state.current === "-0") {
      nextCurrent = digit === "0" ? "0" : "-" + digit;
    } else {
      if (countDigits(state.current) >= MAX_DIGITS) {
        return state;
      }
      nextCurrent = state.current + digit;
    }

    return {
      mode,
      tokens: state.tokens.slice(),
      current: nextCurrent,
      lastOp: cloneLastOp(state.lastOp),
      justEvaluated: false,
      error: false,
    };
  }

  function handleDot(state) {
    const mode = normalizeMode(state.mode);
    if (state.error || state.justEvaluated) {
      return {
        mode,
        tokens: [],
        current: "0.",
        lastOp: null,
        justEvaluated: false,
        error: false,
      };
    }

    if (state.current === "" || state.current.includes("e") || state.current.includes("E")) {
      return {
        mode,
        tokens: state.tokens.slice(),
        current: "0.",
        lastOp: cloneLastOp(state.lastOp),
        justEvaluated: false,
        error: false,
      };
    }

    if (state.current.includes(".") || countDigits(state.current) >= MAX_DIGITS) {
      return state;
    }

    return {
      mode,
      tokens: state.tokens.slice(),
      current: state.current + ".",
      lastOp: cloneLastOp(state.lastOp),
      justEvaluated: false,
      error: false,
    };
  }

  function handleNeg(state) {
    const mode = normalizeMode(state.mode);
    if (state.error || state.current === "") {
      return state;
    }

    if (state.justEvaluated) {
      const num = Number(state.current);
      if (num === 0) {
        return state;
      }
      return {
        mode,
        tokens: [],
        current: String(-num),
        lastOp: cloneLastOp(state.lastOp),
        justEvaluated: true,
        error: false,
      };
    }

    if (Number(state.current) === 0) {
      return state;
    }

    const nextCurrent = state.current.startsWith("-")
      ? state.current.slice(1)
      : "-" + state.current;

    return {
      mode,
      tokens: state.tokens.slice(),
      current: nextCurrent,
      lastOp: cloneLastOp(state.lastOp),
      justEvaluated: false,
      error: false,
    };
  }

  function handleBack(state) {
    const mode = normalizeMode(state.mode);
    if (state.error) {
      return createState({ mode });
    }
    if (state.justEvaluated || state.current === "") {
      return state;
    }
    if (state.current.includes("e") || state.current.includes("E")) {
      return {
        mode,
        tokens: state.tokens.slice(),
        current: "0",
        lastOp: cloneLastOp(state.lastOp),
        justEvaluated: false,
        error: false,
      };
    }

    const sliced = state.current.slice(0, -1);
    const nextCurrent =
      sliced === "" || sliced === "-" || sliced === "-0" ? "0" : sliced;

    return {
      mode,
      tokens: state.tokens.slice(),
      current: nextCurrent,
      lastOp: cloneLastOp(state.lastOp),
      justEvaluated: false,
      error: false,
    };
  }

  function handleOperator(state, op) {
    const mode = normalizeMode(state.mode);
    if (state.error) {
      return state;
    }

    if (state.justEvaluated) {
      const val = Number(state.current);
      return {
        mode,
        tokens: [val === 0 ? 0 : val, op],
        current: "",
        lastOp: null,
        justEvaluated: false,
        error: false,
      };
    }

    if (state.current === "") {
      if (state.tokens.length === 0) {
        return {
          mode,
          tokens: [0, op],
          current: "",
          lastOp: null,
          justEvaluated: false,
          error: false,
        };
      }
      return {
        mode,
        tokens: state.tokens.slice(0, -1).concat(op),
        current: "",
        lastOp: null,
        justEvaluated: false,
        error: false,
      };
    }

    const val = Number(state.current);
    const num = val === 0 ? 0 : val;

    if (mode === "immediate" && state.tokens.length >= 2) {
      const intermediate = computeTokens(state.tokens.concat(num), mode);
      if (intermediate === null) {
        return createErrorState(mode);
      }
      return {
        mode,
        tokens: [intermediate, op],
        current: "",
        lastOp: null,
        justEvaluated: false,
        error: false,
      };
    }

    return {
      mode,
      tokens: state.tokens.concat(num, op),
      current: "",
      lastOp: null,
      justEvaluated: false,
      error: false,
    };
  }

  function handlePercent(state) {
    const mode = normalizeMode(state.mode);
    if (state.error || state.current === "") {
      return state;
    }

    const b = Number(state.current);
    let result;

    if (state.tokens.length === 0) {
      result = b / 100;
    } else {
      const op = state.tokens[state.tokens.length - 1];
      if (op === "+" || op === "-") {
        const prefixValue = computeTokens(state.tokens.slice(0, -1), mode);
        if (prefixValue === null) {
          return createErrorState(mode);
        }
        result = (prefixValue * b) / 100;
      } else {
        result = b / 100;
      }
    }

    if (!Number.isFinite(result)) {
      return createErrorState(mode);
    }

    const normalized = result === 0 ? 0 : result;
    return {
      mode,
      tokens: state.tokens.slice(),
      current: formatNumber(normalized),
      lastOp: null,
      justEvaluated: false,
      error: false,
    };
  }

  function handleEquals(state) {
    const mode = normalizeMode(state.mode);
    if (state.error) {
      return state;
    }

    if (state.justEvaluated) {
      if (!state.lastOp) {
        return state;
      }
      const left = Number(state.current);
      const val = computeTokens([left, state.lastOp.op, state.lastOp.operand], mode);
      if (val === null) {
        return createErrorState(mode);
      }
      return {
        mode,
        tokens: [],
        current: String(val),
        lastOp: cloneLastOp(state.lastOp),
        justEvaluated: true,
        error: false,
      };
    }

    if (state.current === "") {
      const trimmed = state.tokens.slice(0, -1);
      if (trimmed.length === 0) {
        return createState({ mode });
      }
      const val = computeTokens(trimmed, mode);
      if (val === null) {
        return createErrorState(mode);
      }
      return {
        mode,
        tokens: [],
        current: String(val),
        lastOp: null,
        justEvaluated: true,
        error: false,
      };
    }

    const right = Number(state.current);
    const exprTokens = state.tokens.concat(right === 0 ? 0 : right);
    const val = computeTokens(exprTokens, mode);
    if (val === null) {
      return createErrorState(mode);
    }

    const lastOp =
      exprTokens.length >= 3
        ? {
            op: exprTokens[exprTokens.length - 2],
            operand: exprTokens[exprTokens.length - 1],
          }
        : null;

    return {
      mode,
      tokens: [],
      current: String(val),
      lastOp,
      justEvaluated: true,
      error: false,
    };
  }

  function press(state, key) {
    if (key === "clear") {
      return createState({ mode: state && state.mode });
    }
    if (DIGITS.has(key)) {
      return handleDigit(state, key);
    }
    if (key === ".") {
      return handleDot(state);
    }
    if (key === "neg") {
      return handleNeg(state);
    }
    if (key === "back") {
      return handleBack(state);
    }
    if (OPS.has(key)) {
      return handleOperator(state, key);
    }
    if (key === "%") {
      return handlePercent(state);
    }
    if (key === "=") {
      return handleEquals(state);
    }
    return state;
  }

  function view(state) {
    const mode = normalizeMode(state && state.mode);
    if (state.error) {
      return { expr: "", display: "오류", error: true, mode };
    }

    const expr = state.tokens
      .map((tok) => (typeof tok === "number" ? formatNumber(tok) : OP_SYMBOL[tok] || tok))
      .join(" ");

    let display;
    if (state.justEvaluated) {
      display = formatNumber(Number(state.current));
    } else if (state.current !== "") {
      display = state.current;
    } else if (state.tokens.length >= 2) {
      const lastNum = state.tokens[state.tokens.length - 2];
      display = typeof lastNum === "number" ? formatNumber(lastNum) : "0";
    } else {
      display = "0";
    }

    return { expr, display, error: false, mode };
  }

  const Calc = {
    createState,
    setMode,
    press,
    view,
    formatNumber,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = Calc;
  }
  if (typeof globalThis !== "undefined") {
    globalThis.Calc = Calc;
  }
})();
