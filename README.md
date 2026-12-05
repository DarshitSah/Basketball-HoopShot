# HoopShot — Basketball Shooting Game

HoopShot is a single-player basketball arcade game built with HTML, CSS, and vanilla JavaScript. Aim ahead of a moving hoop, build scoring streaks, and try to beat your personal best before your third miss.

## Run locally

Download or clone the repository. Open `index.html` in a modern browser and keep `style.css` and `script.js` in the same folder. If you have the standalone survival edition, open `HoopShot-Survival.html` directly.

The game runs in your browser without a backend, build step, or package installation.

## How to play

Choose **Rookie**, **Pro**, **Legend**, or **Practice**. The modes vary the hoop's speed, movement range, and rim width. Start a game and use the dotted trajectory to aim where the hoop will be when the ball reaches it.

Every mode starts with **three lives** and has **no countdown timer**. Each miss costs one life and resets your streak. The third miss ends the game. Restart or select **Play again** to start a fresh run.

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Aim | Move the mouse or drag on the court | Left or right arrow |
| Shoot | Click the court, release your finger, or select **Shoot** | Space |
| Pause or resume | Use the on-screen controls | P |

## Scoring

| Consecutive baskets | Points for the current basket |
| --- | ---: |
| First or second | 2 |
| Third or fourth | 3 |
| Fifth onward | 4 |

The scoreboard tracks your score, remaining lives, shooting accuracy, and streak. Your personal best is saved separately for each mode when browser storage is available.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Game layout, scoreboard, controls, and help dialog |
| `style.css` | Responsive court and interface styling |
| `script.js` | Canvas rendering, shot physics, scoring, and input handling |
| `README.md` | Project overview and instructions |

The standalone survival edition bundles the layout, styles, and game logic into a single HTML file.
