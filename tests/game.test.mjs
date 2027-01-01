import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const G = require("../game.js");

const press = (pressed, ...keys) =>
  keys.reduce((set, k) => {
    const [hand, finger] = k.split(":");
    return G.toggleFinger(set, hand, finger);
  }, pressed);

const downOn = (pressed, hand) =>
  G.FINGER_ORDER.filter((f) => pressed.has(G.key(hand, f)));

test("finger labels: right is 1..5, left is 10..50", () => {
  assert.deepEqual(G.VALUES.right, { index: 1, middle: 2, ring: 3, pinky: 4, thumb: 5 });
  assert.deepEqual(G.VALUES.left, { index: 10, middle: 20, ring: 30, pinky: 40, thumb: 50 });
});

test("empty hands show 0", () => {
  assert.equal(G.totalValue(new Set()), 0);
});

test("right middle finger presses index too and shows 2", () => {
  const p = press(new Set(), "right:middle");
  assert.deepEqual(downOn(p, "right"), ["index", "middle"]);
  assert.equal(G.totalValue(p), 2);
});

test("right baby finger presses all four fingers and shows 4", () => {
  const p = press(new Set(), "right:pinky");
  assert.deepEqual(downOn(p, "right"), ["index", "middle", "ring", "pinky"]);
  assert.equal(G.totalValue(p), 4);
});

test("left middle finger shows 20, left baby finger shows 40", () => {
  assert.equal(G.totalValue(press(new Set(), "left:middle")), 20);
  assert.equal(G.totalValue(press(new Set(), "left:ring")), 30);
  assert.equal(G.totalValue(press(new Set(), "left:pinky")), 40);
});

test("left baby finger presses the fingers before it", () => {
  const p = press(new Set(), "left:pinky");
  assert.deepEqual(downOn(p, "left"), ["index", "middle", "ring", "pinky"]);
});

test("pressing a finger that is down lifts it and the fingers after it", () => {
  // index..baby down (4), press ring -> only index + middle stay down (2)
  let p = press(new Set(), "right:pinky");
  p = press(p, "right:ring");
  assert.deepEqual(downOn(p, "right"), ["index", "middle"]);
  assert.equal(G.totalValue(p), 2);

  // press index while it is down -> index lifts too, so no fingers stay down
  p = press(p, "right:index");
  assert.deepEqual(downOn(p, "right"), []);
  assert.equal(G.totalValue(p), 0);
});

test("thumb works alone and adds 5 on the right, 50 on the left", () => {
  const right = press(new Set(), "right:thumb");
  assert.equal(G.totalValue(right), 5);
  assert.equal(G.totalValue(press(right, "right:pinky")), 9);

  const left = press(new Set(), "left:thumb");
  assert.equal(G.totalValue(left), 50);
  assert.equal(G.totalValue(press(left, "left:middle")), 70);
});

test("hands are independent", () => {
  let p = press(new Set(), "left:thumb");
  assert.equal(downOn(p, "right").length, 0);
  p = press(p, "right:pinky");
  assert.equal(downOn(p, "left").length, 0);
  assert.equal(G.totalValue(p), 54);
});

test("examples from the rules: 44, 55, 99", () => {
  // 44 = four fingers on each hand
  let p = press(new Set(), "left:pinky", "right:pinky");
  assert.equal(G.totalValue(p), 44);

  // 55 = both thumbs
  p = press(new Set(), "left:thumb", "right:thumb");
  assert.equal(G.totalValue(p), 55);

  // 99 = all ten fingers
  p = press(new Set(), "left:pinky", "left:thumb", "right:pinky", "right:thumb");
  assert.equal(downOn(p, "left").length + downOn(p, "right").length, 8);
  assert.equal(p.size, 10);
  assert.equal(G.totalValue(p), 99);
});

test("every number from 0 to 99 can be shown", () => {
  for (let n = 0; n <= 99; n++) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    let p = new Set();
    if (tens >= 5) p = press(p, "left:thumb");
    const leftFingers = tens % 5;
    if (leftFingers > 0) p = press(p, "left:" + G.FINGER_ORDER[leftFingers - 1]);
    if (ones >= 5) p = press(p, "right:thumb");
    const rightFingers = ones % 5;
    if (rightFingers > 0) p = press(p, "right:" + G.FINGER_ORDER[rightFingers - 1]);
    assert.equal(G.totalValue(p), n, `number ${n}`);
  }
});

test("non-thumb fingers are always a prefix: index, middle, ring, baby", () => {
  const seq = [
    ["right", "ring"], ["right", "pinky"], ["right", "middle"], ["right", "middle"],
    ["right", "thumb"], ["right", "pinky"], ["right", "index"],
    ["left", "pinky"], ["left", "thumb"], ["left", "ring"], ["left", "index"],
  ];
  let p = new Set();
  for (const [hand, finger] of seq) {
    p = G.toggleFinger(p, hand, finger);
    for (const h of ["left", "right"]) {
      const down = downOn(p, h);
      const prefix = G.FINGER_ORDER.slice(0, down.length);
      assert.deepEqual(down, prefix, `${h} after ${hand}:${finger}`);
    }
  }
});

test("clearFingers gives an empty set", () => {
  const p = G.clearFingers();
  assert.equal(p.size, 0);
  assert.equal(G.totalValue(p), 0);
});

test("unknown hand or finger does nothing", () => {
  const p = press(new Set(), "left:index");
  assert.deepEqual([...G.toggleFinger(p, "middle", "index")], [...p]);
  assert.deepEqual([...G.toggleFinger(p, "left", "toe")], [...p]);
});

test("clampTime keeps the time limit from 1 to 60 seconds", () => {
  assert.equal(G.clampTime(1), 1);
  assert.equal(G.clampTime(60), 60);
  assert.equal(G.clampTime(30), 30);
  assert.equal(G.clampTime(0), 1);
  assert.equal(G.clampTime(-10), 1);
  assert.equal(G.clampTime(61), 60);
  assert.equal(G.clampTime(999), 60);
  assert.equal(G.clampTime("15"), 15);
  assert.equal(G.clampTime(15.4), 15);
  assert.equal(G.clampTime("abc"), G.TIME_DEFAULT);
  assert.equal(G.TIME_MIN, 1);
  assert.equal(G.TIME_MAX, 60);
});

test("clampProblemCount keeps the problem count from 1 to 100", () => {
  assert.equal(G.clampProblemCount(1), 1);
  assert.equal(G.clampProblemCount(10), 10);
  assert.equal(G.clampProblemCount(100), 100);
  assert.equal(G.clampProblemCount(0), 1);
  assert.equal(G.clampProblemCount(-5), 1);
  assert.equal(G.clampProblemCount(101), 100);
  assert.equal(G.clampProblemCount(5000), 100);
  assert.equal(G.clampProblemCount("25"), 25);
  assert.equal(G.clampProblemCount(7.6), 8);
  assert.equal(G.clampProblemCount("abc"), G.PROBLEM_DEFAULT);
  assert.equal(G.PROBLEM_MIN, 1);
  assert.equal(G.PROBLEM_MAX, 100);
});

test("randomTarget uses only allowed digits", () => {
  assert.equal(G.randomTarget(new Set([3])), 33);

  // scripted random: 0 -> first digit, 0.99 -> last digit
  const rng = () => 0.99;
  assert.equal(G.randomTarget(new Set([1, 4]), rng), 44);
  assert.equal(G.randomTarget(new Set([1, 4]), () => 0), 11);

  for (let i = 0; i < 200; i++) {
    const value = G.randomTarget(new Set([0, 5, 9]));
    assert.ok([0, 5, 9].includes(Math.floor(value / 10)));
    assert.ok([0, 5, 9].includes(value % 10));
  }
});

test("randomTarget needs at least one digit", () => {
  assert.throws(() => G.randomTarget(new Set()), /digit/);
});

test("nextTarget avoids the previous number when it can", () => {
  // Allowed digits {1, 2}: 4 numbers. rng returns 0 first (11), then 0.6 (22).
  const seq = [0, 0, 0.6, 0.6];
  let i = 0;
  const rng = () => seq[Math.min(i++, seq.length - 1)];
  assert.equal(G.nextTarget(new Set([1, 2]), 11, rng), 22);

  // With one digit only one number is possible, so it repeats.
  assert.equal(G.nextTarget(new Set([7]), 77), 77);
});

test("full round: a generated target can be built with the fingers", () => {
  const allowed = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let i = 0; i < 100; i++) {
    const target = G.nextTarget(allowed);
    const tens = Math.floor(target / 10);
    const ones = target % 10;
    let p = new Set();
    if (tens >= 5) p = press(p, "left:thumb");
    if (tens % 5 > 0) p = press(p, "left:" + G.FINGER_ORDER[(tens % 5) - 1]);
    if (ones >= 5) p = press(p, "right:thumb");
    if (ones % 5 > 0) p = press(p, "right:" + G.FINGER_ORDER[(ones % 5) - 1]);
    assert.equal(G.totalValue(p), target);
  }
});
