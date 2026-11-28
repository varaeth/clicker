# Murder, She Clicked

A mouse-only arcade shooter built with Phaser 3, strict TypeScript and Vite. This is **Phase 1 only** of [the implementation plan](IMPLEMENTATION_PLAN.md).

## Run locally

Install Node.js 22.12+ (Node 24 LTS recommended) and pnpm 11. From this directory:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite, normally http://127.0.0.1:5173. Dependency installation needs internet access; gameplay uses only local bundled code and generated graphics. No artwork downloads, accounts, APIs or backend are required.

If using npm instead, `npm install` and `npm run dev` also work. The committed lockfile is for pnpm, which is the reproducible installation path.

## Play

- Click **Play** to start.
- Move the mouse to aim the crosshair; **left click** for each pistol shot.
- Walkers take two hits. The nearest overlapping walker receives the shot.
- Each kill gives 100 points. Ammunition is unlimited, with a short cooldown between shots.
- Walkers grow larger as they approach. At the foreground, each deals 10 damage immediately and every 1.2 seconds until killed.
- At zero health, click **Play Again**. Health, enemies, cooldown, score and kill count reset.

No keyboard controls are needed. Resize the browser window freely; the canvas preserves its 16:9 aspect ratio and mouse coordinates scale with it. The game is designed for desktop mouse use.

## Validation

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

Once Chromium is installed, `pnpm validate` runs unit tests, strict TypeScript checks, the production build and browser validation together. Playwright starts and stops a preview server on port 4173; leave that port free. Browser tests require a current production build.

To test with an installed Edge browser instead of downloading Chromium, in PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
pnpm test:browser
```

To play the production build yourself:

```sh
pnpm build
pnpm preview
```

Open http://127.0.0.1:4173. Click through Play → shoot → let walkers reach you → die → Play Again. Repeat after resizing and refresh the page to return to the start screen.

Verified on 28 November 2026 with Node 24 and Microsoft Edge:

- Strict TypeScript check passed.
- All 10 Vitest tests passed: cooldown, damage, death/score resolution, depth targeting, scaled hitboxes, spawning, movement timing, attacks, session reset and stalled-frame handling.
- Vite production build passed.
- Playwright production test passed: mouse-only play, kills and score, aiming at 1280×900 and 800×700 viewports, death, three consecutive restarts, clean refresh, and no browser errors or failed HTTP requests.
- Gameplay and game-over screenshots visually inspected. Browser screenshots are generated under `test-results/` and ignored by Git.

## Code layout

- `src/game/model.ts`: independent session/combat rules, enemy definition, balancing constants, depth projection and hitboxes.
- `src/game/GameScene.ts`: Phaser environment/sprite generation, rendering, input and HTML HUD coordination. One input listener is registered per scene; restarting replaces session state and destroys old enemy objects.
- `src/main.ts`: Phaser setup and responsive canvas configuration.
- `src/styles.css` and `index.html`: large Play/Play Again buttons, health/score HUD and instructions.
- `tests/model.test.ts`: deterministic combat/lifecycle tests.
- `tests/browser/game.spec.ts`: production browser acceptance test with seeded spawn lanes and a controlled browser clock; production gameplay uses random lanes and normal time.

Enemy movement uses elapsed time, with long-frame catch-up capped to avoid sudden jumps. Spawns have a fixed interval and a population cap. No progression or increasing difficulty is implemented.

## Deliberate limitations

Later phases remain unchecked. There are no waves, unlocks, advanced weapons, reloads, audio, blood, death animations, settings, persistence, fullscreen controls, explicit pause UI or deployment workflows. Background-tab behavior is Phaser's default; a player-controlled pause and full focus handling remain future work. Refresh starts a fresh game.

The graphics are intentionally simple generated shapes. Balance is provisional and still needs playtesting with the intended player. Only Edge/Chromium has been exercised here; cross-browser and fullscreen testing remain later-phase work. Vite reports a large-chunk warning for the bundled Phaser engine (about 1.22 MB JavaScript before gzip, 336 KB gzipped); the build succeeds, and no CDN is needed. Bundle optimisation is deferred.
