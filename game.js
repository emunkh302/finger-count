/* Finger Count - pure game logic.
 * Works in the browser (window.FingerGame) and in Node (module.exports). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FingerGame = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Right hand = ones, left hand = tens.
  // Index, middle, ring and baby fingers count 1, 2, 3, 4 (right) or
  // 10, 20, 30, 40 (left). The thumbs are 5 (right) or 50 (left).
  // Pressing a finger also presses every finger before it on that hand.
  const FINGER_ORDER = ["index", "middle", "ring", "pinky"];
  const FINGERS = ["index", "middle", "ring", "pinky", "thumb"];
  const HANDS = ["left", "right"];

  const VALUES = {
    right: { index: 1, middle: 2, ring: 3, pinky: 4, thumb: 5 },
    left:  { index: 10, middle: 20, ring: 30, pinky: 40, thumb: 50 },
  };
  const HAND_UNIT = { right: 1, left: 10 };

  const TIME_MIN = 1;
  const TIME_MAX = 60;
  const TIME_DEFAULT = 30;

  const PROBLEM_MIN = 1;
  const PROBLEM_MAX = 100;
  const PROBLEM_DEFAULT = 10;

  function key(hand, finger) {
    return hand + ":" + finger;
  }

  // Returns a new Set with the finger toggled.
  // Thumb: works alone. Other fingers: go down in order (index first).
  // Press a finger that is down, and it and all fingers after it go up.
  function toggleFinger(pressed, hand, finger) {
    const next = new Set(pressed);
    if (!HANDS.includes(hand) || !FINGERS.includes(finger)) return next;

    if (finger === "thumb") {
      const k = key(hand, "thumb");
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    }

    const i = FINGER_ORDER.indexOf(finger);
    const isDown = next.has(key(hand, finger));
    const count = isDown ? i : i + 1;
    FINGER_ORDER.forEach((f) => next.delete(key(hand, f)));
    for (let j = 0; j < count; j++) next.add(key(hand, FINGER_ORDER[j]));
    return next;
  }

  function clearFingers() {
    return new Set();
  }

  // Number shown by one hand: 0..9 (right) or 0..90 (left).
  function handValue(pressed, hand) {
    if (!HANDS.includes(hand)) return 0;
    let count = 0;
    for (const f of FINGER_ORDER) {
      if (pressed.has(key(hand, f))) count++;
    }
    const thumb = pressed.has(key(hand, "thumb")) ? 5 : 0;
    return (count + thumb) * HAND_UNIT[hand];
  }

  // Number shown by both hands: 0..99.
  function totalValue(pressed) {
    return handValue(pressed, "left") + handValue(pressed, "right");
  }

  // Time limit in whole seconds, from 1 to 60.
  function clampTime(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return TIME_DEFAULT;
    return Math.min(TIME_MAX, Math.max(TIME_MIN, n));
  }

  // Number of problems in a session, from 1 to 100.
  function clampProblemCount(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return PROBLEM_DEFAULT;
    return Math.min(PROBLEM_MAX, Math.max(PROBLEM_MIN, n));
  }

  function cleanDigits(allowed) {
    return [...allowed]
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 9)
      .sort((a, b) => a - b);
  }

  // Random two-digit target (tens and ones) from the allowed digits.
  function randomTarget(allowed, rng) {
    const random = rng || Math.random;
    const digits = cleanDigits(allowed);
    if (digits.length === 0) throw new Error("At least one digit is needed");
    const pick = () => digits[Math.floor(random() * digits.length)];
    return pick() * 10 + pick();
  }

  // Random target that is different from the previous one when possible.
  function nextTarget(allowed, previous, rng) {
    const random = rng || Math.random;
    let value = randomTarget(allowed, random);
    for (let i = 0; i < 30 && value === previous; i++) {
      value = randomTarget(allowed, random);
    }
    return value;
  }

  return {
    FINGER_ORDER,
    FINGERS,
    HANDS,
    VALUES,
    HAND_UNIT,
    TIME_MIN,
    TIME_MAX,
    TIME_DEFAULT,
    PROBLEM_MIN,
    PROBLEM_MAX,
    PROBLEM_DEFAULT,
    key,
    toggleFinger,
    clearFingers,
    handValue,
    totalValue,
    clampTime,
    clampProblemCount,
    randomTarget,
    nextTarget,
  };
});
