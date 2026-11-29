# Murder, She Clicked

A mouse-only arcade shooter built with Phaser 3, strict TypeScript and Vite. **Phases 1–3 and the Phase 4 code** of [the implementation plan](IMPLEMENTATION_PLAN.md) are implemented. The repository includes deployment workflows, but no push, live deployment or account configuration is part of this delivery. Real-player usability testing remains to be done.

## Run locally

Install Node.js 24 or newer. npm is included; pnpm 11 is optional.

On Windows, install the LTS Windows Installer from https://nodejs.org/en/download/ with the default options. Open a new Command Prompt, then run `node --version` and `npm --version` to check the installation. Open a terminal in the folder where you cloned this repository, then run:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite, normally http://127.0.0.1:5173. Dependency installation needs internet access; gameplay uses only local bundled code and generated graphics. No artwork downloads, accounts, APIs or backend are required.

If you already use pnpm, `pnpm install --frozen-lockfile` and `pnpm dev` still work. Both lockfiles are committed; regenerate both when changing dependencies. GitHub Actions uses the npm lockfile and `npm ci`.

## Play

- Click **Play** to start a new campaign, or **Continue** to resume your saved wave checkpoint.
- Move the mouse to aim the crosshair; **left click** to shoot the pistol or shotgun.
- Click a weapon button below the canvas to switch. **Hold left click** to fire the machine gun continuously; release or leave the canvas to stop.
- Empty magazines **reload automatically**. Watch the ammunition count and reload bar. Reserve ammunition is unlimited. Switching preserves each weapon's ammunition and reload timer.
- Aim at bloated enemies near other zombies to trigger explosive chain reactions. Hover over a target to see its name and health.
- Enemies grow larger as they approach and attack repeatedly at the foreground. Kill them before they reach you.
- Clear every enemy in a wave, then click **Start Wave** when ready. There is no timer between waves. Clearing a wave restores up to 20 health and the next wave starts with full magazines.
- The **shotgun unlocks after wave 1** and the **machine gun after wave 2**. Locked buttons explain the requirement. Later waves add more enemies, faster approaches and stronger attacks. Defeat the Abomination and its accompanying enemies in wave 5 to win.
- Click **Pause** to stop combat, reload timers, effects and sound. Switching tabs or leaving the browser window also pauses the game. Returning never resumes combat automatically: click **Resume** when ready. Returning to the main menu preserves the last checkpoint rather than the current unfinished wave.
- At zero health, **Play Again** retries the current wave with its saved starting health, score, kills and unlocks. Victory's Play Again starts a fresh campaign. Results show score, waves survived, enemies killed, time and personal best.
- Open **Settings** from the main menu or pause menu. **Gameplay** contains Easy/Normal/Hard difficulty, Off/Low/Full blood particles, shake and mute. **Audio** contains master/effects/music volume. Difficulty changes apply when starting, retrying or advancing a wave; comfort settings apply immediately. Music volume is stored for future tracks; there is currently no background music. Choices save automatically and survive refresh.
- Click **Fullscreen** to enlarge the entire game, including weapon buttons. Use **Exit Fullscreen** to return. Browsers that do not support fullscreen retain the normal windowed game. All graphics and sounds are generated locally; no external media assets are needed.
- **High Scores** shows your five best completed attempts on this browser. **New Game** asks before replacing your campaign; high scores and settings are retained.

## Saving and continuing

Progress saves automatically at the beginning of a campaign and after each cleared wave. **Continue restarts the current wave from its saved starting point**; enemies, ammunition use and points earned in an unfinished wave are not saved. Completed waves, their score/kills/time, restored health and weapon unlocks are retained. Pausing and resuming without leaving the game preserves the exact current fight.

Saves use version 2 of a LocalStorage record named `murder-she-clicked.save`. Phase 3 version 1 saves migrate automatically, retaining checkpoints, scores and mute/shake choices while adding Normal difficulty and default comfort settings. A missing save starts fresh; malformed or unsupported older data recovers with a notice. A save from a newer version is left untouched, and the older build can still play using in-memory state. Blocked/full storage does not prevent playing.

Use the same browser, address and port each time: development, production preview and a future hosted website have separate saves. No account or manual save management is needed. High-score entries record the final played wave's difficulty, since the player can change difficulty between waves.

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
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:browser
```

Once the browsers are installed, `npm run validate` (or `pnpm validate`) runs linting, unit tests, strict TypeScript checks, the production build and all three browser projects. Playwright starts and stops a preview server on port 4173 under **`/clicker/`**, checking repository-subpath asset loading; leave that port free. Browser tests require a current production build. For a single engine, use `npm run test:browser -- --project=chromium` (or `firefox` / `webkit`).

Headless Linux audio tests need a running audio server, such as PulseAudio or PipeWire with PulseAudio compatibility. The GitHub workflow installs and starts PulseAudio with a virtual output, so Firefox can start its native audio context without physical speakers. The audio test uses the real browser clock and waits for actual generated playback; gameplay timing tests use a simulated clock. Failed runs upload `test-results/`, including traces and a native-audio status attachment, as the `browser-test-results` artifact for seven days.

To test with an installed Edge browser instead of downloading Chromium, in PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:browser
```

To play the production build yourself:

```sh
npm run build
npm run preview
```

Open http://127.0.0.1:4173. Try Play → clear wave 1 → Start Wave 2 → Pause → Settings → Back → Resume. Refresh and use Continue to restart wave 2 with the shotgun unlocked. Let enemies kill you, retry the saved wave, and inspect High Scores. Check that cancelling New Game preserves progress. Complete all five waves to reach the victory screen.

Phase 4 validation is dated 29 November 2026:

- Strict TypeScript check passed.
- 51 Vitest tests cover combat, full campaign completion, difficulty modifiers and hitboxes, combined audio levels, generated PCM/WAV correctness, v1→v2 migration, future-save protection, invalid settings/saves, high scores and storage failures.
- Vite production build passed.
- Eleven Playwright tests run per browser engine (Chromium, Firefox, WebKit). They cover the campaign, boss victory, weapon/reload/effect behavior, native audio playback and mute/unmute, restart while native audio completion callbacks are delayed, mouse-only play, settings and save migration, focus/visibility pause handlers, newer-save protection, subpath asset requests, and aiming/menu layout at 800×600, 1280×900 and 1920×1080. Fullscreen aiming is exercised where the engine exposes the API; unsupported/rejected requests have a windowed fallback. Focus/visibility handlers are dispatched deterministically in headless tests; real OS window/tab switching is also listed in the manual checklist.
- Browser screenshots are generated under `test-results/` and ignored by Git. Menus, wave breaks, pause, results, boss and victory frames are inspected during validation. Sound playback is verified through generated Web Audio source starts or successful HTML audio playback, including browsers without Web Audio. Perceived audio quality and campaign balance still need human playtesting.

## Deployment code (not published)

`.github/workflows/pages.yml` validates pull requests and pushes to `main`. It uses Node 24, `npm ci`, ESLint, TypeScript, Vitest, a production build and all three Playwright engines. Successful main-branch runs upload `dist/` with the official Pages artifact action. A separate job can deploy it with only `pages: write` and `id-token: write`; pull requests never publish.

Vite emits relative, hashed asset references, so the same build works at a repository subpath. Graphics and Web Audio buffers are generated in the browser; the build also generates small WAV files for HTML audio fallback. There is no backend, CDN or client secret.

To publish later, **you** can enable GitHub Pages with **GitHub Actions** as its source in the repository settings, then commit/push the code and inspect the workflow run. Private-repository Pages availability depends on the account's GitHub plan. The workflow's deployment output will contain the actual published URL. Repository visibility and Pages settings have not been changed, and the workflow has not been run remotely for this delivery. Refer to [GitHub's custom Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) when configuring it.

The local test suite runs the build from `/clicker/` to verify hosted-path behavior. Testing an actual live deployment, configuring a desktop shortcut to that URL, and confirming the intended player's experience still require a later manual step. See [USABILITY_TEST.md](USABILITY_TEST.md).

## Code layout

- `src/game/config.ts`: weapon/enemy definitions, five wave definitions, difficulty multipliers and unlock thresholds.
- `src/game/model.ts`: independent combat, magazines/reloads, chain reactions, depth projection and hitboxes.
- `src/game/Campaign.ts`: finite wave lifecycle, checkpoint totals, health recovery, progression and victory/death resolution.
- `src/game/SaveManager.ts`: versioned save validation, settings/checkpoints and sorted local high scores, with storage error recovery.
- `src/game/settings.ts`: difficulty multipliers, volume composition and comfort-setting defaults.
- `src/game/FullscreenControl.ts`: fullscreen entry/exit and unsupported-browser recovery.
- `src/game/GameUI.ts`: accessible HTML menu rendering and action delegation.
- `src/game/GameScene.ts`: Phaser placeholder generation, rendering, input and HTML HUD coordination. Listeners are registered once per scene and removed on shutdown; restarting replaces the session and destroys old enemies/effects.
- `src/game/CombatEffects.ts`: bounded blood particles, hit/death feedback, muzzle flashes, blast rings and optional shake; transient objects and tweens are cleared on restart.
- `src/game/CombatAudio.ts` and `src/game/generatedAudio.ts`: deterministic synthesised gunshot, impact and blast buffers, played by Phaser's Web Audio or HTML audio manager. `scripts/generate-audio.mjs` creates the original PCM WAV files automatically before dev/build/validation for HTML audio fallback; no external sound assets are needed. Generated files are served from the same site and are ignored by Git. Unavailable audio does not block play.
- `src/main.ts`: Phaser Canvas renderer and responsive configuration. The generated 2D graphics need no WebGL-specific effects; Canvas avoids slow software WebGL rendering on some desktops and headless browsers.
- `src/styles.css` and `index.html`: large Play/Play Again buttons, health/score HUD and instructions.
- `tests/model.test.ts`, `tests/combat.test.ts`, `tests/campaign.test.ts` and `tests/save.test.ts`: deterministic combat, campaign and storage tests.
- `tests/browser/`: production browser acceptance tests with seeded spawn lanes and a controlled browser clock; the native audio test uses real time. Production gameplay uses random lanes and normal time.

Enemy movement uses elapsed time, with long-frame catch-up capped to avoid sudden jumps. Each finite wave defines its roster, spawn interval, population cap, speed and damage multipliers. The boss varies its approach pace. A wave cannot clear while enemies remain scheduled, and the next wave never starts automatically. Particles and dying enemies are removed after short animations and the transient object count is capped. Holding fire resumes after automatic reloads, but stops on pointer release, canvas exit, window blur, visibility loss, menus or a weapon-button click. The independent Session model retains a default combat-simulation roster for isolated tests; the playable game always uses the finite campaign.

## Deliberate limitations

Phase 5 remains deferred. There is no rocket launcher, persistent splatter, dismemberment, background music or extra environment. Music volume is a saved preference with no current track. Actual GitHub publication and intended-player usability testing are unperformed. Automated WebKit coverage is not a substitute for testing the actual Safari application on macOS if that becomes a target. Future save versions need explicit migrations; an older build currently preserves them rather than overwriting them.

The graphics and sounds are intentionally simple generated placeholders. Balance and perceived combat/audio quality still need intended-player testing. Vite reports a large-chunk warning for the bundled Phaser engine (about 1.25 MB JavaScript before gzip, 345 KB gzipped); the build succeeds, and no CDN is needed. Bundle optimisation is deferred.
