# Murder, She Clicked

A mouse-only arcade shooter built with Phaser 3, strict TypeScript and Vite. **Phases 1–3** of [the implementation plan](IMPLEMENTATION_PLAN.md) are implemented: combat, a five-wave graveyard campaign, weapon unlocks, a boss, menus and browser saves. Deployment and the remaining Phase 4 usability work remain deferred.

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

- Click **Play** to start a new campaign, or **Continue** to resume your saved wave checkpoint.
- Move the mouse to aim the crosshair; **left click** to shoot the pistol or shotgun.
- Click a weapon button below the canvas to switch. **Hold left click** to fire the machine gun continuously; release or leave the canvas to stop.
- Empty magazines **reload automatically**. Watch the ammunition count and reload bar. Reserve ammunition is unlimited. Switching preserves each weapon's ammunition and reload timer.
- Aim at bloated enemies near other zombies to trigger explosive chain reactions. Hover over a target to see its name and health.
- Enemies grow larger as they approach and attack repeatedly at the foreground. Kill them before they reach you.
- Clear every enemy in a wave, then click **Start Wave** when ready. There is no timer between waves. Clearing a wave restores up to 20 health and the next wave starts with full magazines.
- The **shotgun unlocks after wave 1** and the **machine gun after wave 2**. Locked buttons explain the requirement. Later waves add more enemies, faster approaches and stronger attacks. Defeat the Abomination and its accompanying enemies in wave 5 to win.
- Click **Pause** to stop combat, reload timers, effects and sound. **Resume** continues the same fight. Returning to the main menu preserves the last checkpoint rather than the current unfinished wave.
- At zero health, **Play Again** retries the current wave with its saved starting health, score, kills and unlocks. Victory's Play Again starts a fresh campaign. Results show score, waves survived, enemies killed, time and personal best.
- Open **Settings** from the main menu or pause menu. **Screen shake** is optional and off by default; **Mute sound** silences synthesised effects. Choices save automatically and survive refresh. All graphics and sound are generated locally; no external media assets are needed.
- **High Scores** shows your five best completed attempts on this browser. **New Game** asks before replacing your campaign; high scores and settings are retained.

## Saving and continuing

Progress saves automatically at the beginning of a campaign and after each cleared wave. **Continue restarts the current wave from its saved starting point**; enemies, ammunition use and points earned in an unfinished wave are not saved. Completed waves, their score/kills/time, restored health and weapon unlocks are retained. Pausing and resuming without leaving the game preserves the exact current fight.

Saves use a versioned LocalStorage record named `murder-she-clicked.save`. Use the same browser, address and port each time: the development server and production preview have separate saves. No account or manual save management is needed. A missing save starts fresh. Invalid or unsupported save data recovers to a fresh game with a notice. If browser storage is blocked or full, the game remains playable and explains that progress will only last in the current tab.

The graveyard is the only level. Completing it retains a completed checkpoint and victory score; replaying starts a new campaign with the pistol. No additional environments or endless mode are implemented.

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
| Abomination | 40 | 1500 | Wave 5 boss; horned silhouette, variable pace, dedicated health bar |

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

Open http://127.0.0.1:4173. Try Play → clear wave 1 → Start Wave 2 → Pause → Settings → Back → Resume. Refresh and use Continue to restart wave 2 with the shotgun unlocked. Let enemies kill you, retry the saved wave, and inspect High Scores. Check that cancelling New Game preserves progress. Complete all five waves to reach the victory screen.

Validation uses Node 24 and Microsoft Edge; Phase 3 verification is dated 29 November 2026:

- Strict TypeScript check passed.
- 39 Vitest tests cover the previous combat rules plus finite wave completion, unlocks, scaling, checkpoint retries, a complete five-wave campaign including the boss, versioned save round trips, invalid saves, high-score ordering and storage failures.
- Vite production build passed.
- Six Playwright production tests cover the previous shooting/effects/reload/resize behavior plus real wave completion, unlocks, indefinite wave breaks, paused combat, persistent settings, Continue after refresh, retries, New Game confirmation/cancellation, high scores, a played final wave and boss victory, and corrupted/inaccessible storage. They check runtime errors and production asset requests. Later-wave combat tests load valid checkpoint fixtures; they do not expose a debug bypass in the game.
- Browser screenshots are generated under `test-results/` and ignored by Git. Menus, wave breaks, pause, results, boss and victory frames are inspected during validation. Sound playback is verified through generated Web Audio source starts; perceived audio quality and campaign balance still need human playtesting.

## Code layout

- `src/game/config.ts`: weapon/enemy definitions, five wave definitions, difficulty multipliers and unlock thresholds.
- `src/game/model.ts`: independent combat, magazines/reloads, chain reactions, depth projection and hitboxes.
- `src/game/Campaign.ts`: finite wave lifecycle, checkpoint totals, health recovery, progression and victory/death resolution.
- `src/game/SaveManager.ts`: versioned save validation, settings/checkpoints and sorted local high scores, with storage error recovery.
- `src/game/GameUI.ts`: accessible HTML menu rendering and action delegation.
- `src/game/GameScene.ts`: Phaser placeholder generation, rendering, input and HTML HUD coordination. Listeners are registered once per scene and removed on shutdown; restarting replaces the session and destroys old enemies/effects.
- `src/game/CombatEffects.ts`: bounded blood particles, hit/death feedback, muzzle flashes, blast rings and optional shake; transient objects and tweens are cleared on restart.
- `src/game/CombatAudio.ts`: deterministic synthesised gunshot, impact and blast buffers, played by Phaser's sound manager; unavailable audio does not block play.
- `src/main.ts`: Phaser setup and responsive canvas configuration.
- `src/styles.css` and `index.html`: large Play/Play Again buttons, health/score HUD and instructions.
- `tests/model.test.ts`, `tests/combat.test.ts`, `tests/campaign.test.ts` and `tests/save.test.ts`: deterministic combat, campaign and storage tests.
- `tests/browser/`: production browser acceptance tests with seeded spawn lanes and a controlled browser clock; production gameplay uses random lanes and normal time.

Enemy movement uses elapsed time, with long-frame catch-up capped to avoid sudden jumps. Each finite wave defines its roster, spawn interval, population cap, speed and damage multipliers. The boss varies its approach pace. A wave cannot clear while enemies remain scheduled, and the next wave never starts automatically. Particles and dying enemies are removed after short animations and the transient object count is capped. Holding fire resumes after automatic reloads, but stops on pointer release, canvas exit, window blur, visibility loss, menus or a weapon-button click. The independent Session model retains a default combat-simulation roster for isolated tests; the playable game always uses the finite campaign.

## Deliberate limitations

Phases 4–5 remain deferred. There is no rocket launcher, persistent splatters, dismemberment, music, difficulty selector, volume sliders, gore controls, fullscreen button, extra environments or deployment workflow. The settings menu currently contains only persistent mute and shake choices. Explicit Pause/Resume is implemented; focus/tab behavior still uses Phaser defaults and cancels held fire, with a full automatic pause/resume flow reserved for Phase 4. Save recovery is tested, but future schema migrations will need explicit version-to-version policies.

The graphics and sounds are intentionally simple generated placeholders. Balance and perceived combat/audio quality still need playtesting with the intended player. Only Edge/Chromium has been exercised here; cross-browser and fullscreen testing remain later-phase work. Vite reports a large-chunk warning for the bundled Phaser engine (about 1.24 MB JavaScript before gzip, 343 KB gzipped); the build succeeds, and no CDN is needed. Bundle optimisation is deferred.
