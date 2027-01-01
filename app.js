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
  const FINGER_BASE_Y = 204;
  const HAND_FINGERS = [
    { name: "pinky",  cx: 86,  top: 104 },
    { name: "ring",   cx: 125, top: 74 },
    { name: "middle", cx: 164, top: 58 },
    { name: "index",  cx: 203, top: 78 },
  ];

  const PALM_PATH =
    "M 60 214 C 60 184 84 166 116 166 L 174 166 C 206 166 230 184 230 216 " +
    "C 230 250 226 286 210 318 C 203 332 199 344 199 360 L 199 378 " +
    "Q 199 392 184 392 L 96 392 Q 82 392 82 378 L 82 360 " +
    "C 82 344 78 332 71 318 C 55 286 60 250 60 214 Z";

  const THUMB_PATH =
    "M 194 300 C 194 272 195 244 196 218 A 18 18 0 0 1 232 218 " +
    "C 233 244 234 272 234 300 Z";

  const state = {
    pressed: new Set(),
    allowed: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    target: null,
    correct: 0,
    total: 0,
    locked: false,
    nextTimer: null,
    timeLimit: Game.TIME_DEFAULT,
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
  };

  /* ---------------- SVG hands ---------------- */

  function fingerPath(cx, top) {
    const wb = 18;      // half width at the knuckle
    const wt = 16.5;    // half width at the tip
    const r = wt;
    const shoulder = top + r * 2.1;
    return [
      `M ${cx - wb} ${FINGER_BASE_Y}`,
      `C ${cx - wb} ${FINGER_BASE_Y - (FINGER_BASE_Y - top) * 0.45}, ${cx - wt - 1.5} ${shoulder}, ${cx - wt} ${top + r}`,
      `A ${r} ${r} 0 0 1 ${cx + wt} ${top + r}`,
      `C ${cx + wt + 1.5} ${shoulder}, ${cx + wb} ${FINGER_BASE_Y - (FINGER_BASE_Y - top) * 0.45}, ${cx + wb} ${FINGER_BASE_Y}`,
      "Z",
    ].join(" ");
  }

  function fingerBack(side, f) {
    const v = Game.VALUES[side][f.name];
    const h = FINGER_BASE_Y - f.top;
    const c1 = f.top + h * 0.5;
    const c2 = f.top + h * 0.72;
    const nailCy = f.top + 17;
    return `
      <g class="finger up" data-hand="${side}" data-finger="${f.name}" role="button" tabindex="0"
         aria-pressed="false" aria-label="${HAND_TITLE[side]} ${FINGER_LABEL[f.name]}, ${v}">
        <path class="skin" d="${fingerPath(f.cx, f.top)}" fill="url(#skin-${side})"
              stroke="#cf8d67" stroke-width="1.2" stroke-linejoin="round"/>
        <path class="crease" d="M ${f.cx - 11} ${c1} Q ${f.cx} ${c1 - 4} ${f.cx + 11} ${c1}" fill="none"
              stroke="#bd7a54" stroke-opacity=".38" stroke-width="1.7" stroke-linecap="round"/>
        <path class="crease" d="M ${f.cx - 11} ${c2} Q ${f.cx} ${c2 - 4} ${f.cx + 11} ${c2}" fill="none"
              stroke="#bd7a54" stroke-opacity=".3" stroke-width="1.7" stroke-linecap="round"/>
        <ellipse class="nail" cx="${f.cx}" cy="${nailCy}" rx="8.5" ry="10.5" fill="url(#nail-${side})"
                 stroke="#cf8d67" stroke-opacity=".6" stroke-width="1.2"/>
        <ellipse class="nail" cx="${f.cx - 2.5}" cy="${nailCy - 3.5}" rx="3" ry="4" fill="#ffffff" fill-opacity=".55"/>
      </g>`;
  }

  function fingerFront(side, f) {
    return `
      <g class="finger curled" data-hand="${side}" data-finger="${f.name}">
        <rect class="skin" x="${f.cx - 17}" y="152" width="34" height="24" rx="12"
              fill="url(#pad-${side})" stroke="#c98561" stroke-width="1.2"/>
        <path class="crease" d="M ${f.cx - 9} 161 Q ${f.cx} 156 ${f.cx + 9} 161" fill="none"
              stroke="#b06c48" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round"/>
      </g>`;
  }

  function thumbBack(side) {
    const v = Game.VALUES[side].thumb;
    return `
      <g class="finger up" data-hand="${side}" data-finger="thumb" role="button" tabindex="0"
         aria-pressed="false" aria-label="${HAND_TITLE[side]} thumb, ${v}">
        <g transform="rotate(36 214 290)">
          <path class="skin" d="${THUMB_PATH}" fill="url(#skin-${side})"
                stroke="#cf8d67" stroke-width="1.2" stroke-linejoin="round"/>
          <path class="crease" d="M 200 254 Q 214 249 228 254" fill="none"
                stroke="#bd7a54" stroke-opacity=".36" stroke-width="1.7" stroke-linecap="round"/>
          <path class="crease" d="M 200 278 Q 214 273 228 278" fill="none"
                stroke="#bd7a54" stroke-opacity=".3" stroke-width="1.7" stroke-linecap="round"/>
          <ellipse class="nail" cx="214" cy="222" rx="9" ry="11" fill="url(#nail-${side})"
                   stroke="#cf8d67" stroke-opacity=".6" stroke-width="1.2"/>
          <ellipse class="nail" cx="211.3" cy="218.3" rx="3.2" ry="4.2" fill="#ffffff" fill-opacity=".55"/>
        </g>
      </g>`;
  }

  function thumbFront(side) {
    return `
      <g class="finger curled" data-hand="${side}" data-finger="thumb">
        <g transform="rotate(-78 220 274)">
          <rect class="skin" x="202" y="164" width="36" height="110" rx="18"
                fill="url(#pad-${side})" stroke="#c98561" stroke-width="1.2"/>
          <path class="crease" d="M 209 220 Q 220 216 231 220" fill="none"
                stroke="#b06c48" stroke-opacity=".4" stroke-width="1.8" stroke-linecap="round"/>
          <path class="crease" d="M 209 238 Q 220 234 231 238" fill="none"
                stroke="#b06c48" stroke-opacity=".32" stroke-width="1.8" stroke-linecap="round"/>
        </g>
      </g>`;
  }

  function handSVG(side) {
    const backs = HAND_FINGERS.map((f) => fingerBack(side, f)).join("");
    const fronts = HAND_FINGERS.map((f) => fingerFront(side, f)).join("");
    return `
      <svg viewBox="0 0 330 400" role="group" aria-label="${HAND_TITLE[side]}">
        <defs>
          <linearGradient id="skin-${side}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#d9966f"/>
            <stop offset=".22" stop-color="#f2b995"/>
            <stop offset=".5" stop-color="#fbcdae"/>
            <stop offset=".78" stop-color="#f0b48e"/>
            <stop offset="1" stop-color="#d38e68"/>
          </linearGradient>
          <linearGradient id="palm-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f4bf9d"/>
            <stop offset=".5" stop-color="#f8c9a9"/>
            <stop offset="1" stop-color="#e09d78"/>
          </linearGradient>
          <linearGradient id="pad-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f6c2a0"/>
            <stop offset="1" stop-color="#d9976f"/>
          </linearGradient>
          <linearGradient id="nail-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fdeade"/>
            <stop offset="1" stop-color="#f4c9b0"/>
          </linearGradient>
          <linearGradient id="top-${side}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#b06c48" stop-opacity=".34"/>
            <stop offset="1" stop-color="#b06c48" stop-opacity="0"/>
          </linearGradient>
          <clipPath id="palmclip-${side}">
            <path d="${PALM_PATH}"/>
          </clipPath>
        </defs>

        <!-- extended fingers and thumb sit behind the palm -->
        ${backs}
        ${thumbBack(side)}

        <!-- palm and wrist -->
        <path d="${PALM_PATH}" fill="url(#palm-${side})" stroke="#cf8d67" stroke-width="1.2"/>

        <!-- palm shading, clipped to the palm -->
        <g clip-path="url(#palmclip-${side})">
          <rect x="58" y="166" width="174" height="30" fill="url(#top-${side})"/>
          <ellipse cx="203" cy="304" rx="30" ry="40" fill="#fcd2b5" fill-opacity=".55" transform="rotate(-24 203 304)"/>
          <ellipse cx="96" cy="296" rx="24" ry="44" fill="#fcd2b5" fill-opacity=".3" transform="rotate(14 96 296)"/>
          <path d="M 98 210 C 128 226 160 236 192 232" fill="none" stroke="#bd7a54" stroke-opacity=".32" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 86 254 C 128 270 168 276 202 266" fill="none" stroke="#bd7a54" stroke-opacity=".27" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 198 228 C 170 258 132 292 120 324" fill="none" stroke="#bd7a54" stroke-opacity=".27" stroke-width="2.4" stroke-linecap="round"/>
          <!-- soft shadow at the wrist -->
          <rect x="80" y="344" width="124" height="54" fill="url(#top-${side})" opacity=".35" transform="rotate(180 142 371)"/>
        </g>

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
    els.score.textContent = `Correct ${state.correct} of ${state.total}`;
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

  function lockRound(delayMs) {
    state.locked = true;
    stopTimer();
    els.submitBtn.disabled = true;
    state.nextTimer = setTimeout(() => {
      state.nextTimer = null;
      newNumber();
    }, delayMs);
  }

  function newNumber() {
    if (state.nextTimer) {
      clearTimeout(state.nextTimer);
      state.nextTimer = null;
    }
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

    if (sum === state.target) {
      state.correct += 1;
      renderScore();
      setMessage(`Correct! ${state.target} = ${sum}`, "ok");
      lockRound(1200);
    } else {
      renderScore();
      setMessage(`Not yet. You show ${sum}. The target is ${state.target}.`, "bad");
      // Restart shake animation.
      els.message.classList.remove("bad");
      void els.message.offsetWidth;
      els.message.classList.add("bad");
      lockRound(1800);
    }
  }

  function timeUp() {
    if (state.locked) return;
    const sum = Game.totalValue(state.pressed);
    state.total += 1;
    renderScore();
    revealSum();
    setMessage(`Time is up. You show ${sum}. The target is ${state.target}.`, "bad");
    lockRound(2000);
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
  }

  buildHands();
  renderDigits();
  renderScore();
  wireEvents();
  setTimeLimit(Game.TIME_DEFAULT);
  state.locked = false;
  newNumber();
})();
