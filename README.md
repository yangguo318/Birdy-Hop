# Birdy Hop

Birdy Hop is a portrait WeChat Mini Program game built with native JavaScript and Canvas 2D. The runtime UI follows the four visual references in `output/ui-concepts`.

## Run locally

1. Open WeChat Developer Tools.
2. Import this directory as a Mini Program project.
3. Confirm the `appid` in `project.config.json` matches the Mini Program account used for development.
4. Compile and open `pages/game/game`.

## Controls

- Tap the play field to start and flap.
- Use the top-right buttons to toggle feedback or pause.
- The pause panel supports resume, restart, and return to ready state.
- The result panel supports immediate replay and WeChat sharing.

Best score and feedback preference are stored locally with `wx.setStorageSync`. Entering the background automatically pauses active gameplay.

## Verification

Run core tests with a local Node.js installation:

```powershell
npm test
```

The tests cover state transitions, collision boundaries, obstacle gap constraints, single scoring, and best-score updates.

## Runtime configuration

The Mini Program uses Skyline with the glass-easel component framework. The required application-level options are kept together in `app.json`; pages inherit them without duplicating renderer settings. See `DEVELOPMENT_PLAN.md` for the configuration rationale and compatibility constraints.
