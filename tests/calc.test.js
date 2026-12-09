"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../src/calc.js");

const KEY_MAP = {
  n: "neg",
  b: "back",
  c: "clear",
};

function runState(seq, initialState) {
  let state = initialState || Calc.createState();
  for (const ch of seq) {
    const key = KEY_MAP[ch] || ch;
    state = Calc.press(state, key);
  }
  return state;
}

function run(seq, mode = "precedence") {
  return Calc.view(runState(seq, Calc.createState({ mode }))).display;
}

const CASES = [
  ["R1", "1..5", "1.5"],
  ["R1", ".5", "0.5"],
  ["R1", "007", "7"],
  ["R1", "1234567890123456", "123456789012345"],
  ["R2", "5nn", "5"],
  ["R2", "0n", "0"],
  ["R2", "2+3=n", "-5"],
  ["R3", "2+3*4=", "14"],
  ["R3", "8/2*4=", "16"],
  ["R4", "5+*3=", "15"],
  ["R4", "-3=", "-3"],
  ["R4", "5*=", "5"],
  ["R5", "50+10%=", "55"],
  ["R5", "200*5%=", "10"],
  ["R5", "50%", "0.5"],
  ["R5", "100-20%=", "80"],
  ["R6", "2+3==", "8"],
  ["R6", "10-2===", "4"],
  ["R6", "2*3==", "18"],
  ["R7", "5/0=", "오류"],
  ["R7", "5/0=7", "7"],
  ["R7", "5/0=+", "오류"],
  ["R7", "5/0=b", "0"],
  ["R8", "123b", "12"],
  ["R8", "5nb", "0"],
  ["R8", "2+3=b", "5"],
  ["R8", "2+3c", "0"],
  ["R9", "0.1+0.2=", "0.3"],
  ["R9", "1/3=", "0.333333333333"],
  ["R10", "99999999*99999999=", "9.9999998e+15"],
  ["R11", "2+3=4", "4"],
  ["R11", "2+3=*2=", "10"],
  ["R12", "2+3*4=", "20", "immediate"],
  ["R12", "2+3*", "5", "immediate"],
  ["R12", "10-2*3=", "24", "immediate"],
  ["R12", "5/0+", "오류", "immediate"],
];

for (const [id, seq, expected, mode = "precedence"] of CASES) {
  const title =
    mode === "immediate"
      ? `${id} [순서] ${seq} → ${expected}`
      : `${id} ${seq} → ${expected}`;
  test(title, () => {
    assert.equal(run(seq, mode), expected);
  });
}

test("R12 방식 독립성 (R3·R12 외 모든 행을 immediate로 재실행)", () => {
  for (const [id, seq, expected] of CASES) {
    if (id === "R3" || id === "R12") {
      continue;
    }
    assert.equal(run(seq, "immediate"), expected, `${id} [순서] ${seq}`);
  }
});

test("R12 setMode 및 createState mode 옵션", () => {
  const initial = Calc.createState();
  assert.equal(Calc.view(initial).mode, "precedence");
  assert.equal(Calc.view(Calc.createState({ mode: "immediate" })).mode, "immediate");
  assert.equal(Calc.view(Calc.createState({ mode: "invalid" })).mode, "precedence");

  const mid = runState("2+3");
  const switched = Calc.setMode(mid, "immediate");
  assert.equal(Calc.view(switched).display, "0");
  assert.equal(Calc.view(switched).expr, "");
  assert.equal(Calc.view(switched).mode, "immediate");

  assert.equal(Calc.setMode(mid, "precedence"), mid);
  assert.equal(Calc.setMode(switched, "immediate"), switched);
  assert.equal(Calc.setMode(mid, "unknown"), mid);
  assert.equal(Calc.setMode(mid, ""), mid);
  assert.equal(Calc.setMode(mid, null), mid);
});

function deepFreeze(obj) {
  if (obj && typeof obj === "object") {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      deepFreeze(obj[key]);
    }
  }
  return obj;
}

const ALL_KEYS = [
  "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
  ".", "+", "-", "*", "/", "%", "neg", "=", "back", "clear",
  "unknown",
];

function assertJsonPure(value) {
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    return;
  }
  if (typeof value === "number") {
    assert.equal(Number.isFinite(value), true);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertJsonPure(item);
    }
    return;
  }
  assert.equal(typeof value, "object");
  for (const val of Object.values(value)) {
    assertJsonPure(val);
  }
}

test("D5 깊게 얼린 상태로 모든 key·setMode 호출 시 상태 불변", () => {
  const states = [
    Calc.createState(),
    Calc.createState({ mode: "immediate" }),
    runState("12.3"),
    runState("2+3*"),
    runState("2+3*", Calc.createState({ mode: "immediate" })),
    runState("2+3="),
    runState("5/0="),
    runState("5/0+", Calc.createState({ mode: "immediate" })),
  ];

  for (const baseState of states) {
    const frozen = deepFreeze(baseState);
    const before = JSON.stringify(frozen);

    for (const key of ALL_KEYS) {
      const next = Calc.press(frozen, key);
      assert.equal(JSON.stringify(frozen), before);
      if (key === "unknown") {
        assert.equal(next, frozen);
      }
      assertJsonPure(next);
      assert.doesNotThrow(() => JSON.stringify(next));
    }

    for (const nextMode of ["precedence", "immediate", "unknown"]) {
      const next = Calc.setMode(frozen, nextMode);
      assert.equal(JSON.stringify(frozen), before);
      if (nextMode === frozen.mode || nextMode === "unknown") {
        assert.equal(next, frozen);
      }
      assertJsonPure(next);
      assert.doesNotThrow(() => JSON.stringify(next));
    }
  }
});

test("D5 JSON 직렬화·복원 후 이어서 계산 및 mode 유지", () => {
  const mid = runState("2+3*");
  const restoredMid = JSON.parse(JSON.stringify(mid));
  const afterMid = runState("4=", restoredMid);
  assert.equal(Calc.view(afterMid).display, "14");
  assert.equal(Calc.view(afterMid).mode, "precedence");

  const evaluated = runState("2+3=");
  const restoredEval = JSON.parse(JSON.stringify(evaluated));
  const afterRepeat = runState("=", restoredEval);
  assert.equal(Calc.view(afterRepeat).display, "8");

  const immMid = runState("2+3*", Calc.createState({ mode: "immediate" }));
  const restoredImmMid = JSON.parse(JSON.stringify(immMid));
  assert.equal(Calc.view(restoredImmMid).mode, "immediate");
  const afterImmMid = runState("4=", restoredImmMid);
  assert.equal(Calc.view(afterImmMid).display, "20");
  assert.equal(Calc.view(afterImmMid).mode, "immediate");
});

test("R9/R10 formatNumber 직접 호출", () => {
  assert.equal(Calc.formatNumber(-0), "0");
  assert.equal(Calc.formatNumber(1e-10), "1e-10");
});

test("R7 넘침 → 오류", () => {
  const seq = "999999999999999*999999999999999" + "=".repeat(25);
  const state = runState(seq);
  assert.equal(state.error, true);
  assert.equal(Calc.view(state).display, "오류");
  assert.equal(Calc.view(state).error, true);
});
