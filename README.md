# 🏎️ Tiny Racers

A happy, web-based car racing game made for **toddlers** — there is no losing,
no crashing, and no game over. Just driving, stars, balloons, friendly bumps,
and a big trophy celebration at the finish line.

## ▶️ Play it

No build step, no dependencies. Either:

- Open `index.html` directly in any modern browser, **or**
- Serve the folder: `npx serve .` (or `python3 -m http.server`) and open the URL.

Works on phones, tablets, and desktops. Great in portrait on a tablet.

## 🎮 How to play (toddler edition)

| Do this | What happens |
| --- | --- |
| Tap **⬅️ / ➡️** (or tap the left/right side of the road) | The car changes lanes |
| Hold **🚀** | Zoom faster with a rainbow trail |
| Drive over **⭐** | Collect a star (sparkle sound!) |
| Drive over **🎈** | Pop it — confetti! (also counts as a star) |
| Bump a **friendly car** | It giggles 😄, honks, and zooms away — never a crash |
| Reach the **🏁 finish line** | Trophy, fanfare, and confetti rain |

Keyboard also works: **← →** to steer, **↑** or **Space** to boost.

## ✨ Features

- **8 animal drivers** (kitty, puppy, froggy, chick, bunny, panda, foxy, koala),
  each with their own car color — choice is remembered between visits
- **3 tracks**: Sunny Meadow 🌳, Happy Beach 🏖️, and Starry Night 🌙
  (with headlights!)
- **No-fail gameplay**: every interaction is a reward; bumping other cars is a
  friendly "boop", never a punishment
- **Ready–set–go countdown**, progress bar with your car driving toward the flag
- **All sounds synthesized** with the Web Audio API — engine hum, star chimes,
  balloon pops, horns, and a finish fanfare. Mute button included (persisted).
- **Big, chunky touch controls** sized for small fingers, pause screen,
  auto-pause when the tab is hidden
- Zero dependencies, zero tracking, works offline once loaded

## 🧱 Project layout

```
index.html      screens & markup
css/style.css   all styling and CSS animations
js/audio.js     Web Audio sound effects + engine hum
js/game.js      canvas game engine (lanes, items, particles, themes)
js/main.js      screen navigation, HUD, input wiring
```
