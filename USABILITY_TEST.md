# Intended-player usability check

**Status: not run.** Automated browser tests do not complete this checklist.

Start the local production preview with `npm run build` and `npm run preview`, or use the live URL after a separate deployment. Give the intended player a browser bookmark/desktop shortcut. Ask them to try these tasks using only the mouse, without explaining the interface first.

- [ ] Open the game and identify Campaign and Endless Survival as the primary choices; click Play Campaign independently.
- [ ] Recognise approaching enemies, aim, shoot and understand the health display.
- [ ] Clear wave 1, recognise the shotgun unlock and start the next wave without feeling rushed.
- [ ] Select the shotgun and, after wave 2, hold the mouse button to use the machine gun.
- [ ] Understand the empty-magazine/reloading feedback without attempting a keyboard reload.
- [ ] Pause, open Settings, choose Easy, adjust volume/particles and return to the fight.
- [ ] Enter fullscreen and leave it using the on-screen button; aim correctly in both views.
- [ ] Switch to another browser tab/window during combat. Return and confirm that the game waits for Resume.
- [ ] Die, read the results and use Play Again to retry the saved wave.
- [ ] Refresh/reopen the same website and use Continue Campaign; understand that the unfinished wave restarts.
- [ ] Open New Game, then Cancel, and confirm the saved campaign remains available.
- [ ] Read High Scores and return to the main menu independently.
- [ ] Start Survival, use all four weapons and confirm that returning to Campaign keeps the campaign checkpoint.
- [ ] Use the rocket launcher, recognise automatic reloading and blow up a barrel near enemies.
- [ ] Complete the graveyard, find the unlocked farmhouse and recognise the new boss and environment.
- [ ] Find the secondary Statistics screen and return to the mode choices.

Record observations before changing the UI:

| Field | Notes |
|---|---|
| Tester / date | Not yet recorded |
| Browser / screen resolution | |
| Tasks needing assistance | |
| Text/buttons that were unclear or hard to see | |
| Comfortable difficulty, sound and gore settings | |
| Fatigue, aiming or timing issues | |
| Follow-up changes and retest result | |

Mark “Real-player usability testing” complete in IMPLEMENTATION_PLAN.md only after this session has actually occurred and any blocking issues have been resolved.
