(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 767px)');
  const reduced = () => motionQuery.matches;
  const isMobile = () => mobileQuery.matches;

  const CRAB_SVG = `
  <svg viewBox="0 0 124 124" class="art-svg" aria-hidden="true" focusable="false">
    <ellipse class="ground" cx="62" cy="103" rx="39" ry="5.5" fill="#13213f" opacity=".15"/>
    <g class="char-root">
      <g class="crab-legs" fill="#D17154">
        <rect x="21" y="79" width="9" height="20" rx="1.5"/>
        <rect x="37" y="82" width="9" height="17" rx="1.5"/>
        <rect x="78" y="82" width="9" height="17" rx="1.5"/>
        <rect x="94" y="79" width="9" height="20" rx="1.5"/>
      </g>
      <g class="claw claw-left">
        <rect x="6" y="53" width="20" height="18" rx="2" fill="#DB7E60"/>
        <rect x="10" y="56" width="11" height="3" rx="1.5" fill="#fff" opacity=".18"/>
      </g>
      <g transform="translate(124 0) scale(-1 1)">
        <g class="claw claw-right">
          <rect x="6" y="53" width="20" height="18" rx="2" fill="#DB7E60"/>
          <rect x="10" y="56" width="11" height="3" rx="1.5" fill="#fff" opacity=".18"/>
        </g>
      </g>
      <g class="crab-body">
        <rect x="21" y="28" width="82" height="58" rx="2.5" fill="#D77757"/>
        <rect x="27" y="33" width="31" height="4" rx="2" fill="#F3A88B" opacity=".32"/>
        <rect x="21" y="79" width="82" height="7" rx="2" fill="#A64E36" opacity=".16"/>
      </g>
      <g class="eye eye-open">
        <g class="pupil">
          <rect x="35" y="42" width="8" height="16" rx="1.5" fill="#251915"/>
          <rect x="81" y="42" width="8" height="16" rx="1.5" fill="#251915"/>
        </g>
      </g>
      <g class="face face-happy">
        <path d="M35 57 41 51 47 57M77 57 83 51 89 57" fill="none" stroke="#251915" stroke-width="4.4" stroke-linecap="square" stroke-linejoin="miter"/>
        <path d="M55 73h4v4h6v-4h4" fill="none" stroke="#251915" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
      </g>
      <g class="face face-alert">
        <path d="M35 42 45 37M89 42 79 37" fill="none" stroke="#251915" stroke-width="4" stroke-linecap="square"/>
        <rect x="57" y="73" width="10" height="8" rx="1.5" fill="#251915"/>
      </g>
      <g class="art-sweat">
        <path d="M105 30c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z" fill="#8FD3FF" stroke="#2A5D9E" stroke-width="2.5"/>
        <path d="M102 43a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      </g>
      <g class="art-sparkles">
        <path class="spark spark-a" d="M17 22l2.2 5.4L25 30l-5.8 2.6L17 38l-2.2-5.4L9 30l5.8-2.6Z" fill="#FFC94D"/>
        <path class="spark spark-b" d="M103 14l1.6 4 4.4 2-4.4 2-1.6 4-1.6-4-4.4-2 4.4-2Z" fill="#7FC8FF"/>
        <path class="spark spark-c" d="M111 50l1.2 3 3.3 1.5-3.3 1.5-1.2 3-1.2-3-3.3-1.5 3.3-1.5Z" fill="#FFC94D"/>
      </g>
    </g>
  </svg>`;

  const WHALE_SVG = `
  <svg viewBox="0 0 124 124" class="art-svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="whaleBlue" gradientUnits="userSpaceOnUse" x1="16" y1="0" x2="40" y2="43">
        <stop offset="0" stop-color="#5B83FF"/><stop offset=".52" stop-color="#4D6BFE"/><stop offset="1" stop-color="#4161F2"/>
      </linearGradient>
    </defs>
    <ellipse class="ground" cx="62" cy="103" rx="43" ry="5.5" fill="#13213f" opacity=".15"/>
    <g class="char-root">
      <g class="whale-spout" fill="none" stroke="#8FD3FF" stroke-width="4" stroke-linecap="round">
        <path d="M45 25 C42 18 38 14 34 9"/>
        <path d="M49 25 C51 17 56 12 62 7"/>
        <circle cx="31" cy="5" r="3.2" fill="#8FD3FF" stroke="none"/>
        <circle cx="65" cy="3.6" r="2.6" fill="#8FD3FF" stroke="none"/>
        <circle cx="48.5" cy="1.6" r="2.2" fill="#B7E4FF" stroke="none"/>
      </g>
      <g transform="translate(12.95 26.7) scale(1.76)">
        <g class="whale-body">
          <path d="M47.3 15.2 C47.2 19 46.5 23.4 45 27.5 C43.8 30.6 42 32.8 39.3 33.5 C40.8 33.7 42.4 34.7 43.8 35.7 C44.9 36.5 44.8 37.9 43.5 38.4 C41.4 38.9 38.8 38.4 36.8 37.5 C36.1 37.1 35.4 37 34.8 37.3 C32.4 40 29 41.2 25 41.4 C19.8 41.8 14.8 41 10.4 38.2 C6 35.2 2.8 31 1.3 26.2 C0.1 22 -0.3 17.2 0.9 12.9 C2.2 8.2 5.6 4.7 9.8 2.9 C12.9 1.6 16.3 1.4 19.2 1.9 C20.2 2.1 21.2 2.1 22.2 1.7 C23.8 1 25.8 0.5 27.6 0.4 C28.9 0.3 30.2 0.6 30.5 1.3 C30.7 1.9 30 2.3 29.2 2.5 C28.2 2.8 27.4 3.4 26.8 4.2 C27.5 5.3 28.7 6.3 29.9 7.3 C32.4 9.3 34.6 11.6 36.8 13.6 C38.5 15.1 40 16 41.2 15.8 C41.9 15.7 42.3 15.5 42.8 15.4 C44.3 15.9 45.7 15.7 47.3 15.2 Z" fill="url(#whaleBlue)"/>
        </g>
        <g class="whale-tail">
          <path d="M47.4 15.2 C48.7 15 50.1 14.6 51.3 13.8 C53.6 12.3 55.4 10 56 7.4 C56.4 5.6 56.4 4 55.8 3.4 C55.4 3 54.8 3.4 54.2 4.4 C53 5.4 51.8 5.9 50.5 5.7 C49.4 5.5 48.4 5.9 47.6 6.6 C46.9 7.2 46.3 7.5 45.9 7.2 C45.7 6.8 45.6 6.2 45.2 5.7 C44.2 4.7 42.8 4.1 41.7 3 C40.8 2.1 40.2 1 39.7 0.3 C39.3 -0.1 38.8 0.2 38.5 1 C37.7 2.4 37.3 4.2 37.5 6.1 C37.8 8.9 39.2 11.4 41.5 13.2 C42.4 13.9 43.2 14.8 43.4 16 L44.4 20 L46.4 19.4 Z" fill="url(#whaleBlue)"/>
        </g>
        <path class="whale-belly" d="M4.2 15.9 C4.5 15 5.8 14.6 7.2 14.8 C9 15 11 15.4 13.3 16 C17.4 17.2 20.7 19.8 23 22.5 C25.1 25 27 27.6 28.8 30.2 C31 33 33 35.4 35 36.7 C32.9 37.2 30 37 27.6 35.5 C25.2 35.2 22.5 35.3 20.2 35.1 C19.6 35 19.2 35 18.9 35 C18.4 35.3 17.8 35.7 17.4 36 C16 35.6 15.1 35.1 14.3 34.5 C10.4 32.2 7.2 28.4 5.6 24 C3.6 20.8 3.2 17.4 4.2 15.9 Z" fill="#fff"/>
        <g class="whale-fin">
          <path d="M18.9 30.1 C18.2 29.7 17.6 30.4 17.8 31.3 C18.1 32.3 18.9 33.3 19.4 34.2 C19.8 34.9 19.5 35.4 18.9 35 C18.5 35.2 17.8 35.6 17.4 36 L16.8 38.6 L27.8 38.6 C27.8 37.3 27.5 36.1 27.2 35.2 C24.5 33.2 21.7 31.5 18.9 30.1 Z" fill="url(#whaleBlue)"/>
        </g>
        <g class="eye eye-open whale-eye">
          <g class="pupil" fill="#fff">
            <circle cx="30.2" cy="20.05" r=".9"/>
            <path d="M36.8 23.8 C36.2 24.1 35.4 24.2 34.8 24 C33.6 23.7 32.6 22.8 32.3 21.6 C32.1 20.8 32.3 20 31.9 19.2 C31.5 18.5 30.6 18.3 29.8 18.2 C29.2 18.1 28.9 17.5 29.2 17 C29.4 16.5 30.1 16.2 30.7 16.4 C31.8 16.6 32.8 17.2 33.7 18 C34.6 18.8 35.3 19.6 35.9 20.6 C36.5 21.5 37.3 22.4 37.4 23.2 C37.5 23.5 37.2 23.7 36.8 23.8 Z"/>
          </g>
        </g>
        <g class="face face-happy">
          <path d="M28.8 21.4 C30.4 17.4 34.6 17.2 36.8 20.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </g>
        <g class="face face-alert">
          <path d="M29 16.6 C31.6 15.6 34.6 16.2 37 18.2" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>
          <circle cx="32" cy="20.8" r="1.9" fill="#fff"/>
          <circle cx="31.4" cy="20.9" r=".85" fill="#4161F2"/>
        </g>
      </g>
      <g class="art-sweat">
        <path d="M18 4c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z" fill="#8FD3FF" stroke="#2A5D9E" stroke-width="2.5"/>
        <path d="M15 15a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      </g>
      <g class="art-sparkles">
        <path class="spark spark-a" d="M17 15l2.2 5.4L25 23l-5.8 2.6L17 31l-2.2-5.4L9 23l5.8-2.6Z" fill="#FFC94D"/>
        <path class="spark spark-b" d="M105 8l1.6 4 4.4 2-4.4 2-1.6 4-1.6-4-4.4-2 4.4-2Z" fill="#8FE0B0"/>
        <path class="spark spark-c" d="M115 48l1.2 3 3.3 1.5-3.3 1.5-1.2 3-1.2-3-3.3-1.5 3.3-1.5Z" fill="#FFC94D"/>
      </g>
    </g>
  </svg>`;

  const CHARACTERS = {
    crab: { name: '小蟹', img: 'crab.svg', art: CRAB_SVG },
    whale: { name: '小鲸', img: 'whale.svg', art: WHALE_SVG },
  };

  const buddy = $('#buddy');
  if (!buddy) {
    window.SSHGuide = { say() {}, focus() {}, react() {}, setMood() {}, setBuddy() {}, setBusy() {}, refresh() {}, ensureVisible() {}, closeTask() {} };
    return;
  }

  const art = $('#buddy-art');
  const speechEl = $('#buddy-speech');
  const codeEl = $('#buddy-code');
  const actionEl = $('#buddy-action');
  const badgeEl = $('#buddy-badge');
  const bubble = $('.buddy-bubble', buddy);
  const spot = $('#spotlight');
  const guideEl = $('#task-card');
  const guideToggle = $('#guide-toggle');

  const state = {
    target: null,
    spotOn: true,
    spotOpts: { soft: false, pad: 4 },
    placement: 'auto',
    baseSpeech: '',
    baseMood: 'idle',
    fillHandler: null,
    busy: false,
    lastPos: null,
    nudgeActive: false,
    tempMoodActive: false,
    observedDock: null,
    metricsRaf: 0,
    timers: { mood: 0, badge: 0, nudge: 0, track: 0, spotTrack: 0, move: 0 },
  };

  function navHeight() {
    const nav = $('.nav');
    return nav ? Math.round(nav.getBoundingClientRect().height) : (isMobile() ? 60 : 70);
  }

  function overlap(a, b, margin = 0) {
    return a.x < b.x + b.w + margin && a.x + a.w > b.x - margin && a.y < b.y + b.h + margin && a.y + a.h > b.y - margin;
  }

  function setBuddy(type, opts = {}) {
    const key = type in CHARACTERS ? type : 'crab';
    const def = CHARACTERS[key];
    buddy.dataset.buddy = key;
    root.dataset.buddy = key;
    if (art) art.innerHTML = def.art;
    $$('[data-buddy-name]').forEach((el) => { el.textContent = def.name; });
    $$('[data-buddy-pick]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.buddyPick === key)));
    const coachImg = $('#coach-img');
    if (coachImg) { coachImg.src = def.img; coachImg.alt = `${def.name}向导`; }
    if (!opts.silent) react('wave');
    scheduleMetrics();
    if (state.target && state.target.isConnected) position(false);
  }

  function say(text, opts = {}) {
    const next = String(text || '').trim();
    state.baseSpeech = next;
    if (!state.nudgeActive) speechEl.textContent = next;
    const hasFill = typeof opts.onFill === 'function';
    state.fillHandler = hasFill ? opts.onFill : null;
    actionEl.hidden = !hasFill;
    actionEl.disabled = state.busy;
    if (hasFill) actionEl.textContent = opts.fillLabel || '帮我输入';
    else actionEl.textContent = '';
    const code = typeof opts.code === 'string' ? opts.code.trim() : '';
    codeEl.hidden = !code;
    codeEl.textContent = code;
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
    scheduleMetrics();
    updateArrowAndLook();
  }

  function setMood(mood) {
    state.baseMood = mood || 'idle';
    if (!state.tempMoodActive && !state.nudgeActive) buddy.dataset.mood = state.baseMood;
  }

  function setTempMood(mood, duration, after) {
    state.tempMoodActive = true;
    clearTimeout(state.timers.mood);
    buddy.dataset.mood = mood;
    state.timers.mood = setTimeout(() => {
      state.tempMoodActive = false;
      if (state.nudgeActive) buddy.dataset.mood = 'urge';
      else buddy.dataset.mood = state.baseMood;
      if (typeof after === 'function') after();
    }, reduced() ? Math.min(duration, 500) : duration);
  }

  function showBadge(text, tone) {
    if (!badgeEl) return;
    badgeEl.textContent = text;
    badgeEl.dataset.tone = tone;
    badgeEl.hidden = false;
    badgeEl.classList.remove('is-pop');
    void badgeEl.offsetWidth;
    badgeEl.classList.add('is-pop');
    clearTimeout(state.timers.badge);
    state.timers.badge = setTimeout(() => { badgeEl.hidden = true; }, reduced() ? 600 : 1500);
  }

  function clearBadge() {
    if (!badgeEl) return;
    clearTimeout(state.timers.badge);
    badgeEl.hidden = true;
  }

  function react(kind) {
    if (kind === 'error') {
      setTempMood('alert', 1700);
      showBadge('唔，检查一下输入', 'error');
    } else if (kind === 'success') {
      setTempMood('happy', 1600);
      showBadge('答对啦！', 'success');
    } else if (kind === 'celebrate') {
      setTempMood('happy', 4200);
      showBadge('通关啦！', 'success');
      burstConfetti();
    } else if (kind === 'wave') {
      setTempMood('wave', 1500);
    } else if (kind === 'jump') {
      buddy.classList.remove('is-hopping');
      void buddy.offsetWidth;
      buddy.classList.add('is-hopping');
      setTimeout(() => buddy.classList.remove('is-hopping'), 700);
    }
  }

  function burstConfetti() {
    if (reduced()) return;
    const anchor = state.target && state.target.isConnected ? state.target.getBoundingClientRect() : null;
    const cx = anchor ? anchor.left + anchor.width / 2 : window.innerWidth / 2;
    const cy = anchor ? anchor.top + Math.min(anchor.height / 2, 70) : window.innerHeight / 2;
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#F08B64', '#FFC94D', '#5B7CFF', '#4FC38A', '#FF8FB1'];
    for (let i = 0; i < 18; i += 1) {
      const piece = document.createElement('i');
      const angle = (Math.PI * 2 * i) / 18 + (i % 3) * 0.12;
      const dist = 80 + (i % 5) * 26;
      piece.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      piece.style.setProperty('--dy', `${Math.sin(angle) * dist - 34}px`);
      piece.style.setProperty('--rot', `${(i % 2 ? 1 : -1) * (120 + i * 17)}deg`);
      piece.style.setProperty('--delay', `${(i % 4) * 25}ms`);
      piece.style.background = colors[i % colors.length];
      layer.append(piece);
    }
    layer.style.left = `${cx}px`;
    layer.style.top = `${cy}px`;
    document.body.append(layer);
    setTimeout(() => layer.remove(), 1500);
  }

  function stopTrack() {
    if (trackRaf) cancelAnimationFrame(trackRaf);
    trackRaf = 0;
  }

  function pinTarget() {
    if (!state.target || !state.target.isConnected) return;
    if (!isMobile()) {
      buddy.classList.add('is-tracking');
      clearTimeout(state.timers.track);
      state.timers.track = setTimeout(() => buddy.classList.remove('is-tracking'), 160);
    }
    position(false);
    moveSpotlight(false);
  }

  // 目标在入场动画、字体回流或页面滚动中移动时，持续把高亮框钉在它身上
  function trackTarget() {
    stopTrack();
    const target = state.target;
    if (!target) return;
    const start = performance.now();
    let last = rectOf(target);
    let lastMove = start;
    const tick = () => {
      trackRaf = 0;
      if (state.target !== target || !target.isConnected) return;
      const rect = rectOf(target);
      const moved = Math.abs(rect.left - last.left) > 0.5 || Math.abs(rect.top - last.top) > 0.5 || Math.abs(rect.width - last.width) > 0.5 || Math.abs(rect.height - last.height) > 0.5;
      const now = performance.now();
      if (moved) {
        last = rect;
        lastMove = now;
        pinTarget();
      }
      const fontsReady = !document.fonts || document.fonts.status === 'loaded';
      if (now - start < 700 || now - lastMove < 420 || !fontsReady) trackRaf = requestAnimationFrame(tick);
    };
    trackRaf = requestAnimationFrame(tick);
  }

  function rectOf(el) {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function focus(target, opts = {}) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el || !el.isConnected) return;
    if (state.target && state.target !== el) state.target.classList.remove('is-guided');
    state.target = el;
    el.classList.add('is-guided');
    state.spotOn = opts.spotlight !== false;
    state.spotOpts = { soft: opts.soft ?? false, pad: opts.pad ?? 4 };
    state.placement = opts.placement || 'auto';
    if (opts.mood) setMood(opts.mood);
    if (typeof opts.say === 'string') say(opts.say, opts);
    buddy.classList.add('is-visible');
    if (opts.scroll !== false) ensureVisible(el, false);
    position(true);
    moveSpotlight(true);
    resetNudge(true);
    trackTarget();
  }

  function setBusy(flag) {
    state.busy = !!flag;
    buddy.classList.toggle('is-working', state.busy);
    actionEl.disabled = state.busy;
    if (state.busy) {
      resetNudge(false);
      if (!state.tempMoodActive) buddy.dataset.mood = 'think';
    } else {
      if (!state.tempMoodActive) buddy.dataset.mood = state.baseMood === 'think' ? 'point' : state.baseMood;
      resetNudge(true);
    }
    scheduleMetrics();
  }

  function hideSpotlight() {
    spot.classList.remove('is-on');
  }

  function moveSpotlight(animate) {
    if (!state.target || !state.target.isConnected || !state.spotOn) { hideSpotlight(); return; }
    const r = state.target.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.bottom < -16 || r.top > window.innerHeight + 16) { hideSpotlight(); return; }
    const pad = state.spotOpts.pad;
    const left = Math.max(2, r.left - pad);
    const top = Math.max(2, r.top - pad);
    const width = Math.min(window.innerWidth - 4, r.width + pad * 2);
    const height = Math.min(window.innerHeight - 4, r.height + pad * 2);
    let radius = 12;
    try { radius = Math.max(8, Math.min(24, (parseFloat(getComputedStyle(state.target).borderRadius) || 8) + pad)); } catch {}
    spot.style.width = `${Math.round(width)}px`;
    spot.style.height = `${Math.round(height)}px`;
    spot.style.borderRadius = `${radius}px`;
    spot.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    spot.dataset.soft = String(!!state.spotOpts.soft || isMobile());
    if (!animate) {
      spot.classList.add('is-tracking');
      clearTimeout(state.timers.spotTrack);
      state.timers.spotTrack = setTimeout(() => spot.classList.remove('is-tracking'), 140);
    }
    spot.classList.add('is-on');
  }

  function ensureVisible(el, force) {
    if (!el || !el.isConnected) return;
    if (isMobile() && (root.dataset.phase === 'terminal' || root.classList.contains('kb-open'))) return;
    const r = el.getBoundingClientRect();
    if (isMobile()) {
      const nav = navHeight();
      const safeTop = nav + 14;
      const b = buddy.getBoundingClientRect();
      const safeBottom = Math.min(window.innerHeight - 8, (b.height ? b.top : window.innerHeight - 132) - 14);
      if (safeBottom - safeTop < 120) return;
      if (r.top < safeTop + 4 || r.bottom > safeBottom - 4) {
        const targetY = safeTop + (safeBottom - safeTop) / 2;
        const delta = r.top + r.height / 2 - targetY;
        window.scrollBy({ top: delta, behavior: force || reduced() ? 'auto' : 'smooth' });
      }
      return;
    }
    const nav = navHeight();
    const safeTop = nav + 18;
    const safeBottom = window.innerHeight - 26;
    if (r.top < safeTop || r.bottom > safeBottom) {
      const targetY = safeTop + (safeBottom - safeTop) / 2;
      const delta = r.top + r.height / 2 - targetY;
      window.scrollBy({ top: delta, behavior: force || reduced() ? 'auto' : 'smooth' });
    }
  }

  function position(animate) {
    if (!state.target || !state.target.isConnected) return;
    if (isMobile()) {
      buddy.dataset.mode = 'mobile';
      buddy.style.transform = '';
      const demo = state.target.closest('.hero') ? $('.hero-demo') : null;
      const demoVisible = demo && demo.getBoundingClientRect().height > 10;
      if (state.target.closest('.hero') && !demoVisible) {
        const tr = state.target.getBoundingClientRect();
        const height = buddy.offsetHeight || 90;
        const y = Math.round(Math.min(window.innerHeight - height - 12, Math.max(navHeight() + 12, tr.bottom + 16)));
        buddy.style.bottom = 'auto';
        buddy.style.top = `${y}px`;
      } else {
        buddy.style.top = '';
        buddy.style.bottom = '';
      }
      scheduleMetrics();
    } else {
      buddy.style.top = '';
      buddy.style.bottom = '';
      positionDesktop(animate);
    }
    updateArrowAndLook();
  }

  function positionDesktop(animate) {
    buddy.dataset.mode = 'desktop';
    const w = Math.ceil(buddy.offsetWidth) || 340;
    const h = Math.ceil(buddy.offsetHeight) || 98;
    const tRect = state.target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const nav = navHeight();
    const padX = 16;
    const topLimit = nav + 10;
    const bottomLimit = vh - 12;
    const gap = 14;
    const tBox = { x: tRect.left, y: tRect.top, w: tRect.width, h: tRect.height };
    const g = $('.guide');
    let gBox = null;
    if (g && !g.contains(state.target)) {
      const gr = g.getBoundingClientRect();
      if (gr.width > 30 && gr.height > 30 && gr.bottom > nav && gr.top < vh) gBox = { x: gr.left, y: gr.top, w: gr.width, h: gr.height };
    }
    let demoBox = null;
    if (state.target.closest('.hero')) {
      const d = $('.hero-demo');
      if (d) {
        const dr = d.getBoundingClientRect();
        if (dr.top < vh && dr.bottom > 0) demoBox = { x: dr.left, y: dr.top, w: dr.width, h: dr.height };
      }
    }
    const raw = {
      'above-right': { x: tRect.right - w, y: tRect.top - h - gap },
      'above-left': { x: tRect.left, y: tRect.top - h - gap },
      'below-right': { x: tRect.right - w, y: tRect.bottom + gap },
      'below-left': { x: tRect.left, y: tRect.bottom + gap },
      right: { x: tRect.right + gap, y: tRect.top + tRect.height / 2 - h / 2 },
      left: { x: tRect.left - w - gap, y: tRect.top + tRect.height / 2 - h / 2 },
    };
    const orders = {
      auto: ['above-right', 'above-left', 'right', 'left', 'below-right', 'below-left'],
      right: ['right', 'above-right', 'below-left', 'left', 'above-left', 'below-right'],
      left: ['left', 'above-left', 'below-right', 'right', 'above-right', 'below-left'],
      above: ['above-right', 'above-left', 'right', 'left', 'below-right', 'below-left'],
      below: ['below-left', 'below-right', 'right', 'left', 'above-left', 'above-right'],
    };
    const order = orders[state.placement] || orders.auto;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
    let best = null;
    if (state.placement === 'lane' && vw >= 1200) {
      const app = $('#work');
      const appRect = app ? app.getBoundingClientRect() : null;
      const laneRight = appRect ? appRect.right - 18 : vw - 18;
      const laneTop = appRect ? Math.max(topLimit, appRect.top + 12) : topLimit;
      const laneBottom = appRect ? Math.min(bottomLimit - h, appRect.bottom - h - 12) : bottomLimit - h;
      const laneX = clamp(laneRight - w, padX, Math.max(padX, vw - w - padX));
      const laneY = clamp(tRect.top + tRect.height / 2 - h / 2, laneTop, Math.max(laneTop, laneBottom));
      best = { x: laneX, y: laneY };
    }
    if (!best) order.forEach((name, index) => {
      const r = raw[name];
      const cx = clamp(r.x, padX, Math.max(padX, vw - w - padX));
      const cy = clamp(r.y, topLimit, Math.max(topLimit, bottomLimit - h));
      const box = { x: cx, y: cy, w, h };
      let score = index * 5;
      if (overlap(box, tBox, 6)) score += 1000;
      if (gBox && overlap(box, gBox, 4)) score += 140;
      if (demoBox && overlap(box, demoBox, 4)) score += 180;
      if (cx !== r.x) score += 3;
      if (cy !== r.y) score += 3;
      if (!best || score < best.score) best = { score, x: cx, y: cy };
    });
    const x = Math.round(best.x);
    const y = Math.round(best.y);
    const moved = !state.lastPos || Math.hypot(x - state.lastPos.x, y - state.lastPos.y) > 16;
    if (animate && moved && !reduced()) {
      buddy.classList.remove('is-tracking');
      buddy.classList.add('is-moving');
      clearTimeout(state.timers.move);
      state.timers.move = setTimeout(() => buddy.classList.remove('is-moving'), 640);
    } else if (!animate) {
      buddy.classList.add('is-tracking');
      clearTimeout(state.timers.track);
      state.timers.track = setTimeout(() => buddy.classList.remove('is-tracking'), 150);
    }
    buddy.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    state.lastPos = { x, y, w, h };
  }

  function updateArrowAndLook() {
    const t = state.target;
    if (!t || !t.isConnected) { buddy.classList.remove('has-arrow'); return; }
    const tr = t.getBoundingClientRect();
    let ax;
    let ay;
    if (isMobile()) {
      const br = buddy.getBoundingClientRect();
      if (!br.width) return;
      ax = br.left + Math.min(br.width * 0.32, 120);
      ay = br.top + 8;
    } else {
      if (!state.lastPos) return;
      ax = state.lastPos.x + state.lastPos.w - 46;
      ay = state.lastPos.y + state.lastPos.h - 44;
    }
    const tx = tr.left + tr.width / 2;
    const ty = tr.top + tr.height / 2;
    const angle = Math.atan2(ty - ay, tx - ax) * 180 / Math.PI;
    buddy.style.setProperty('--arrow-rot', `${Math.round(angle)}deg`);
    const lx = Math.max(-2.4, Math.min(2.4, (tx - ax) / 90));
    const ly = Math.max(-1.6, Math.min(1.6, (ty - ay) / 110));
    buddy.style.setProperty('--look-x', lx.toFixed(2));
    buddy.style.setProperty('--look-y', ly.toFixed(2));
    buddy.classList.add('has-arrow');
  }

  function updateMobileMetrics() {
    state.metricsRaf = 0;
    if (!isMobile()) {
      root.style.removeProperty('--coach-space');
      root.style.removeProperty('--dock-h');
      return;
    }
    const dock = $('.terminal-dock');
    if (dock && dock !== state.observedDock) {
      if (state.observedDock) { try { resizeObserver.unobserve(state.observedDock); } catch {} }
      state.observedDock = dock;
      try { resizeObserver.observe(dock); } catch {}
    }
    const dockH = dock ? Math.round(dock.getBoundingClientRect().height) : 0;
    const buddyH = Math.round(buddy.getBoundingClientRect().height) || (dockH ? 104 : 88);
    root.style.setProperty('--dock-h', `${dockH}px`);
    root.style.setProperty('--coach-space', `${Math.round(dockH + buddyH + 18)}px`);
    if (root.dataset.phase === 'terminal' && dock) {
      buddy.style.setProperty('--buddy-bottom', `calc(var(--kb-gap, 0px) + ${dockH}px + 8px)`);
    } else {
      buddy.style.setProperty('--buddy-bottom', 'calc(var(--kb-gap, 0px) + 12px + env(safe-area-inset-bottom, 0px))');
    }
  }

  function scheduleMetrics() {
    if (state.metricsRaf) return;
    state.metricsRaf = requestAnimationFrame(() => {
      updateMobileMetrics();
      if (state.target && state.target.isConnected) {
        if (isMobile()) moveSpotlight(false);
        updateArrowAndLook();
      }
    });
  }

  function resetNudge(arm) {
    if (state.nudgeActive) endNudge();
    clearTimeout(state.timers.nudge);
    if (!arm || state.busy) return;
    state.timers.nudge = setTimeout(startNudge, reduced() ? 26000 : 12000);
  }

  function startNudge() {
    const reader = $('#reader');
    if (state.busy || state.nudgeActive || !state.target || !state.target.isConnected || (reader && reader.open)) return;
    if (root.dataset.phase === 'terminal' && !state.target.closest('.terminal-app')) return;
    state.nudgeActive = true;
    const isEntry = !!state.target.querySelector('input, textarea') || state.target.matches('input, textarea');
    speechEl.textContent = isEntry ? '输入后按回车就行，我在这儿陪着你～' : '点一下高亮的地方就行，不急～';
    if (!state.tempMoodActive) buddy.dataset.mood = 'urge';
    bubble.classList.add('is-nudging');
    scheduleMetrics();
    state.timers.nudge = setTimeout(() => endNudge(), 5200);
  }

  function endNudge() {
    if (!state.nudgeActive) return;
    state.nudgeActive = false;
    clearTimeout(state.timers.nudge);
    bubble.classList.remove('is-nudging');
    if (!state.tempMoodActive) buddy.dataset.mood = state.baseMood;
    if (speechEl.textContent !== state.baseSpeech) speechEl.textContent = state.baseSpeech;
    scheduleMetrics();
  }

  function editingText() {
    const active = document.activeElement;
    return !!active && ((active.matches && active.matches('input, textarea, select')) || active.isContentEditable);
  }

  function scrollOutputEnd() {
    if (!isMobile() || root.dataset.phase !== 'terminal') return;
    const content = $('.terminal-content');
    if (content) content.scrollTop = content.scrollHeight;
  }

  function syncViewport() {
    const vv = window.visualViewport;
    const height = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    const gap = Math.max(0, Math.round(window.innerHeight - (top + height)));
    const focused = editingText();
    const wasKeyboard = root.classList.contains('kb-open');
    if (!isMobile()) baseViewportHeight = height;
    else if (!focused && !wasKeyboard) baseViewportHeight = height;
    const shrunk = height < baseViewportHeight * 0.72;
    const keyboard = isMobile() && (gap > 70 || (focused && shrunk));
    root.style.setProperty('--vvh', `${Math.round(height)}px`);
    root.style.setProperty('--vv-top', `${Math.round(top)}px`);
    root.style.setProperty('--kb-gap', `${gap}px`);
    root.classList.toggle('kb-open', keyboard);
    if (keyboard !== wasKeyboard) {
      requestAnimationFrame(() => requestAnimationFrame(scrollOutputEnd));
    }
    scheduleMetrics();
  }

  function refresh() {
    syncViewport();
    if (state.target && state.target.isConnected) {
      pinTarget();
      ensureVisible(state.target, false);
    }
    scheduleMetrics();
  }

  function setTaskOpen(open) {
    if (!guideEl) return;
    guideEl.classList.toggle('is-open', open);
    if (guideToggle) {
      guideToggle.setAttribute('aria-expanded', String(open));
      guideToggle.textContent = open ? '收起提示' : '展开提示';
    }
    scheduleMetrics();
  }

  let resizeObserver = null;
  let baseViewportHeight = window.innerHeight;
  let trackRaf = 0;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => scheduleMetrics());
    try { resizeObserver.observe(buddy); } catch {}
  }

  actionEl.addEventListener('click', () => {
    if (state.busy || !state.fillHandler) return;
    state.fillHandler();
  });

  if (guideToggle) guideToggle.addEventListener('click', () => setTaskOpen(!guideEl.classList.contains('is-open')));
  $$('[data-buddy-pick]').forEach((btn) => btn.addEventListener('click', () => setBuddy(btn.dataset.buddyPick)));

  document.addEventListener('pointerdown', (event) => {
    if (isMobile() && guideEl && guideEl.classList.contains('is-open') && !guideEl.contains(event.target)) setTaskOpen(false);
    resetNudge(true);
  }, { passive: true });
  document.addEventListener('keydown', () => resetNudge(true));
  document.addEventListener('input', () => resetNudge(true));
  document.addEventListener('focusin', (event) => {
    resetNudge(true);
    const settle = () => {
      syncViewport();
      if (isMobile() && event.target && event.target.isConnected && !event.target.closest('.buddy, .guide')) {
        if (root.dataset.phase === 'terminal') scrollOutputEnd();
        else ensureVisible(event.target, false);
      }
      scheduleMetrics();
    };
    setTimeout(settle, 260);
    if (isMobile()) setTimeout(settle, 520);
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => { syncViewport(); scheduleMetrics(); }, 220);
  });

  let scrollRaf = 0;
  window.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      pinTarget();
    });
  }, { passive: true });
  // iOS 惯性滚动时 scroll 事件可能延迟，用逐帧跟踪兜底
  ['touchstart', 'touchend'].forEach((type) => window.addEventListener(type, () => { if (isMobile()) trackTarget(); }, { passive: true }));

  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', () => setTimeout(refresh, 220));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      syncViewport();
      if (root.dataset.phase === 'terminal' && isMobile()) {
        if (editingText()) scrollOutputEnd();
      } else if (state.target && state.target.isConnected) {
        if (!root.classList.contains('kb-open')) ensureVisible(state.target, true);
        pinTarget();
      }
    });
    window.visualViewport.addEventListener('scroll', () => { syncViewport(); });
  }
  if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', () => { setTaskOpen(false); refresh(); });

  const initial = new URLSearchParams(window.location.search).get('guide');
  setBuddy(initial === 'whale' ? 'whale' : 'crab', { silent: true });
  buddy.dataset.mode = isMobile() ? 'mobile' : 'desktop';
  syncViewport();
  setTaskOpen(false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (state.target && state.target.isConnected) pinTarget();
    });
  }

  window.SSHGuide = {
    say,
    focus,
    react,
    setMood,
    setBuddy,
    setBusy,
    refresh,
    ensureVisible,
    clearBadge,
    closeTask: () => setTaskOpen(false),
    isMobile,
    reduced,
    get target() { return state.target; },
  };
})();
