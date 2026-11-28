# Murder, She Clicked

A mouse-only arcade shooter built with Phaser 3, strict TypeScript and Vite. **Phases 1 and 2** of [the implementation plan](IMPLEMENTATION_PLAN.md) are implemented. Waves, progression and deployment remain deferred.

## Run locally

Install Node.js 22.12+ (Node 24 LTS recommended) and pnpm 11. From this directory:

On Windows, install the LTS Windows Installer from https://nodejs.org/en/download/ with the default options. Open a new Command Prompt, then run `node --version` and `npm --version` to check the installation. Install pnpm with `npm install --global pnpm@11`. Use `cd path\to\clicker` to enter this project folder, then run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite, normally http://127.0.0.1:5173. Dependency installation needs internet access; gameplay uses only local bundled code and generated graphics. No artwork downloads, accounts, APIs or backend are required.

If using npm instead, `npm install` and `npm run dev` also work. The committed lockfile is for pnpm, which is the reproducible installation path.

## Play

- Click **Play** to start.
- Move the mouse to aim the crosshair; **left click** to shoot the pistol or shotgun.
- Click a weapon button below the canvas to switch. **Hold left click** to fire the machine gun continuously; release or leave the canvas to stop.
- Empty magazines **reload automatically**. Watch the ammunition count and reload bar. Reserve ammunition is unlimited. Switching preserves each weapon's ammunition and reload timer.
- Aim at bloated enemies near other zombies to trigger explosive chain reactions. Hover over a target to see its name and health.
- Enemies grow larger as they approach and attack repeatedly at the foreground. Kill them before they reach you.
- At zero health, click **Play Again**. Every weapon, health, enemies, score, animation and particle resets. Sound/shake choices stay as selected until refresh.
- **Screen shake** is optional and off by default. **Mute sound** silences the synthesised effects. All graphics and sound are generated locally; no external media assets are needed.

All three weapons are available immediately for combat testing; weapon unlocks belong to Phase 3.

| Weapon | Magazine | Reload | Behaviour |
|---|---:|---:|---|
| Pistol | 12 | 1.1s | One accurate point of damage per click |
| Shotgun | 6 | 1.7s | Five pellets across a horizontal spread; several can hit a large target |
| Machine gun | 30 | 1.5s | One damage per shot; continuous fire while held |

| Enemy | Health | Points | Behaviour / silhouette |
|---|---:|---:|---|
| Walker | 2 | 100 | Standard slow zombie |
| Runner | 1 | 125 | Small, fast, diagonal rib markings |
| Armoured | 4 | 200 | Metal vest and helmet; slower approach |
| Bloated | 2 | 175 | Round body; death deals 3 damage to nearby enemies and can chain |
| Brute | 15 | 500 | Broad shoulders, large body, heavy attack |

Each pellet hits the nearest overlapping enemy. Explosion range scales with the source's size and also checks depth, so distant enemies cannot be damaged just because they overlap on screen. Shotgun pellets use a single targeting snapshot, preventing a single blast from shooting through a killed target.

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
- All 22 Vitest tests passed: damage, cooldowns, magazines and reloads for every weapon, inactive reloads, weapon switching, pellet targeting, explosion damage/chains, enemy variety, score, attacks, movement and clean session reset.
- Vite production build passed.
- Playwright production tests cover mouse-only play, kills and score, aiming at 1280×900 and 800×700 viewports, death, three consecutive restarts, refresh, weapon selection, automatic fire through a reload, release/canvas-exit cancellation, generated audio playback, mute, shake selection, and hit/death/explosion effects. Tests also check for runtime errors and failed asset requests.
- Browser screenshots are generated under `test-results/` and ignored by Git. Hit, death, explosion, gameplay and game-over frames are inspected during validation. Sound playback is verified through Web Audio source starts; perceived audio quality still needs human playtesting.

## Code layout

- `src/game/config.ts`: weapon/enemy definitions and the repeating spawn roster; balancing parameters live here.
- `src/game/model.ts`: independent combat, magazines/reloads, chain reactions, depth projection and hitboxes.
- `src/game/GameScene.ts`: Phaser placeholder generation, rendering, input and HTML HUD coordination. Listeners are registered once per scene and removed on shutdown; restarting replaces the session and destroys old enemies/effects.
- `src/game/CombatEffects.ts`: bounded blood particles, hit/death feedback, muzzle flashes, blast rings and optional shake; transient objects and tweens are cleared on restart.
- `src/game/CombatAudio.ts`: deterministic synthesised gunshot, impact and blast buffers, played by Phaser's sound manager; unavailable audio does not block play.
- `src/main.ts`: Phaser setup and responsive canvas configuration.
- `src/styles.css` and `index.html`: large Play/Play Again buttons, health/score HUD and instructions.
- `tests/model.test.ts` and `tests/combat.test.ts`: deterministic combat/lifecycle tests.
- `tests/browser/`: production browser acceptance tests with seeded spawn lanes and a controlled browser clock; production gameplay uses random lanes and normal time.

Enemy movement uses elapsed time, with long-frame catch-up capped to avoid sudden jumps. Spawns have a fixed interval, a repeating mixed roster and a population cap. No progression or increasing difficulty is implemented. Particles and dying enemies are removed after short animations and the transient object count is capped. Holding fire resumes after automatic reloads, but stops on pointer release, canvas exit, window blur, visibility loss or a weapon-button click.

## Deliberate limitations

Phases 3–5 remain unchecked. There are no waves, unlocks, bosses, rocket launcher, persistent splatters, dismemberment, music, full settings menu, persistence, fullscreen controls, explicit pause UI or deployment workflows. Background-tab pausing is Phaser's default, and held fire is cancelled on focus/visibility loss; an explicit pause/resume flow remains future work. Refresh starts a fresh game and resets sound/shake choices.

The graphics and sounds are intentionally simple generated placeholders. Balance and perceived combat/audio quality still need playtesting with the intended player. Only Edge/Chromium has been exercised here; cross-browser and fullscreen testing remain later-phase work. Vite reports a large-chunk warning for the bundled Phaser engine (about 1.23 MB JavaScript before gzip, 339 KB gzipped); the build succeeds, and no CDN is needed. Bundle optimisation is deferred.
