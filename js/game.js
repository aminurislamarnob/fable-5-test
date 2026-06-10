/* Tiny Racers — game engine. Top-down 3-lane road, no losing, lots of stars. */
const Game = (() => {
  // ----- logical canvas size (scaled to fit via CSS + dpr) -----
  const W = 480, H = 720;
  const LANES = 3;
  const ROAD_W = 320;
  const ROAD_X = (W - ROAD_W) / 2;
  const LANE_W = ROAD_W / LANES;
  const PLAYER_Y = H - 170;
  const GOAL_DISTANCE = 5200;       // ~60s of driving
  const BASE_SPEED = 240;           // px/sec scroll
  const BOOST_SPEED = 420;

  const CARS = [
    { body: "#ff4d4d", driver: "🐱", name: "Kitty" },
    { body: "#4fa8ff", driver: "🐶", name: "Puppy" },
    { body: "#4cd964", driver: "🐸", name: "Froggy" },
    { body: "#ffd60a", driver: "🐤", name: "Chick" },
    { body: "#ff8fd1", driver: "🐰", name: "Bunny" },
    { body: "#b08fff", driver: "🐼", name: "Panda" },
    { body: "#ff9f1c", driver: "🦊", name: "Foxy" },
    { body: "#39d0c3", driver: "🐨", name: "Koala" },
  ];

  const TRACKS = [
    {
      name: "Sunny Meadow", emoji: "🌳",
      grass: "#7ec850", grassDark: "#6cb340", road: "#9a9aa8", line: "#ffffff",
      scenery: ["🌳", "🌼", "🌷", "🍄", "🦋"], night: false,
    },
    {
      name: "Happy Beach", emoji: "🏖️",
      grass: "#f7d794", grassDark: "#eccb7f", road: "#b0a79b", line: "#fff7e0",
      scenery: ["🌴", "🐚", "⛱️", "🦀", "🌺"], night: false,
    },
    {
      name: "Starry Night", emoji: "🌙",
      grass: "#27355c", grassDark: "#1f2b4d", road: "#4a4a5e", line: "#ffe97a",
      scenery: ["🌙", "⭐", "🦉", "🏠", "✨"], night: true,
    },
  ];

  // ----- state -----
  let canvas, ctx;
  let car = CARS[0], track = TRACKS[0];
  let running = false, paused = false, finishing = false;
  let lastTime = 0, rafId = 0;

  let player;        // { lane, x, targetX, tilt }
  let items;         // stars / balloons / friendly cars
  let scenery;       // roadside emoji
  let particles;     // sparkles, hearts, confetti bits
  let trail;         // boost rainbow trail points
  let dashOffset, distance, stars, spawnTimer, sceneryTimer;
  let boosting = false;
  let countdownT = 0;     // >0 means in "ready set go"
  let finishLineY = null; // y of finish line once spawned
  let bumpFlash = 0;

  let hooks = {};    // { onStar(n), onProgress(p), onFinish(stars), onCountdown(n|"GO") }

  function laneX(lane) { return ROAD_X + LANE_W * (lane + 0.5); }

  function reset() {
    player = { lane: 1, x: laneX(1), targetX: laneX(1), tilt: 0 };
    items = [];
    scenery = [];
    particles = [];
    trail = [];
    dashOffset = 0;
    distance = 0;
    stars = 0;
    spawnTimer = 0.5;
    sceneryTimer = 0;
    boosting = false;
    finishing = false;
    finishLineY = null;
    bumpFlash = 0;
    // pre-fill roadside scenery
    for (let y = 0; y < H; y += 90) spawnScenery(y);
  }

  // ----- public control -----
  function init(canvasEl) {
    canvas = canvasEl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // tap left/right half of the road to steer
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      steer(x < 0.5 ? -1 : 1);
    });
  }

  function start(carIdx, trackIdx, callbacks) {
    car = CARS[carIdx] || CARS[0];
    track = TRACKS[trackIdx] || TRACKS[0];
    hooks = callbacks || {};
    reset();
    running = true;
    paused = false;
    countdownT = 3.999;
    lastTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    Sounds.engineStop();
  }

  function pause(p) {
    if (!running) return;
    paused = p;
    if (p) {
      Sounds.engineStop();
    } else {
      lastTime = performance.now();
      if (countdownT <= 0) Sounds.engineStart();
    }
  }

  function steer(dir) {
    if (!running || paused || countdownT > 0) return;
    const next = Math.min(LANES - 1, Math.max(0, player.lane + dir));
    if (next !== player.lane) {
      player.lane = next;
      player.targetX = laneX(next);
      Sounds.click();
    }
  }

  function setBoost(b) {
    if (b && !boosting && running && !paused && countdownT <= 0) Sounds.boost();
    boosting = b;
  }

  // ----- spawning -----
  function spawnScenery(y = -60) {
    const e = track.scenery[(Math.random() * track.scenery.length) | 0];
    const left = Math.random() < 0.5;
    scenery.push({
      emoji: e,
      x: left ? 12 + Math.random() * (ROAD_X - 60) : ROAD_X + ROAD_W + 8 + Math.random() * (W - ROAD_X - ROAD_W - 60),
      y,
      size: 30 + Math.random() * 22,
    });
  }

  function spawnItem() {
    const lane = (Math.random() * LANES) | 0;
    // keep spawn lane clear of recent items so things never feel crowded
    if (items.some((it) => it.lane === lane && it.y < 140)) return;
    const r = Math.random();
    if (r < 0.55) {
      items.push({ type: "star", lane, y: -60, wob: Math.random() * 6.28 });
    } else if (r < 0.75) {
      items.push({
        type: "balloon", lane, y: -60, wob: Math.random() * 6.28,
        color: ["#ff4d6d", "#4fa8ff", "#ffd60a", "#4cd964", "#b08fff"][(Math.random() * 5) | 0],
      });
    } else {
      const c = CARS[(Math.random() * CARS.length) | 0];
      items.push({ type: "car", lane, y: -90, body: c.body, driver: c.driver, bumped: 0, spin: 0, vx: 0 });
    }
  }

  // ----- particles -----
  function burst(x, y, kind) {
    const colors = kind === "heart"
      ? ["#ff4d6d", "#ff8fb1"]
      : ["#ffd60a", "#fff3a0", "#ffffff", "#ffb700"];
    const n = kind === "confetti" ? 26 : 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        life: 0.7 + Math.random() * 0.5,
        t: 0,
        size: 4 + Math.random() * 6,
        color: kind === "confetti"
          ? `hsl(${(Math.random() * 360) | 0} 90% 60%)`
          : colors[(Math.random() * colors.length) | 0],
        kind,
      });
    }
  }

  // ----- update -----
  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (paused) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
  }

  function update(dt) {
    // countdown phase: world frozen, big numbers handled by UI hook
    if (countdownT > 0) {
      const before = Math.ceil(countdownT);
      countdownT -= dt;
      const after = Math.ceil(Math.max(0, countdownT));
      if (after !== before && hooks.onCountdown) {
        if (after >= 1) { hooks.onCountdown(after); Sounds.countBeep(false); }
      }
      if (countdownT <= 0) {
        if (hooks.onCountdown) hooks.onCountdown("GO");
        Sounds.countBeep(true);
        Sounds.engineStart();
      }
      return;
    }

    const speed = boosting ? BOOST_SPEED : BASE_SPEED;
    Sounds.engineSpeed(boosting ? 1 : 0.45);
    dashOffset = (dashOffset + speed * dt) % 80;

    if (!finishing) {
      distance += speed * dt;
      if (hooks.onProgress) hooks.onProgress(Math.min(1, distance / GOAL_DISTANCE));
      if (distance >= GOAL_DISTANCE && finishLineY === null) finishLineY = -80;
    }

    // finish line approaches
    if (finishLineY !== null) {
      finishLineY += speed * dt;
      if (finishLineY > PLAYER_Y && !finishing) {
        finishing = true;
        burst(player.x, PLAYER_Y, "confetti");
        burst(player.x, PLAYER_Y - 80, "confetti");
        Sounds.engineStop();
        Sounds.fanfare();
        const earned = stars;
        setTimeout(() => { if (hooks.onFinish) hooks.onFinish(earned); }, 1400);
      }
    }

    // player glide toward lane + playful tilt
    const dx = player.targetX - player.x;
    player.x += dx * Math.min(1, dt * 10);
    player.tilt = Math.max(-0.25, Math.min(0.25, dx * 0.004));

    // boost trail
    if (boosting) {
      trail.push({ x: player.x, y: PLAYER_Y + 40, t: 0 });
    }
    for (const p of trail) p.t += dt;
    trail = trail.filter((p) => p.t < 0.4);

    // spawn things (not once the finish line is on its way)
    if (finishLineY === null) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnItem();
        spawnTimer = 0.55 + Math.random() * 0.45;
      }
    }
    sceneryTimer -= dt;
    if (sceneryTimer <= 0) {
      spawnScenery();
      sceneryTimer = 0.35;
    }

    // move scenery
    for (const s of scenery) s.y += speed * dt;
    scenery = scenery.filter((s) => s.y < H + 60);

    // move + collide items
    for (const it of items) {
      if (it.type === "car") {
        if (it.bumped > 0) {
          it.bumped += dt;
          it.y -= 520 * dt;             // zooms away ahead
          it.x = (it.x || laneX(it.lane)) + it.vx * dt;
          it.spin += dt * 9;
        } else {
          it.y += speed * 0.45 * dt;    // slower than player => drifts down
        }
      } else {
        it.y += speed * dt;
        it.wob += dt * 4;
      }

      // collision with player (generous, forgiving box)
      if (!finishing && it.y > PLAYER_Y - 70 && it.y < PLAYER_Y + 55 && !it.hit) {
        const ix = it.type === "car" && it.bumped ? it.x : laneX(it.lane);
        if (Math.abs(ix - player.x) < 60) {
          if (it.type === "star") {
            it.hit = true;
            stars++;
            Sounds.star();
            burst(ix, it.y, "spark");
            if (hooks.onStar) hooks.onStar(stars);
          } else if (it.type === "balloon") {
            it.hit = true;
            stars++;
            Sounds.pop();
            burst(ix, it.y, "confetti");
            if (hooks.onStar) hooks.onStar(stars);
          } else if (it.type === "car" && !it.bumped) {
            // friendly bump: the other car giggles and zooms off — never a crash
            it.bumped = 0.0001;
            it.x = laneX(it.lane);
            it.vx = (player.x >= it.x ? -1 : 1) * 140;
            bumpFlash = 0.25;
            Sounds.boop();
            Sounds.horn();
            burst(ix, it.y, "heart");
          }
        }
      }
    }
    items = items.filter((it) => !it.hit && it.y < H + 100 && it.y > -250);

    // particles
    for (const p of particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += (p.vy + 200 * p.t) * dt;
    }
    particles = particles.filter((p) => p.t < p.life);

    if (bumpFlash > 0) bumpFlash -= dt;
  }

  // ----- drawing -----
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCar(x, y, body, driver, tilt = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    // shadow
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath();
    ctx.ellipse(0, 42, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // wheels
    ctx.fillStyle = "#2b2b33";
    rr(-40, -34, 14, 26, 6); ctx.fill();
    rr(26, -34, 14, 26, 6); ctx.fill();
    rr(-40, 12, 14, 26, 6); ctx.fill();
    rr(26, 12, 14, 26, 6); ctx.fill();
    // body
    ctx.fillStyle = body;
    rr(-32, -46, 64, 92, 22); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    rr(-32, -46, 64, 20, 16); ctx.fill();
    // windshield
    ctx.fillStyle = "#bfe9ff";
    rr(-22, -26, 44, 22, 10); ctx.fill();
    // driver
    ctx.font = "34px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(driver, 0, 14);
    ctx.restore();
  }

  function draw() {
    // grass
    ctx.fillStyle = track.grass;
    ctx.fillRect(0, 0, W, H);
    // grass stripes for motion feel
    ctx.fillStyle = track.grassDark;
    for (let y = -80 + (dashOffset % 160); y < H; y += 160) {
      ctx.fillRect(0, y, ROAD_X, 80);
      ctx.fillRect(ROAD_X + ROAD_W, y, W - ROAD_X - ROAD_W, 80);
    }

    // scenery
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of scenery) {
      ctx.font = `${s.size}px serif`;
      ctx.fillText(s.emoji, s.x + 20, s.y);
    }

    // road
    ctx.fillStyle = track.road;
    ctx.fillRect(ROAD_X, 0, ROAD_W, H);
    // edges
    ctx.fillStyle = track.line;
    ctx.fillRect(ROAD_X, 0, 6, H);
    ctx.fillRect(ROAD_X + ROAD_W - 6, 0, 6, H);
    // lane dashes
    for (let l = 1; l < LANES; l++) {
      const x = ROAD_X + LANE_W * l - 4;
      for (let y = -80 + dashOffset; y < H; y += 80) {
        rr(x, y, 8, 42, 4);
        ctx.fill();
      }
    }

    // finish line
    if (finishLineY !== null) {
      const y = finishLineY;
      const sq = 20;
      for (let i = 0; i < ROAD_W / sq; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 ? "#fff" : "#222";
          ctx.fillRect(ROAD_X + i * sq, y + j * sq, sq, sq);
        }
      }
      ctx.font = "30px serif";
      ctx.fillText("🏁", ROAD_X - 24, y + 20);
      ctx.fillText("🏁", ROAD_X + ROAD_W + 24, y + 20);
    }

    // boost rainbow trail
    for (const p of trail) {
      const a = 1 - p.t / 0.4;
      ctx.fillStyle = `hsla(${(p.t * 900) % 360}, 90%, 60%, ${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x + (Math.random() - 0.5) * 14, p.y + p.t * 250, 12 * a + 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // items
    for (const it of items) {
      const x = it.type === "car" && it.bumped ? it.x : laneX(it.lane);
      if (it.type === "star") {
        const s = 1 + Math.sin(it.wob) * 0.12;
        ctx.save();
        ctx.translate(x, it.y);
        ctx.scale(s, s);
        ctx.font = "44px serif";
        ctx.fillText("⭐", 0, 0);
        ctx.restore();
      } else if (it.type === "balloon") {
        ctx.save();
        ctx.translate(x + Math.sin(it.wob) * 6, it.y);
        ctx.strokeStyle = "rgba(255,255,255,.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.quadraticCurveTo(6, 30, 0, 44);
        ctx.stroke();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.45)";
        ctx.beginPath();
        ctx.ellipse(-6, -7, 5, 8, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        drawCar(x, it.y, it.body, it.bumped ? "😄" : it.driver, it.bumped ? Math.sin(it.spin) * 0.3 : 0, 0.92);
      }
    }

    // player car (sparkly ring when bumping a friend)
    if (bumpFlash > 0) {
      ctx.strokeStyle = `rgba(255, 214, 10, ${bumpFlash * 3})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(player.x, PLAYER_Y, 62, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawCar(player.x, PLAYER_Y, car.body, car.driver, player.tilt);

    // particles
    for (const p of particles) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      if (p.kind === "heart") {
        ctx.font = `${p.size + 8}px serif`;
        ctx.fillText("💛", p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        if (p.kind === "confetti") {
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // night theme: cozy dark + headlights
    if (track.night) {
      ctx.fillStyle = "rgba(10, 15, 50, .35)";
      ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(player.x, PLAYER_Y - 40, 20, player.x, PLAYER_Y - 200, 240);
      g.addColorStop(0, "rgba(255, 244, 180, .35)");
      g.addColorStop(1, "rgba(255, 244, 180, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(player.x - 30, PLAYER_Y - 30);
      ctx.lineTo(player.x - 110, PLAYER_Y - 320);
      ctx.lineTo(player.x + 110, PLAYER_Y - 320);
      ctx.lineTo(player.x + 30, PLAYER_Y - 30);
      ctx.closePath();
      ctx.fill();
    }
  }

  return { init, start, stop, pause, steer, setBoost, CARS, TRACKS };
})();
