# Murder, She Clicked — Implementation Plan

## 1. Project overview

Develop a browser-based, single-player, point-and-click arcade shooter inspired by classic Flash games.

The player defends themselves against increasingly difficult waves of zombies using a variety of weapons. The game should feature satisfying combat, exaggerated violence, stylised gore, simple progression and replayability.

The intended player has limited computer literacy but enjoys violent video games. Accessibility and simplicity of operation are fundamental requirements, not optional enhancements.

### Core design principles

- Easy to learn, difficult to master.
- All essential interactions must be possible using only the left mouse button and mouse movement.
- Combat should be immediately satisfying.
- The player should never need technical knowledge to operate the game.
- Minimise menus, interruptions and administrative gameplay.
- Prioritise gameplay quality over feature quantity.
- No accounts, authentication, backend services or external runtime dependencies.

## 2. Technology stack

Use the following technologies:

- **TypeScript:** Game logic and application code.
- **Phaser 3:** Game engine, rendering, input, animation, particles and audio.
- **Vite:** Development server and production bundling.
- **Vitest:** Unit testing of independent game logic.
- **LocalStorage:** Persistent game progress, settings and high scores.
- **GitHub Actions:** Automated validation, build and deployment.
- **GitHub Pages:** Static website hosting.

Do not introduce React unless a compelling requirement emerges. Phaser and standard HTML/CSS should be sufficient.

The application must run entirely client-side in a modern desktop browser.

## 3. Player experience

The player accesses the game through a URL or desktop shortcut.

The expected interaction flow is:

1. Open the game.
2. Click Play.
3. Shoot enemies.
4. Survive waves and unlock weapons.
5. Complete levels or die.
6. Click Continue or Play Again.

There must be no login screen, installation process, mandatory keyboard interaction or manual save management.

### Controls

| Action | Input |
|---|---|
| Aim | Mouse movement |
| Fire weapon | Left click |
| Automatic weapon fire | Hold left mouse button |
| Reload | Automatic |
| Switch weapon | Click weapon icon |
| Pause | Click pause button |
| Resume | Click resume button |
| Restart | Click Play Again |
| Fullscreen | Click fullscreen button |

Keyboard shortcuts may be provided as optional conveniences but must never be required.

## 4. Core gameplay

### Perspective

Implement a stationary, first-person arcade shooting perspective using 2D sprites.

The player cannot move around the environment. Enemies approach the player's position from different locations within the scene.

Simulate depth through:

- Sprite scaling based on distance.
- Movement towards the foreground.
- Depth-based rendering order.
- Different enemy spawn positions.
- Appropriate positioning of enemies relative to the environment.

Do not implement a 3D engine, navigable world or player movement system.

### Combat

When the player fires:

1. Validate that the weapon can fire.
2. Determine which enemy or enemies intersect the shot.
3. Apply damage.
4. Trigger visual and audio feedback.
5. Resolve enemy deaths.
6. Award points.
7. Update weapon state.

Enemies that reach the player inflict damage.

The game ends when player health reaches zero.

### Combat feedback

Combat must feel responsive and impactful.

Implement progressively:

- Custom crosshair.
- Muzzle flashes.
- Gunshot sounds.
- Enemy hit reactions.
- Blood particles.
- Persistent blood splatters.
- Death animations.
- Explosions.
- Stylised dismemberment.
- Optional screen shake.
- Multikill announcements.

Avoid excessive visual effects that obscure active enemies or interfere with aiming.

## 5. Enemy system

Enemy definitions must be data-driven.

Initial enemy types:

| Enemy | Health | Speed | Behaviour |
|---|---:|---|---|
| Walker | 2 | Slow | Standard approaching zombie |
| Runner | 1 | Fast | Rapid approach |
| Armoured | 4 | Slow | Resistant to damage |
| Bloated | 2 | Slow | Explodes on death, damaging nearby enemies |
| Brute | 15 | Slow | High damage and health |
| Abomination | 40 | Variable | Boss enemy |

Health values are provisional balancing parameters.

Each enemy definition should support:

- Unique identifier.
- Display name.
- Maximum health.
- Movement speed.
- Attack damage.
- Attack interval.
- Score reward.
- Sprite and animation references.
- Hitbox configuration.
- Special behaviour.
- Spawn restrictions.

Keep enemy-specific behaviour separate from common enemy lifecycle management.

## 6. Weapon system

Weapons should provide distinct gameplay experiences without introducing complex controls.

| Weapon | Behaviour |
|---|---|
| Pistol | Reliable single-target weapon |
| Shotgun | Spread damage across nearby targets |
| Machine gun | Continuous fire while holding the mouse button |
| Rocket launcher | Explosive area damage |

Weapon definitions should support:

- Unique identifier.
- Damage.
- Fire rate.
- Magazine capacity.
- Reload duration.
- Firing mode.
- Spread.
- Area-of-effect radius.
- Unlock conditions.
- Audio and visual effect references.

All weapons have unlimited reserve ammunition.

Reloading occurs automatically when the magazine is empty. Weapons unlock automatically through progression.

Do not implement ammunition purchasing, crafting, inventory management or skill trees.

## 7. Waves and progression

Each level consists of multiple enemy waves.

A wave definition should specify:

- Enemy types.
- Enemy quantities.
- Spawn intervals.
- Maximum simultaneous enemies.
- Difficulty modifiers.
- Optional boss encounter.

Difficulty increases through enemy quantity, enemy variety, movement speed and attack strength.

Provide a clear break between waves. The player must be able to start the next wave by clicking a button without being rushed.

Automatically save progress at appropriate checkpoints.

### Planned environments

1. Graveyard.
2. Abandoned farmhouse.
3. Hospital.
4. Ruined city.
5. Underground laboratory.
6. Hell.

Only the graveyard environment is required for the initial release.

Additional environments should be configurable rather than requiring new implementations of the core gameplay scene.

### Endless mode

Implement an endless survival mode after the main gameplay systems are established.

The player survives increasingly difficult waves and attempts to achieve a personal high score.

## 8. User interface

The interface must be designed for a player with limited computer literacy.

### Main menu

Make two large mode choices the focus: Campaign (Play / Continue) and Endless Survival. Keep Choose level, New Game, High Scores, Statistics and Settings in a secondary row below the modes.

Display New Game only when appropriate. Confirm before overwriting existing campaign progress.

### Gameplay HUD

Display:

- Player health.
- Current wave.
- Current score.
- Available weapons.
- Selected weapon.
- Reload status.
- Pause button.
- Fullscreen button.

Use large text, high contrast and generous click targets.

Avoid clutter and unnecessary numerical information.

### Pause menu

- Resume
- Settings
- Return to Main Menu

Automatically pause gameplay when the browser tab becomes hidden or the window loses focus.

### Game-over screen

Display:

- Final score.
- Waves survived.
- Enemies killed.
- Personal high score.
- Play Again button.
- Main Menu button.

## 9. Accessibility and difficulty

Provide three difficulty settings:

- Easy
- Normal
- Hard

Difficulty must affect combat rather than control complexity.

Easy mode should provide:

- Slower enemies.
- Generous hitboxes.
- Reduced incoming damage.
- More forgiving spawn rates.

Settings should include:

- Master volume.
- Music volume.
- Sound effects volume.
- Screen shake toggle.
- Gore intensity.
- Difficulty.

Avoid mandatory timed menu interactions, small buttons, rapid flashing effects and reliance on colour alone to communicate important information.

The game should scale appropriately to different desktop resolutions while preserving its aspect ratio.

## 10. Application architecture

Use a modular, data-driven architecture.

Suggested directory structure:

```text
src/
  main.ts
  game/
    GameConfig.ts
    scenes/
      BootScene.ts
      MenuScene.ts
      GameScene.ts
      PauseScene.ts
      ResultsScene.ts
    entities/
      Enemy.ts
      Player.ts
      Weapon.ts
    systems/
      CombatSystem.ts
      EnemyManager.ts
      WaveManager.ts
      WeaponManager.ts
      EffectsSystem.ts
      AudioManager.ts
      ProgressionSystem.ts
      SaveManager.ts
    config/
      enemies.ts
      weapons.ts
      levels.ts
      difficulty.ts
    types/
    utils/
  ui/
  styles/
public/
  assets/
    backgrounds/
    enemies/
    weapons/
    effects/
    audio/
tests/
.github/
  workflows/
```

Treat this structure as guidance rather than a requirement to create unnecessary abstractions.

### Architectural requirements

- Enable strict TypeScript checking.
- Separate gameplay logic from rendering where practical.
- Use delta-time-based movement.
- Avoid unnecessary global mutable state.
- Centralise balancing parameters.
- Clean up timers, event listeners and game objects when scenes shut down.
- Prevent duplicate event registration when restarting a game.
- Keep independent gameplay logic unit-testable.
- Avoid premature abstraction and overengineering.

## 11. Persistence

Use LocalStorage to store:

- Unlocked levels.
- Unlocked weapons.
- Completed checkpoints.
- High scores.
- Player settings.
- Lifetime gameplay statistics.

Use a versioned save schema to support future updates.

Only the current schema is supported. Do not add save migrations or backwards-compatibility layers unless explicitly requested. Unsupported or invalid saves start fresh safely.

Handle missing, invalid or outdated save data gracefully.

A failed save must not prevent the player from playing.

Progress should persist across browser refreshes and deployments, provided the game remains on the same origin and browser storage is retained.

Do not require the player to manually export, import or manage save files.

## 12. Assets

Use placeholder assets during initial development.

Placeholder enemies may consist of simple geometric shapes or programmatically generated sprites.

Do not block gameplay development on artwork.

Once the core gameplay is validated, replace placeholders with cohesive stylised artwork.

### Art direction

- Dark horror atmosphere.
- Exaggerated zombie designs.
- Clearly distinguishable enemy silhouettes.
- Stylised rather than photorealistic violence.
- Strong contrast between enemies and backgrounds.
- Readable, satisfying combat animations.

All final assets must be original or appropriately licensed for redistribution.

Maintain an asset attribution file where required.

## 13. Deployment

Deploy the application using GitHub Pages.

### Requirements

- No backend infrastructure.
- No external API dependencies.
- No secrets required by the client.
- All runtime assets served from the deployed website.
- Correct asset resolution when hosted under a GitHub Pages repository subpath.
- No dependency on server-side routing.
- No mandatory CDN resources.

Configure the Vite base path appropriately for the deployment URL. Prefer relative asset references where suitable.

### GitHub Actions

Create workflows that:

**On pull requests:**

- Install dependencies using `npm ci`.
- Run TypeScript checks.
- Run linting.
- Run unit tests.
- Verify the production build.

**On pushes to main:**

- Perform the same validation.
- Build the production application.
- Upload the static build artifact.
- Deploy to GitHub Pages.

Use the official GitHub Pages deployment actions and minimum required workflow permissions.

Configure GitHub Pages to use GitHub Actions as its deployment source.

### Distribution

The final product is distributed as a website URL.

The developer will create a desktop shortcut on the player's computer.

The player must not need to interact with GitHub, download source code, install dependencies or perform updates.

Updates should become available automatically when the website is subsequently loaded or refreshed.

## 14. Implementation phases

### Phase 1 — Minimum playable prototype

Implement:

- [x] Vite and TypeScript project.
- [x] Phaser initialisation.
- [x] Responsive game canvas.
- [x] Static placeholder environment.
- [x] Mouse aiming and crosshair.
- [x] Single enemy type.
- [x] Enemy spawning and approaching movement.
- [x] Single pistol weapon.
- [x] Hit detection and damage.
- [x] Enemy death.
- [x] Player health.
- [x] Score tracking.
- [x] Game-over state.
- [x] Restart functionality.

**Acceptance criteria:** The player can open the game, shoot approaching enemies, lose health, die and restart using only the mouse.

**Completed 28 November 2026:** Phase 1 implemented with generated graphics and a mouse-only play/restart flow. Strict TypeScript checks, 10 Vitest tests, the Vite production build, and a production-build Playwright test in Microsoft Edge passed at completion. Browser coverage includes shooting, resized aiming, incoming damage, death, three restarts, refresh, and asset/runtime errors. See README.md for current setup, validation commands and remaining limitations.

### Phase 2 — Combat satisfaction

Implement:

- [x] Enemy hit reactions.
- [x] Death animations.
- [x] Blood particles.
- [x] Gunshot and impact sounds.
- [x] Muzzle flashes.
- [x] Automatic reloading.
- [x] Shotgun.
- [x] Machine gun.
- [x] Additional enemy types.
- [x] Explosive enemies.
- [x] Optional screen shake.

**Acceptance criteria:** Combat feels responsive, visually satisfying and meaningfully different between weapons.

**Completed 28 November 2026:** Added generated hit/death/blood/muzzle/explosion effects and synthesised Phaser audio; click-to-select pistol, shotgun and hold-to-fire machine gun with independent magazines and automatic reloads; runners, armoured, bloated and brute enemies; finite explosive chain reactions; and mouse-operated shake/mute toggles. Weapons were all available for testing without progression at this checkpoint. Effects are bounded and cleaned up on restart. Validation included strict TypeScript, 22 unit tests, production build, and three production browser tests in Edge covering combat effects, generated audio, reloads, held-fire cancellation, weapon switching, resized aiming, death, restart and refresh. Screenshots inspected for hit/death/explosion feedback and cleanup. Perceived combat/audio quality and balance still need intended-player playtesting.

### Phase 3 — Game structure

Implement:

- [x] Wave manager.
- [x] Difficulty scaling.
- [x] Weapon unlocks.
- [x] Boss encounters.
- [x] Main menu.
- [x] Pause menu.
- [x] Results screen.
- [x] Persistent settings.
- [x] Persistent progression.
- [x] High scores.

**Acceptance criteria:** The player can complete a structured gameplay session with progression and return later without losing saved progress.

**Completed 29 November 2026:** Implemented a finite five-wave graveyard campaign with per-wave rosters, spawn caps/intervals and speed/damage scaling. Clearing waves 1 and 2 unlocks the shotgun and machine gun. Wave 5 includes a 40-health Abomination with variable approach pace and a health bar. Between waves, the player receives up to 20 health, refilled magazines and an untimed start button. Main, pause/settings, results, high-score and New Game confirmation screens use mouse-only HTML controls. Version 1 browser saves retain checkpoints, derived weapon unlocks, mute/shake settings and the five best attempts. Continue/retry restarts the current wave from its saved beginning; partial-wave combat is intentionally not saved. Missing, malformed, unsupported and inaccessible storage is handled without preventing play. Validation covers strict TypeScript, 39 unit tests (including all five waves through combat) and six production Edge tests for progression, pause/resume, storage, menus, boss victory and previous combat behavior. Menu, pause, wave-break, results, boss and victory screenshots were reviewed. Phases 4–5 remain deferred; human balance/usability testing is still needed.

### Phase 4 — Deployment and usability

Implement:

- [x] Production build configuration.
- [x] GitHub Actions workflows.
- [ ] GitHub Pages deployment.
- [x] Fullscreen support.
- [x] Automatic pausing.
- [x] Difficulty settings.
- [x] Audio settings.
- [x] Responsive layout testing.
- [x] Save validation and recovery testing.
- [x] Cross-browser testing.
- [ ] Real-player usability testing.

**Acceptance criteria:** The intended player can independently open, play, pause, restart and resume the game without assistance.

**Phase 4 code delivered locally, 29 November 2026:** Added whole-game fullscreen with mouse-operated exit, explicit resume after focus/visibility loss, per-wave Easy/Normal/Hard balance, master/effects/music preferences, blood intensity, and compact Gameplay/Audio settings views. Music volume is retained for future tracks; no background music has been added. Storage failures remain non-blocking. The earlier migration support was removed in Phase 5 at the user's request. Phaser uses its Canvas renderer for generated 2D graphics and efficient software rendering. Build-generated PCM WAV files provide a Phaser HTML audio fallback for browsers without Web Audio. Relative production assets and the local test server are validated under `/clicker/`. ESLint, an npm lockfile and a minimal-permission GitHub Pages workflow are supplied; `npm ci` and a clean local production build were verified. Validation includes 51 unit tests and Chromium/Firefox/WebKit browser projects, with responsive settings/aiming checks at 800×600, 1280×900 and 1920×1080 and native fullscreen tests in all three engines. Settings/fullscreen screenshots were visually reviewed.

**Intentionally unperformed:** The user requested code only and prohibited credential-based remote access. No repository push, Pages configuration, remote workflow execution or publication was performed. GitHub Pages deployment therefore remains unchecked. Real-player usability testing also remains unchecked; see USABILITY_TEST.md for the manual acceptance session. Phase 5 implementation is recorded below.

### Phase 5 — Content expansion

Only begin after validating the previous phases.

- [x] Final graveyard artwork.
- [x] Additional enemy artwork.
- [x] Rocket launcher.
- [x] Additional levels.
- [x] Environmental destruction.
- [x] Additional bosses.
- [x] Endless survival mode.
- [x] Lifetime statistics.
- [x] Further combat effects.

**Phase 5 implementation, 29 November 2026:** Campaign and Endless Survival are the two primary menu cards; level selection, New Game, scores, statistics and settings are secondary. Original canvas-painted scenery and higher-resolution enemy artwork replace the initial placeholders without external asset downloads. Three five-wave locations are available in sequence: Graveyard, Abandoned Farmhouse and Forsaken Hospital, with the Abomination, Harvester and Matron bosses. The rocket launcher unlocks after graveyard wave 4; later locations and Survival begin with all four weapons. Explosive barrels and destructible barricades support bounded chain reactions and debris. Blood intensity controls persistent stains and stylised fragments; multikills and rocket trails add feedback without covering targets.

Survival uses endlessly generated, increasingly difficult waves with bounded rosters/population, boss waves and rotating environments. Wave breaks remain untimed. Survival scores are separate from campaign scores and never replace the campaign checkpoint. Lifetime statistics track actual shots/hits, kills, deaths, cleared waves, victories, survival records, destruction and active play time. Only the current save schema is accepted; save migrations and legacy compatibility code were removed at the user's request. Storage failures still allow play. The concise README remains focused on local setup. Real-player balance/usability acceptance remains a manual follow-up in USABILITY_TEST.md.

**Phase 5 validation:** ESLint, strict TypeScript, 61 unit tests and the production build passed. The full 39-case Chromium/Firefox/WebKit browser suite passed; all six focused expansion cases were then rerun successfully after correcting destructible-object hit feedback and accuracy. Final visual checks in all three engines confirmed the mode menu, a full score list with Back visible at 800×600, and hospital HUD contrast. No credentials, repository pushes or remote deployment actions were used. The first three planned environments are implemented; ruined city, laboratory and Hell remain future content. Human balance and usability testing remains pending.

## 15. Testing requirements

Unit test independent gameplay logic, particularly:

- Damage calculation.
- Weapon cooldowns.
- Reloading.
- Enemy death resolution.
- Area-of-effect damage.
- Wave completion.
- Weapon unlock conditions.
- Score calculation.
- Save serialisation, validation and recovery.

Manually verify:

- Mouse-only operation.
- Correct aiming after window resizing.
- Correct aiming in fullscreen mode.
- Repeated game restarts.
- Pause and resume behaviour.
- Browser refresh.
- Missing or corrupted save data.
- Production asset loading.
- Deployment under a repository subpath.
- Performance during large enemy waves.

Test the production build rather than relying exclusively on the development server.

## 16. Explicitly out of scope

Do not implement:

- Multiplayer.
- User accounts.
- Backend services.
- Cloud saves.
- Online leaderboards.
- Microtransactions.
- Advertisements.
- Complex inventory systems.
- Player movement.
- 3D rendering.
- Procedurally generated worlds.
- Mandatory keyboard controls.
- Desktop application packaging.

## 17. Instructions for the coding agent

Implement the project incrementally.

Begin with Phase 1 only. Do not implement later phases until explicitly instructed.

Use placeholder assets and prioritise a working gameplay loop over visual polish.

Before implementation:

1. Inspect the existing repository.
2. Identify existing conventions and dependencies.
3. Propose any necessary architectural changes.
4. Identify assumptions or blockers.

After implementation:

1. Run relevant tests and validation.
2. Verify the production build.
3. Summarise implemented functionality.
4. Identify known limitations and technical debt.
5. Provide instructions for running and testing the game locally.
6. Update the implementation checklist.

Do not silently expand the scope of the project.

When making decisions, prioritise simplicity, maintainability, performance and the intended player's experience.
