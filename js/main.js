/* Tiny Racers — screens, buttons, and glue. */
(() => {
  const $ = (id) => document.getElementById(id);

  const screens = {
    title: $("screen-title"),
    garage: $("screen-garage"),
    game: $("screen-game"),
    celebrate: $("screen-celebrate"),
  };

  let selectedCar = parseInt(localStorage.getItem("tr-car") || "0", 10) || 0;
  let selectedTrack = parseInt(localStorage.getItem("tr-track") || "0", 10) || 0;

  function show(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    screens[name].classList.add("active");
  }

  // ---------- garage ----------
  function buildGarage() {
    const grid = $("car-grid");
    grid.innerHTML = "";
    Game.CARS.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "car-card" + (i === selectedCar ? " selected" : "");
      b.setAttribute("aria-label", c.name);
      b.innerHTML = `<span class="car-emoji">${c.driver}</span>
                     <span class="car-body-chip" style="background:${c.body}"></span>`;
      b.addEventListener("click", () => {
        selectedCar = i;
        localStorage.setItem("tr-car", i);
        grid.querySelectorAll(".car-card").forEach((el) => el.classList.remove("selected"));
        b.classList.add("selected");
        Sounds.horn();
      });
      grid.appendChild(b);
    });

    const row = $("track-row");
    row.innerHTML = "";
    Game.TRACKS.forEach((t, i) => {
      const b = document.createElement("button");
      b.className = "track-card" + (i === selectedTrack ? " selected" : "");
      b.innerHTML = `<span class="track-emoji">${t.emoji}</span>
                     <span class="track-name">${t.name}</span>`;
      b.addEventListener("click", () => {
        selectedTrack = i;
        localStorage.setItem("tr-track", i);
        row.querySelectorAll(".track-card").forEach((el) => el.classList.remove("selected"));
        b.classList.add("selected");
        Sounds.click();
      });
      row.appendChild(b);
    });
  }

  // ---------- mute ----------
  const muteBtns = [$("btn-mute-title"), $("btn-mute-game")];
  function refreshMute() {
    muteBtns.forEach((b) => (b.textContent = Sounds.muted ? "🔇" : "🔊"));
  }
  muteBtns.forEach((b) =>
    b.addEventListener("click", () => { Sounds.toggleMute(); refreshMute(); }));
  refreshMute();

  // ---------- game HUD hooks ----------
  const countdownEl = $("countdown");
  const countdownNum = $("countdown-num");

  function startRace() {
    show("game");
    $("star-count").textContent = "0";
    $("progress-fill").style.width = "0%";
    $("progress-car").style.left = "0%";
    $("progress-car").textContent = Game.CARS[selectedCar].driver;
    $("pause-overlay").classList.add("hidden");
    countdownEl.classList.remove("hidden");
    countdownNum.textContent = "3";

    Game.start(selectedCar, selectedTrack, {
      onCountdown(n) {
        if (n === "GO") {
          countdownNum.textContent = "GO!";
          setTimeout(() => countdownEl.classList.add("hidden"), 700);
        } else {
          countdownNum.textContent = n;
          // restart pop animation
          countdownNum.style.animation = "none";
          void countdownNum.offsetWidth;
          countdownNum.style.animation = "";
        }
      },
      onStar(n) {
        $("star-count").textContent = n;
        const c = $("star-counter");
        c.classList.remove("pop");
        void c.offsetWidth;
        c.classList.add("pop");
      },
      onProgress(p) {
        $("progress-fill").style.width = `${p * 100}%`;
        $("progress-car").style.left = `${p * 96}%`;
      },
      onFinish(starCount) {
        Game.stop();
        celebrate(starCount);
      },
    });
  }

  // ---------- celebration ----------
  function celebrate(starCount) {
    show("celebrate");
    const titles = ["You did it!", "Super driver!", "Hooray!", "Amazing race!"];
    $("celebrate-title").textContent = titles[(Math.random() * titles.length) | 0];
    $("celebrate-count").textContent =
      starCount === 1 ? "You caught 1 star!" : `You caught ${starCount} stars!`;

    const starsBox = $("celebrate-stars");
    starsBox.innerHTML = "";
    const shown = Math.min(starCount, 10);
    for (let i = 0; i < shown; i++) {
      const s = document.createElement("span");
      s.className = "s";
      s.textContent = "⭐";
      s.style.animationDelay = `${0.15 + i * 0.12}s`;
      starsBox.appendChild(s);
    }
    if (starCount > shown) {
      const more = document.createElement("span");
      more.className = "s";
      more.textContent = "✨";
      more.style.animationDelay = `${0.15 + shown * 0.12}s`;
      starsBox.appendChild(more);
    }

    // confetti rain
    const box = $("confetti-box");
    box.innerHTML = "";
    for (let i = 0; i < 80; i++) {
      const c = document.createElement("div");
      c.className = "confetti";
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = `hsl(${(Math.random() * 360) | 0} 90% 60%)`;
      c.style.animationDuration = `${2.4 + Math.random() * 2.4}s`;
      c.style.animationDelay = `${Math.random() * 1.6}s`;
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(c);
    }
    setTimeout(() => { if (screens.celebrate.classList.contains("active")) box.innerHTML = ""; }, 7000);
  }

  // ---------- buttons ----------
  $("btn-play").addEventListener("click", () => {
    Sounds.unlock();
    Sounds.click();
    buildGarage();
    show("garage");
  });
  $("btn-back").addEventListener("click", () => { Sounds.click(); show("title"); });
  $("btn-go").addEventListener("click", () => { Sounds.click(); startRace(); });

  $("btn-pause").addEventListener("click", () => {
    Sounds.click();
    Game.pause(true);
    $("pause-overlay").classList.remove("hidden");
  });
  $("btn-resume").addEventListener("click", () => {
    Sounds.click();
    $("pause-overlay").classList.add("hidden");
    Game.pause(false);
  });
  $("btn-quit").addEventListener("click", () => {
    Sounds.click();
    Game.stop();
    show("title");
  });

  $("btn-again").addEventListener("click", () => { Sounds.click(); startRace(); });
  $("btn-garage").addEventListener("click", () => { Sounds.click(); buildGarage(); show("garage"); });

  // steering buttons — pointerdown so they feel instant for little fingers
  $("btn-left").addEventListener("pointerdown", (e) => { e.preventDefault(); Game.steer(-1); });
  $("btn-right").addEventListener("pointerdown", (e) => { e.preventDefault(); Game.steer(1); });

  const boostBtn = $("btn-boost");
  const boostOn = (e) => { e.preventDefault(); boostBtn.classList.add("held"); Game.setBoost(true); };
  const boostOff = () => { boostBtn.classList.remove("held"); Game.setBoost(false); };
  boostBtn.addEventListener("pointerdown", boostOn);
  boostBtn.addEventListener("pointerup", boostOff);
  boostBtn.addEventListener("pointercancel", boostOff);
  boostBtn.addEventListener("pointerleave", boostOff);

  // keyboard for bigger kids (and parents)
  window.addEventListener("keydown", (e) => {
    if (!screens.game.classList.contains("active")) return;
    if (e.repeat) return;
    if (e.key === "ArrowLeft" || e.key === "a") Game.steer(-1);
    else if (e.key === "ArrowRight" || e.key === "d") Game.steer(1);
    else if (e.key === "ArrowUp" || e.key === " ") { e.preventDefault(); Game.setBoost(true); }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowUp" || e.key === " ") Game.setBoost(false);
  });

  // pause when the tab is hidden so the engine sound doesn't keep humming
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screens.game.classList.contains("active")) {
      Game.pause(true);
      $("pause-overlay").classList.remove("hidden");
    }
  });

  Game.init($("game-canvas"));
})();
