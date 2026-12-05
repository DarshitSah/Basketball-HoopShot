# HoopShot — Basketball Shooting Game

A single-player arcade game written entirely in HTML, CSS and vanilla JavaScript. No libraries, external assets, accounts, server or installation required.

## Run the game
Extract the ZIP and open `index.html` in a modern browser. Keep `style.css` and `script.js` next to it. Alternatively open the folder in VS Code and run Live Server. A standalone HTML edition is also available separately.

## Features
- Full-viewport court with an integrated scoreboard, and a browser full-screen toggle where supported.
- Responsive canvas that adapts its horizontal game area to the screen without stretching the ball.
- One How to Play dialog containing the quick guide, scoring system and keyboard controls. Opening it pauses an active game; closing it resumes play.
- Moving hoop, projectile physics, trajectory guide, net and ball animation, particles, optional synthesized audio.
- Rookie, Pro, Legend and Practice modes; unlimited play time in all four.
- Score, remaining lives, accuracy, streak and per-mode high scores saved locally when browser storage is available.

## Controls and rules
Aim with the mouse or touch, click or release to shoot. Use left/right arrow keys to aim, Space to shoot and P to pause or resume. The Shoot, Pause and Restart buttons are also available. Aim ahead of the hoop: the ball takes about one second to reach the rim. Baskets award 2 points; the third and fourth consecutive baskets award 3 points; the fifth and later award 4 points. Each round starts with three lives. Every missed shot removes one life and resets the streak; the third total miss ends the round in every mode. A successful shot does not restore lives. Restarting, playing again, or changing difficulty restores all three lives. No countdown or time-based game over exists in any mode.

## Source files
- `index.html`: game layout, integrated scoreboard, help dialog and controls.
- `style.css`: responsive full-viewport layout and visual design.
- `script.js`: canvas drawing, responsive scaling, physics, input, game state, scoring, audio and full-screen control.

## Validation
The standalone HTML passed automated Chromium checks at desktop and mobile viewport sizes. All four modes remained active after 120 seconds of simulated gameplay; scoring, three-miss game over, replay, and help pause/resume passed with no JavaScript page errors. Direct file navigation was blocked in the test environment, so the standalone HTML was loaded directly into the browser. High-score persistence was not retested.
