(() => {
  "use strict";

  const Game = window.FingerGame;

  const HAND_TITLE = { left: "Left hand", right: "Right hand" };
  const FINGER_LABEL = {
    pinky: "baby finger",
    ring: "ring finger",
    middle: "middle finger",
    index: "index finger",
    thumb: "thumb",
  };

  // Canonical hand = LEFT hand, palm to the viewer, thumb on the right side.
  // The right hand uses the same SVG, mirrored with CSS.
  const FINGER_BASE_Y = 210;
  const HAND_FINGERS = [
    { name: "pinky",  cx: 84,  top: 110, hwBase: 16,   hwTip: 13.5, rot: -8 },
    { name: "ring",   cx: 122, top: 76,  hwBase: 18,   hwTip: 15.5, rot: -3 },
    { name: "middle", cx: 161, top: 62,  hwBase: 19,   hwTip: 16.5, rot: 0 },
    { name: "index",  cx: 200, top: 80,  hwBase: 18.5, hwTip: 15.5, rot: 3 },
  ];

  const PALM_PATH =
    "M 66 236 C 64 200 84 174 118 170 L 178 170 C 212 172 232 196 231 232 " +
    "C 230 264 230 296 214 324 C 206 338 200 350 198 366 L 198 388 " +
    "Q 198 400 186 400 L 118 400 Q 106 400 106 388 L 106 366 " +
    "C 104 350 98 338 90 324 C 74 296 68 266 66 236 Z";

  // Open palm outline: same as PALM_PATH but without the straight top edge,
  // so fingers can blend into the palm without a seam across the roots.
  const PALM_EDGE =
    "M 118 170 C 84 174 64 200 66 236 C 68 266 74 296 90 324 C 98 338 104 350 106 366 " +
    "L 106 388 Q 106 400 118 400 L 186 400 Q 198 400 198 388 L 198 366 " +
    "C 200 350 206 338 214 324 C 230 296 230 264 231 232 C 232 196 212 172 178 170";

  const THUMB = { cx: 206, top: 184, baseY: 308, hwBase: 24, hwTip: 18, rot: 40 };
  const THUMB_ORIGIN = "206 302";

  const state = {
    pressed: new Set(),
    allowed: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    target: null,
    correct: 0,
    total: 0,
    locked: false,
    nextTimer: null,
    timeLimit: Game.TIME_DEFAULT,
    problemLimit: Game.PROBLEM_DEFAULT,
    deadline: 0,
    tickId: null,
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    leftHand: $("leftHand"),
    rightHand: $("rightHand"),
    targetNum: $("targetNum"),
    sumBox: $("sumBox"),
    shownNum: $("shownNum"),
    message: $("message"),
    score: $("score"),
    digitButtons: $("digitButtons"),
    newBtn: $("newBtn"),
    clearBtn: $("clearBtn"),
    submitBtn: $("submitBtn"),
    timer: $("timer"),
    timerValue: $("timerValue"),
    timerFill: $("timerFill"),
    timeRange: $("timeRange"),
    timeChip: $("timeChip"),
    problemRange: $("problemRange"),
    problemChip: $("problemChip"),
    bgBubbles: $("bgBubbles"),
  };

  /* ---------------- Background bubbles ---------------- */

  const BUBBLES = [
    "2³", "7×8", "12²", "√81", "5!", "9+6", "3⁴", "48÷6", "x²", "10²",
    "6×7", "π", "2⁵", "8³", "15−7", "4²", "9×9", "5²", "2+3", "6²",
  ];

  const BUBBLE_COLORS = [
    ["#ffa6c9", "#ef6fa5"],
    ["#86dcff", "#38aee6"],
    ["#ffd97a", "#f0ad33"],
    ["#97e8b8", "#37bd7e"],
    ["#c9b0ff", "#8f6cf0"],
    ["#ffbb8a", "#f0803f"],
  ];

  // Small seeded random so the layout is the same on every load.
  function makeRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildBubbles() {
    if (!els.bgBubbles) return;
    const rnd = makeRandom(20270101);
    const cols = 5;
    const rows = 4;
    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) cells.push([c, r]);
    }
    // Shuffle the cells so bubbles are spread over the screen.
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }

    const frag = document.createDocumentFragment();
    BUBBLES.forEach((text, i) => {
      const [c, r] = cells[i % cells.length];
      const size = 52 + Math.round(rnd() * 58);
      const x = ((c + 0.12 + rnd() * 0.76) / cols) * 100;
      const y = ((r + 0.1 + rnd() * 0.8) / rows) * 100;
      const colors = BUBBLE_COLORS[i % BUBBLE_COLORS.length];
      const b = document.createElement("span");
      b.className = "bubble";
      b.textContent = text;
      b.style.left = x.toFixed(2) + "%";
      b.style.top = y.toFixed(2) + "%";
      b.style.width = size + "px";
      b.style.height = size + "px";
      b.style.fontSize = Math.round(size * 0.34) + "px";
      b.style.setProperty("--c1", colors[0]);
      b.style.setProperty("--c2", colors[1]);
      b.style.setProperty("--dx", (rnd() * 26 - 13).toFixed(1) + "px");
      b.style.setProperty("--dy", (rnd() * 30 - 15).toFixed(1) + "px");
      b.style.setProperty("--rot", (rnd() * 16 - 8).toFixed(1) + "deg");
      b.style.animationDuration = (9 + rnd() * 9).toFixed(1) + "s";
      b.style.animationDelay = (-rnd() * 12).toFixed(1) + "s";
      frag.appendChild(b);
    });
    els.bgBubbles.appendChild(frag);
  }

  /* ---------------- SVG hands ---------------- */

  function fingerPath(cx, top, baseY, hwBase, hwTip) {
    const len = baseY - top;
    const y = (f) => (top + len * f).toFixed(1);
    return [
      `M ${cx - hwBase} ${baseY}`,
      `C ${cx - hwBase - 1} ${y(0.72)}, ${cx - hwTip - 1.5} ${y(0.42)}, ${cx - hwTip} ${y(0.3)}`,
      `C ${cx - hwTip} ${y(0.12)}, ${cx - hwTip * 0.72} ${y(0.02)}, ${cx} ${top}`,
      `C ${cx + hwTip * 0.72} ${y(0.02)}, ${cx + hwTip} ${y(0.12)}, ${cx + hwTip} ${y(0.3)}`,
      `C ${cx + hwTip + 1.5} ${y(0.42)}, ${cx + hwBase + 1} ${y(0.72)}, ${cx + hwBase} ${baseY}`,
      "Z",
    ].join(" ");
  }

  function nailMarkup(side, cx, top, hwTip) {
    const nw = hwTip * 0.6;
    const x = cx - nw;
    const y = top + 6;
    const w = nw * 2;
    const h = nw * 2.1;
    return `
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${nw * 0.82}"
              fill="url(#nail-${side})" stroke="#bf8160" stroke-opacity=".55" stroke-width="1"/>
        <ellipse cx="${cx}" cy="${y + 4.2}" rx="${nw * 0.7}" ry="4" fill="#fff7f0" fill-opacity=".8"/>
        <ellipse cx="${cx - nw * 0.3}" cy="${y + h * 0.52}" rx="${nw * 0.2}" ry="${h * 0.26}" fill="#ffffff" fill-opacity=".45"/>
        <path d="M ${x + 1.5} ${y + h - 1} Q ${cx} ${y + h + 3} ${x + w - 1.5} ${y + h - 1}"
              fill="none" stroke="#c98a68" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>`;
  }

  function fingerDetails(side, cx, top, len, hwTip) {
    const hw = hwTip * 0.82;
    const y1 = top + len * 0.46;
    const y2 = top + len * 0.66;
    return `
        <path d="M ${cx - hw} ${y1} Q ${cx} ${y1 + 4} ${cx + hw} ${y1}" fill="none"
              stroke="#ab6a46" stroke-opacity=".34" stroke-width="2" stroke-linecap="round"/>
        <path d="M ${cx - hw} ${y2} Q ${cx} ${y2 + 3.5} ${cx + hw} ${y2}" fill="none"
              stroke="#ab6a46" stroke-opacity=".24" stroke-width="1.8" stroke-linecap="round"/>
        <ellipse cx="${cx - hwTip * 0.28}" cy="${top + len * 0.52}" rx="${hwTip * 0.26}" ry="${len * 0.28}"
                 fill="#ffffff" fill-opacity=".17" filter="url(#soft-${side})"/>
        ${nailMarkup(side, cx, top, hwTip)}`;
  }

  function fingerBack(side, f) {
    const v = Game.VALUES[side][f.name];
    const len = FINGER_BASE_Y - f.top;
    return `
      <g class="finger up" data-hand="${side}" data-finger="${f.name}" role="button" tabindex="0"
         aria-pressed="false" aria-label="${HAND_TITLE[side]} ${FINGER_LABEL[f.name]}, ${v}">
        <g transform="rotate(${f.rot} ${f.cx} 200)">
          <path class="skin" d="${fingerPath(f.cx, f.top, FINGER_BASE_Y, f.hwBase, f.hwTip)}"
                fill="url(#skin-${side})"/>
          <path d="${fingerPath(f.cx, f.top, FINGER_BASE_Y, f.hwBase, f.hwTip)}" fill="url(#fade-${side})"/>
          ${fingerDetails(side, f.cx, f.top, len, f.hwTip)}
        </g>
      </g>`;
  }

  function fingerFront(side, f) {
    const w = f.hwTip * 2.25;
    return `
      <g class="finger curled" data-hand="${side}" data-finger="${f.name}">
        <g filter="url(#drop-${side})">
          <rect class="skin" x="${(f.cx - w / 2).toFixed(1)}" y="164" width="${w.toFixed(1)}" height="28" rx="${(w / 2).toFixed(1)}"
                fill="url(#pad-${side})" stroke="#b27350" stroke-opacity=".6" stroke-width="1"/>
          <path class="crease" d="M ${(f.cx - w * 0.28).toFixed(1)} 174 Q ${f.cx} 169.5 ${(f.cx + w * 0.28).toFixed(1)} 174" fill="none"
                stroke="#9e5f3d" stroke-opacity=".42" stroke-width="1.8" stroke-linecap="round"/>
          <ellipse cx="${(f.cx - w * 0.14).toFixed(1)}" cy="171.5" rx="${(w * 0.2).toFixed(1)}" ry="2.8" fill="#ffffff" fill-opacity=".22"/>
        </g>
      </g>`;
  }

  function thumbBack(side) {
    const v = Game.VALUES[side].thumb;
    const len = THUMB.baseY - THUMB.top;
    return `
      <g class="finger up" data-hand="${side}" data-finger="thumb" role="button" tabindex="0"
         aria-pressed="false" aria-label="${HAND_TITLE[side]} thumb, ${v}">
        <g transform="rotate(${THUMB.rot} ${THUMB_ORIGIN})">
          <path class="skin" d="${fingerPath(THUMB.cx, THUMB.top, THUMB.baseY, THUMB.hwBase, THUMB.hwTip)}"
                fill="url(#skin-${side})"/>
          <path d="${fingerPath(THUMB.cx, THUMB.top, THUMB.baseY, THUMB.hwBase, THUMB.hwTip)}" fill="url(#fade-${side})"/>
          ${fingerDetails(side, THUMB.cx, THUMB.top, len, THUMB.hwTip)}
        </g>
      </g>`;
  }

  function thumbFront(side) {
    return `
      <g class="finger curled" data-hand="${side}" data-finger="thumb">
        <g filter="url(#drop-${side})">
          <rect class="skin" x="188" y="264" width="40" height="64" rx="20"
                fill="url(#pad-${side})" stroke="#b27350" stroke-opacity=".6" stroke-width="1"
                transform="rotate(-24 208 296)"/>
          <path class="crease" d="M 196 292 Q 207 288 218 292" fill="none"
                stroke="#9e5f3d" stroke-opacity=".4" stroke-width="1.8" stroke-linecap="round"
                transform="rotate(-24 208 296)"/>
          <ellipse cx="200" cy="280" rx="6" ry="16" fill="#ffffff" fill-opacity=".16"
                   filter="url(#soft-${side})" transform="rotate(-24 208 296)"/>
        </g>
      </g>`;
  }

  function handSVG(side) {
    const backs = HAND_FINGERS.map((f) => fingerBack(side, f)).join("");
    const fronts = HAND_FINGERS.map((f) => fingerFront(side, f)).join("");
    return `
      <svg viewBox="0 0 340 420" role="group" aria-label="${HAND_TITLE[side]}">
        <defs>
          <linearGradient id="skin-${side}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#cb8b68"/>
            <stop offset=".16" stop-color="#e8b08f"/>
            <stop offset=".42" stop-color="#f9d4bb"/>
            <stop offset=".62" stop-color="#f2c09f"/>
            <stop offset=".85" stop-color="#dca07c"/>
            <stop offset="1" stop-color="#c08260"/>
          </linearGradient>
          <linearGradient id="palm-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#efbd9d"/>
            <stop offset=".38" stop-color="#f6cdb0"/>
            <stop offset=".78" stop-color="#e8b28f"/>
            <stop offset="1" stop-color="#d89873"/>
          </linearGradient>
          <linearGradient id="fade-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f1c0a1" stop-opacity="0"/>
            <stop offset=".42" stop-color="#f1c0a1" stop-opacity="0"/>
            <stop offset=".72" stop-color="#f1c0a1" stop-opacity="1"/>
          </linearGradient>
          <linearGradient id="pad-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f7ceb4"/>
            <stop offset=".55" stop-color="#eca785"/>
            <stop offset="1" stop-color="#d38f6a"/>
          </linearGradient>
          <linearGradient id="nail-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fde8dc"/>
            <stop offset="1" stop-color="#f0c0a5"/>
          </linearGradient>
          <linearGradient id="top-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8f5232" stop-opacity=".38"/>
            <stop offset="1" stop-color="#8f5232" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="sideL-${side}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#a9673f" stop-opacity=".3"/>
            <stop offset="1" stop-color="#a9673f" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="sideR-${side}" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stop-color="#a9673f" stop-opacity=".3"/>
            <stop offset="1" stop-color="#a9673f" stop-opacity="0"/>
          </linearGradient>
          <filter id="soft-${side}" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3"/>
          </filter>
          <filter id="blur-${side}" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5"/>
          </filter>
          <filter id="drop-${side}" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#7c4526" flood-opacity=".38"/>
          </filter>
          <clipPath id="palmclip-${side}">
            <path d="${PALM_PATH}"/>
          </clipPath>
        </defs>

        <!-- palm and wrist -->
        <path d="${PALM_PATH}" fill="url(#palm-${side})"/>
        <path d="${PALM_EDGE}" fill="none" stroke="#b87856" stroke-opacity=".6" stroke-width="1"
              stroke-linecap="round" stroke-linejoin="round"/>

        <!-- palm shading, clipped to the palm -->
        <g clip-path="url(#palmclip-${side})">
          <!-- soft shade from the knuckles above -->
          <rect x="60" y="168" width="180" height="38" fill="url(#top-${side})"/>
          <!-- side shading of the hand -->
          <rect x="62" y="170" width="24" height="230" fill="url(#sideL-${side})"/>
          <rect x="214" y="170" width="24" height="230" fill="url(#sideR-${side})"/>
          <!-- back of the hand: tendons that run from the knuckles to the wrist -->
          <path d="M 92 210 C 104 248 112 292 118 330" fill="none" stroke="#a96845" stroke-opacity=".17" stroke-width="4" stroke-linecap="round" filter="url(#soft-${side})"/>
          <path d="M 126 206 C 132 248 136 292 140 334" fill="none" stroke="#a96845" stroke-opacity=".19" stroke-width="4" stroke-linecap="round" filter="url(#soft-${side})"/>
          <path d="M 164 202 C 164 246 162 292 160 336" fill="none" stroke="#a96845" stroke-opacity=".19" stroke-width="4" stroke-linecap="round" filter="url(#soft-${side})"/>
          <path d="M 200 208 C 192 248 184 292 178 334" fill="none" stroke="#a96845" stroke-opacity=".17" stroke-width="4" stroke-linecap="round" filter="url(#soft-${side})"/>
          <!-- gentle highlight on the back of the hand -->
          <ellipse cx="150" cy="262" rx="40" ry="52" fill="#ffe3cf" fill-opacity=".22" filter="url(#blur-${side})"/>
        </g>

        <!-- extended fingers and thumb blend into the palm -->
        ${backs}
        ${thumbBack(side)}

        <!-- curled fingers and thumb sit in front of the palm -->
        ${fronts}
        ${thumbFront(side)}
      </svg>`;
  }

  /* ---------------- Rendering ---------------- */

  function buildHands() {
    els.leftHand.innerHTML = handSVG("left");
    els.rightHand.innerHTML = handSVG("right");
  }

  function fingerEls() {
    return document.querySelectorAll(".finger");
  }

  function renderFingers() {
    fingerEls().forEach((el) => {
      const k = Game.key(el.dataset.hand, el.dataset.finger);
      const down = state.pressed.has(k);
      el.classList.toggle("down", down);
      if (el.classList.contains("up")) el.setAttribute("aria-pressed", String(down));
    });
  }

  function renderScore() {
    const shown = Math.min(state.total + 1, state.problemLimit);
    els.score.textContent = `Problem ${shown} of ${state.problemLimit} · Correct ${state.correct}`;
  }

  function renderDigits() {
    els.digitButtons.innerHTML = "";
    for (let d = 0; d <= 9; d++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "digit-btn" + (state.allowed.has(d) ? " on" : "");
      b.textContent = String(d);
      b.setAttribute("aria-pressed", String(state.allowed.has(d)));
      b.setAttribute("aria-label", `Digit ${d}`);
      b.addEventListener("click", () => toggleDigit(d));
      els.digitButtons.appendChild(b);
    }
  }

  /* ---------------- Timer ---------------- */

  function renderTimer(secondsLeft) {
    const left = Math.max(0, secondsLeft);
    els.timerValue.textContent = `${Math.ceil(left)}s`;
    const pct = Math.max(0, Math.min(1, left / state.timeLimit)) * 100;
    els.timerFill.style.width = pct + "%";
    els.timer.classList.toggle("low", left > 0 && left <= 5);
  }

  function stopTimer() {
    if (state.tickId !== null) {
      clearInterval(state.tickId);
      state.tickId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (state.locked) return;
    state.deadline = Date.now() + state.timeLimit * 1000;
    renderTimer(state.timeLimit);
    state.tickId = setInterval(tickTimer, 100);
  }

  function tickTimer() {
    const left = (state.deadline - Date.now()) / 1000;
    if (left <= 0) {
      renderTimer(0);
      timeUp();
      return;
    }
    renderTimer(left);
  }

  function setTimeLimit(value) {
    state.timeLimit = Game.clampTime(value);
    els.timeChip.textContent = `${state.timeLimit} s`;
    els.timeRange.value = String(state.timeLimit);
    if (!state.locked) startTimer();
  }

  /* ---------------- Game flow ---------------- */

  function setMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message" + (kind ? " " + kind : "");
  }

  function hideSum() {
    els.sumBox.classList.add("hidden");
  }

  function revealSum() {
    els.shownNum.textContent = String(Game.totalValue(state.pressed));
    els.sumBox.classList.remove("hidden");
  }

  // Freeze the round for a moment, then run `next`.
  function advance(delayMs, next) {
    state.locked = true;
    stopTimer();
    els.submitBtn.disabled = true;
    state.nextTimer = setTimeout(() => {
      state.nextTimer = null;
      state.locked = false;
      next();
    }, delayMs);
  }

  function startProblem() {
    state.locked = false;
    state.pressed = Game.clearFingers();
    renderFingers();
    hideSum();
    setMessage("");

    state.target = Game.nextTarget(state.allowed, state.target);
    els.targetNum.textContent = String(state.target);
    els.targetNum.classList.remove("pop");
    void els.targetNum.offsetWidth; // restart animation
    els.targetNum.classList.add("pop");

    els.submitBtn.disabled = false;
    startTimer();
    renderScore();
  }

  function newNumber() {
    if (state.locked) return;
    if (state.nextTimer) {
      clearTimeout(state.nextTimer);
      state.nextTimer = null;
    }
    startProblem();
  }

  function resetSession() {
    if (state.nextTimer) {
      clearTimeout(state.nextTimer);
      state.nextTimer = null;
    }
    state.locked = false;
    state.correct = 0;
    state.total = 0;
    renderScore();
    startProblem();
  }

  function finishSession() {
    state.locked = true;
    stopTimer();
    els.submitBtn.disabled = true;
    renderScore();
    revealSum();
    setMessage(
      `Session complete! You got ${state.correct} of ${state.problemLimit} correct.`,
      state.correct > 0 ? "ok" : "bad"
    );
    state.nextTimer = setTimeout(() => {
      state.nextTimer = null;
      resetSession();
    }, 2800);
  }

  function setProblemLimit(value) {
    state.problemLimit = Game.clampProblemCount(value);
    els.problemChip.textContent = String(state.problemLimit);
    els.problemRange.value = String(state.problemLimit);
    renderScore();
    if (!state.locked && state.total >= state.problemLimit) resetSession();
  }

  function pickDigitAllowedCheck() {
    const t = state.target;
    if (t === null) return true;
    return state.allowed.has(Math.floor(t / 10)) && state.allowed.has(t % 10);
  }

  function toggleDigit(d) {
    if (state.allowed.has(d)) {
      if (state.allowed.size === 1) return; // keep at least one digit
      state.allowed.delete(d);
    } else {
      state.allowed.add(d);
    }
    renderDigits();
    if (!pickDigitAllowedCheck()) newNumber();
  }

  function toggleFinger(hand, finger) {
    if (state.locked) return;
    state.pressed = Game.toggleFinger(state.pressed, hand, finger);
    renderFingers();
    if (els.message.textContent) setMessage("");
  }

  function clearFingers() {
    if (state.locked) return;
    state.pressed = Game.clearFingers();
    renderFingers();
    setMessage("");
  }

  function submit() {
    if (state.locked) return;
    const sum = Game.totalValue(state.pressed);
    state.total += 1;
    revealSum();

    const last = state.total >= state.problemLimit;
    if (sum === state.target) {
      state.correct += 1;
      renderScore();
      setMessage(`Correct! ${state.target} = ${sum}`, "ok");
      advance(last ? 1300 : 1200, last ? finishSession : startProblem);
    } else {
      renderScore();
      setMessage(`Not yet. You show ${sum}. The target is ${state.target}.`, "bad");
      // Restart shake animation.
      els.message.classList.remove("bad");
      void els.message.offsetWidth;
      els.message.classList.add("bad");
      advance(last ? 1700 : 1800, last ? finishSession : startProblem);
    }
  }

  function timeUp() {
    if (state.locked) return;
    const sum = Game.totalValue(state.pressed);
    state.total += 1;
    renderScore();
    revealSum();
    setMessage(`Time is up. You show ${sum}. The target is ${state.target}.`, "bad");
    const last = state.total >= state.problemLimit;
    advance(last ? 1800 : 2000, last ? finishSession : startProblem);
  }

  /* ---------------- Events ---------------- */

  function wireEvents() {
    [els.leftHand, els.rightHand].forEach((wrap) => {
      wrap.addEventListener("click", (e) => {
        const el = e.target.closest(".finger");
        if (el) toggleFinger(el.dataset.hand, el.dataset.finger);
      });
      wrap.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const el = e.target.closest(".finger");
        if (!el) return;
        e.preventDefault();
        toggleFinger(el.dataset.hand, el.dataset.finger);
      });
    });

    els.submitBtn.addEventListener("click", submit);
    els.clearBtn.addEventListener("click", clearFingers);
    els.newBtn.addEventListener("click", newNumber);
    els.timeRange.addEventListener("input", (e) => setTimeLimit(e.target.value));
    els.problemRange.addEventListener("input", (e) => setProblemLimit(e.target.value));
  }

  buildBubbles();
  buildHands();
  renderDigits();
  wireEvents();
  setTimeLimit(Game.TIME_DEFAULT);
  setProblemLimit(Game.PROBLEM_DEFAULT);
  state.locked = false;
  renderScore();
  newNumber();
})();
