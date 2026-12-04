/**
 * SKYLINE ATC – Airport Runway Game Engine & Renderer
 */

(() => {
  const homeScreen = document.getElementById('home-screen');
  const gameScreen = document.getElementById('game-screen');
  const homeCanvas = document.getElementById('home-canvas');
  const gameCanvas = document.getElementById('game-canvas');

  const homeSoundBtn = document.getElementById('home-sound-btn');
  const gameSoundBtn = document.getElementById('game-sound-btn');
  const homeBestEl = document.getElementById('home-best');

  const hudScore = document.getElementById('hud-score');
  const hudWave = document.getElementById('hud-wave');
  const hudHandled = document.getElementById('hud-handled');
  const hudLives = document.getElementById('hud-lives');
  const alertBanner = document.getElementById('alert-banner');
  const selectedText = document.getElementById('selected-plane-text');

  const btnLandL = document.getElementById('btn-land-09l');
  const btnLandR = document.getElementById('btn-land-09r');
  const btnTakeoff = document.getElementById('btn-takeoff');
  const btnHold = document.getElementById('btn-go-around');
  const btnPause = document.getElementById('btn-pause');

  const AIRCRAFT_TYPES = [
    { key: 'prop', name: 'Cessna Prop', heavy: false, color: '#fde047', size: 0.85, points: 100, speed: 1.0 },
    { key: 'regional', name: 'Regional Jet', heavy: false, color: '#38bdf8', size: 1.0, points: 140, speed: 1.1 },
    { key: 'airliner', name: 'Sky Airliner', heavy: true, color: '#f8fafc', size: 1.2, points: 180, speed: 1.0 },
    { key: 'jumbo', name: 'Jumbo 747', heavy: true, color: '#fb7185', size: 1.4, points: 250, speed: 0.9 },
  ];

  let screen = 'home';
  let paused = false;
  let highScore = parseInt(localStorage.getItem('skyline_atc_best') || '0', 10) || 0;
  let alertTimer = null;
  let nextPlaneId = 101;
  let time = 0;

  const state = {
    score: 0,
    wave: 1,
    handled: 0,
    lives: 3,
    spawnTimer: 1.2,
    planes: [],
    popups: [],
    selectedId: null,
    runways: [
      { id: '09L', heavy: false, occupiedBy: null, yRatio: 0.36 },
      { id: '09R', heavy: true, occupiedBy: null, yRatio: 0.64 },
    ],
  };

  /* ==================== HELPERS ==================== */
  function resizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  function showAlert(msg, danger = false) {
    alertBanner.textContent = msg;
    alertBanner.className = `alert-banner ${danger ? 'danger' : ''}`;
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => alertBanner.classList.add('hidden'), 2300);
  }

  function syncSoundUI() {
    homeSoundBtn.textContent = atcSound.enabled ? '🔊 SFX: ON' : '🔇 SFX: OFF';
    gameSoundBtn.textContent = atcSound.enabled ? '🔊' : '🔇';
  }

  function updateHUD() {
    hudScore.textContent = state.score;
    hudWave.textContent = state.wave;
    hudHandled.textContent = state.handled;
    hudLives.textContent = '❤️'.repeat(Math.max(0, state.lives)) + '🖤'.repeat(Math.max(0, 3 - state.lives));

    const sel = state.planes.find((p) => p.id === state.selectedId);
    if (!sel) {
      selectedText.textContent = 'Click any plane to command';
      btnLandL.disabled = true;
      btnLandR.disabled = true;
      btnTakeoff.disabled = true;
      btnHold.disabled = true;
      return;
    }

    const heavyTag = sel.heavy ? ' [HEAVY]' : ' [LIGHT]';
    selectedText.textContent = `FL-${sel.id} ${sel.name}${heavyTag} (${sel.mode.toUpperCase()})`;

    const isArriving = sel.mode === 'approaching';
    const isDeparting = sel.mode === 'holdshort';

    btnLandL.disabled = !isArriving || sel.heavy || state.runways[0].occupiedBy !== null;
    btnLandR.disabled = !isArriving || state.runways[1].occupiedBy !== null;
    btnTakeoff.disabled = !isDeparting;
    btnHold.disabled = !isArriving;
  }

  /* ==================== GAME FLOW ==================== */
  function startNewShift() {
    state.score = 0;
    state.wave = 1;
    state.handled = 0;
    state.lives = 3;
    state.spawnTimer = 0.8;
    state.planes = [];
    state.popups = [];
    state.selectedId = null;
    state.runways.forEach((r) => (r.occupiedBy = null));
    paused = false;
    btnPause.textContent = '⏸ Pause';
    document.getElementById('modal-gameover').classList.add('hidden');
    spawnPlane('approaching');
    spawnPlane('holdshort');
    updateHUD();
  }

  function spawnPlane(forceMode = null) {
    const isDep = forceMode ? forceMode === 'holdshort' : Math.random() < 0.38;
    const waitingDeps = state.planes.filter((p) => p.mode === 'holdshort').length;
    if (isDep && waitingDeps >= 3) return spawnPlane('approaching');

    const tpl = AIRCRAFT_TYPES[Math.floor(Math.random() * AIRCRAFT_TYPES.length)];
    const id = nextPlaneId++;

    if (isDep) {
      state.planes.push({
        id,
        ...tpl,
        mode: 'holdshort', // holdshort -> takeoff -> done
        xNorm: 0.25 + waitingDeps * 0.08,
        yNorm: 0.84,
        angle: -Math.PI / 2,
        fuel: 100,
        maxFuel: 100,
        targetRunway: null,
        progress: 0,
      });
    } else {
      const slot = state.planes.filter((p) => p.mode === 'approaching').length;
      state.planes.push({
        id,
        ...tpl,
        mode: 'approaching', // approaching -> landing -> done
        xNorm: 0.12,
        yNorm: 0.16 + (slot % 3) * 0.14,
        angle: 0,
        fuel: Math.max(14, 24 - state.wave * 1.2),
        maxFuel: Math.max(14, 24 - state.wave * 1.2),
        targetRunway: null,
        progress: 0,
      });
    }

    if (!state.selectedId) {
      state.selectedId = id;
    }
    updateHUD();
  }

  function commandLand(runwayIdx) {
    const plane = state.planes.find((p) => p.id === state.selectedId);
    if (!plane || plane.mode !== 'approaching') return;

    const rwy = state.runways[runwayIdx];
    if (plane.heavy && !rwy.heavy) {
      atcSound.alarm();
      showAlert(`FL-${plane.id} is HEAVY! Must use Runway 09R!`, true);
      return;
    }
    if (rwy.occupiedBy !== null) {
      atcSound.alarm();
      showAlert(`Runway ${rwy.id} is OCCUPIED!`, true);
      return;
    }

    atcSound.radio();
    rwy.occupiedBy = plane.id;
    plane.mode = 'landing';
    plane.targetRunway = runwayIdx;
    plane.progress = 0;
    selectNextUrgent();
    updateHUD();
  }

  function commandTakeoff() {
    const plane = state.planes.find((p) => p.id === state.selectedId);
    if (!plane || plane.mode !== 'holdshort') return;

    // Pick eligible open runway (prefer 09L for light, 09R for heavy)
    let rwyIdx = plane.heavy ? 1 : 0;
    if (state.runways[rwyIdx].occupiedBy !== null) {
      if (!plane.heavy && state.runways[1].occupiedBy === null) {
        rwyIdx = 1;
      } else {
        atcSound.alarm();
        showAlert('No eligible runway clear for takeoff!', true);
        return;
      }
    }

    atcSound.takeoff();
    state.runways[rwyIdx].occupiedBy = plane.id;
    plane.mode = 'takeoff';
    plane.targetRunway = rwyIdx;
    plane.progress = 0;
    selectNextUrgent();
    updateHUD();
  }

  function commandHold() {
    const plane = state.planes.find((p) => p.id === state.selectedId);
    if (!plane || plane.mode !== 'approaching') return;
    atcSound.radio();
    plane.fuel = Math.min(plane.maxFuel, plane.fuel + 6);
    showAlert(`FL-${plane.id} executing holding pattern (+fuel)`);
    updateHUD();
  }

  function selectNextUrgent() {
    const active = state.planes.filter((p) => p.mode === 'approaching' || p.mode === 'holdshort');
    if (active.length === 0) {
      state.selectedId = null;
      return;
    }
    active.sort((a, b) => a.fuel - b.fuel);
    state.selectedId = active[0].id;
  }

  function loseLife(reason) {
    state.lives -= 1;
    atcSound.alarm();
    showAlert(reason, true);
    updateHUD();

    if (state.lives <= 0) {
      paused = true;
      if (state.score > highScore) {
        highScore = state.score;
        localStorage.setItem('skyline_atc_best', String(highScore));
        homeBestEl.textContent = highScore;
      }
      document.getElementById('go-reason').textContent = reason;
      document.getElementById('go-score').textContent = state.score;
      document.getElementById('go-handled').textContent = state.handled;
      document.getElementById('go-wave').textContent = state.wave;
      document.getElementById('modal-gameover').classList.remove('hidden');
    }
  }

  /* ==================== SIMULATION UPDATE ==================== */
  function updateGame(dt) {
    if (paused) return;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPlane();
      state.spawnTimer = Math.max(1.7, 4.2 - state.wave * 0.28);
    }

    const { w, h } = gameCanvas.getBoundingClientRect();

    for (let i = state.planes.length - 1; i >= 0; i--) {
      const p = state.planes[i];

      if (p.mode === 'approaching') {
        p.fuel -= dt;
        // Gentle holding orbit bob
        p.xNorm = 0.14 + Math.sin(time * 1.4 + p.id) * 0.03;
        if (p.fuel <= 0) {
          state.planes.splice(i, 1);
          if (state.selectedId === p.id) selectNextUrgent();
          loseLife(`FL-${p.id} ran out of fuel!`);
        }
      } else if (p.mode === 'landing') {
        p.progress += dt * 0.55 * p.speed;
        const rwy = state.runways[p.targetRunway];
        p.xNorm = 0.24 + p.progress * 0.68;
        p.yNorm = rwy.yRatio;
        p.angle = 0;

        if (p.progress >= 1) {
          rwy.occupiedBy = null;
          state.planes.splice(i, 1);
          state.score += p.points;
          state.handled += 1;
          state.wave = 1 + Math.floor(state.handled / 6);
          atcSound.landed();
          state.popups.push({ x: w * 0.8, y: h * rwy.yRatio - 20, text: `+${p.points}`, alpha: 1 });
          updateHUD();
        }
      } else if (p.mode === 'takeoff') {
        p.progress += dt * 0.62 * p.speed;
        const rwy = state.runways[p.targetRunway];
        p.xNorm = 0.34 + p.progress * 0.72;
        p.yNorm = rwy.yRatio;
        p.angle = 0;

        if (p.progress >= 1) {
          rwy.occupiedBy = null;
          state.planes.splice(i, 1);
          state.score += p.points;
          state.handled += 1;
          state.wave = 1 + Math.floor(state.handled / 6);
          atcSound.landed();
          state.popups.push({ x: w * 0.85, y: h * rwy.yRatio - 20, text: `+${p.points}`, alpha: 1 });
          updateHUD();
        }
      }
    }

    state.popups = state.popups.filter((pop) => {
      pop.y -= dt * 32;
      pop.alpha -= dt * 1.1;
      return pop.alpha > 0;
    });
  }

  /* ==================== RENDERING ==================== */
  function drawAirportBase(ctx, w, h) {
    // Lush airfield grass
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 0, w, h);

    // Subtle grass stripes
    ctx.fillStyle = 'rgba(22, 163, 74, 0.18)';
    for (let x = 0; x < w; x += 64) {
      ctx.fillRect(x, 0, 32, h);
    }

    // Taxiway apron at bottom
    ctx.fillStyle = '#64748b';
    ctx.fillRect(w * 0.18, h * 0.78, w * 0.64, h * 0.14);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.84);
    ctx.lineTo(w * 0.8, h * 0.84);
    ctx.stroke();

    // Terminal building
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.fillRect(w * 0.52, h * 0.84, w * 0.24, h * 0.12);
    ctx.strokeRect(w * 0.52, h * 0.84, w * 0.24, h * 0.12);

    // Control Tower with rotating radar
    const tx = w * 0.84;
    const ty = h * 0.86;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(tx, ty, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(time * 2.5);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawRunway(ctx, w, h, rwy) {
    const rx = rwy.heavy ? w * 0.24 : w * 0.30;
    const rw = rwy.heavy ? w * 0.68 : w * 0.56;
    const ry = h * rwy.yRatio - 34;
    const rh = 68;

    // Asphalt
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);

    // Threshold piano keys
    ctx.fillStyle = '#f8fafc';
    for (let k = 8; k < rh - 8; k += 12) {
      ctx.fillRect(rx + 8, ry + k, 18, 6);
    }

    // Centerline dashes
    ctx.save();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.setLineDash([20, 16]);
    ctx.beginPath();
    ctx.moveTo(rx + 40, ry + rh / 2);
    ctx.lineTo(rx + rw - 16, ry + rh / 2);
    ctx.stroke();
    ctx.restore();

    // Runway ID & Status
    ctx.fillStyle = rwy.occupiedBy ? '#fca5a5' : '#86efac';
    ctx.font = '900 14px Fredoka, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${rwy.id} ${rwy.heavy ? '(HEAVY)' : '(SHORT)'} • ${rwy.occupiedBy ? 'OCCUPIED' : 'CLEAR'}`,
      rx + 36,
      ry - 8
    );
  }

  function drawPlane(ctx, p, x, y, isSelected) {
    ctx.save();
    ctx.translate(x, y);

    if (isSelected) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 28 * p.size, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(p.angle);
    ctx.scale(p.size, p.size);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(4, 10, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.lineTo(8, 0);
    ctx.lineTo(-4, 22);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fuselage
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tail
    ctx.beginPath();
    ctx.moveTo(-16, -9);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Label & Fuel Bar
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 11px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`FL-${p.id}${p.heavy ? ' ★' : ''}`, 0, -26 * p.size);

    if (p.mode === 'approaching') {
      const pct = Math.max(0, p.fuel / p.maxFuel);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-18, 22 * p.size, 36, 6);
      ctx.fillStyle = pct > 0.4 ? '#22c55e' : pct > 0.2 ? '#facc15' : '#ef4444';
      ctx.fillRect(-17, 22 * p.size + 1, 34 * pct, 4);
    }

    ctx.restore();
  }

  function renderHome(dt) {
    const { ctx, w, h } = resizeCanvas(homeCanvas);
    drawAirportBase(ctx, w, h);
    state.runways.forEach((r) => drawRunway(ctx, w, h, r));

    const demoX = ((time * 0.16) % 1.2 - 0.1) * w;
    drawPlane(ctx, AIRCRAFT_TYPES[2], demoX, h * 0.36, false);
    drawPlane(ctx, AIRCRAFT_TYPES[3], ((time * 0.11 + 0.5) % 1.2 - 0.1) * w, h * 0.64, false);
  }

  function renderGame() {
    const { ctx, w, h } = resizeCanvas(gameCanvas);
    drawAirportBase(ctx, w, h);
    state.runways.forEach((r) => drawRunway(ctx, w, h, r));

    for (const p of state.planes) {
      drawPlane(ctx, p, p.xNorm * w, p.yNorm * h, p.id === state.selectedId);
    }

    for (const pop of state.popups) {
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.font = '900 18px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  /* ==================== EVENTS & LOOP ==================== */
  gameCanvas.addEventListener('click', (e) => {
    const rect = gameCanvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    for (const p of state.planes) {
      const px = p.xNorm * rect.width;
      const py = p.yNorm * rect.height;
      if (Math.hypot(cx - px, cy - py) < 34) {
        atcSound.click();
        state.selectedId = p.id;
        updateHUD();
        return;
      }
    }
  });

  document.getElementById('btn-play').addEventListener('click', () => {
    atcSound.click();
    screen = 'game';
    homeScreen.classList.remove('active');
    gameScreen.classList.add('active');
    startNewShift();
  });

  document.getElementById('btn-home').addEventListener('click', () => {
    atcSound.click();
    screen = 'home';
    gameScreen.classList.remove('active');
    homeScreen.classList.add('active');
  });

  document.getElementById('btn-how').addEventListener('click', () => {
    atcSound.click();
    document.getElementById('modal-how').classList.remove('hidden');
  });

  document.getElementById('btn-game-how').addEventListener('click', () => {
    atcSound.click();
    document.getElementById('modal-how').classList.remove('hidden');
  });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      atcSound.click();
      document.getElementById(el.dataset.close).classList.add('hidden');
    });
  });

  [homeSoundBtn, gameSoundBtn].forEach((b) => {
    b.addEventListener('click', () => {
      atcSound.toggle();
      syncSoundUI();
      atcSound.click();
    });
  });

  btnPause.addEventListener('click', () => {
    atcSound.click();
    paused = !paused;
    btnPause.textContent = paused ? '▶ Resume' : '⏸ Pause';
  });

  btnLandL.addEventListener('click', () => commandLand(0));
  btnLandR.addEventListener('click', () => commandLand(1));
  btnTakeoff.addEventListener('click', commandTakeoff);
  btnHold.addEventListener('click', commandHold);

  document.getElementById('btn-retry').addEventListener('click', () => {
    atcSound.click();
    startNewShift();
  });

  document.getElementById('btn-go-home').addEventListener('click', () => {
    atcSound.click();
    document.getElementById('modal-gameover').classList.add('hidden');
    screen = 'home';
    gameScreen.classList.remove('active');
    homeScreen.classList.add('active');
  });

  homeBestEl.textContent = highScore;
  syncSoundUI();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    if (screen === 'home') {
      renderHome(dt);
    } else {
      updateGame(dt);
      renderGame();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();