# 🏁 RC Car Race Timer

A small single-page app for timing RC car competition runs and keeping a leaderboard.
Built as plain HTML/CSS/JS — no build step, no dependencies, works offline once loaded. Perfect for GitHub Pages and for use on a phone at the track.

## Features

- **Racer name** entry (plus an optional **base score**, so penalties have something to deduct from; defaults to 0)
- **Start Timer / Stop & Record Run** — centisecond stopwatch. Time is computed from real timestamps, so the recorded time stays accurate even if the browser throttles a background tab
- Penalty/bonus buttons (active while a run is in progress):
  - Hit Gate → −5 pts
  - Hand of God → −10 pts
  - Completed Extra Credit → +10 pts
  - ↩ Undo last adjustment (for fat-finger taps)
- **Leaderboard** — every recorded run with its time, penalty counts and final score. Sort by fastest time, highest score, or most recent. Delete individual runs (✕) or clear everything
- Runs are saved in the browser's `localStorage`, so they survive page refreshes and restarts

## Mobile / phone friendly

- Single-column layout on phones; full-width buttons with large touch targets
- No accidental zoom: inputs are ≥16px and double-tap-zoom is disabled on controls
- Dark theme-color + home-screen meta tags, so it looks native when you "Add to Home Screen"
- Notch-safe bottom padding (safe-area insets)
- The leaderboard table scrolls horizontally on narrow screens if needed

## Files

| File         | Purpose                                        |
| ------------ | ---------------------------------------------- |
| `index.html` | Page structure                                 |
| `styles.css` | Styling (dark, high-contrast for outdoor use)  |
| `app.js`     | Timer, scoring and leaderboard logic           |

## Try it locally

Just double-click `index.html` — no server needed.

## Publishing on GitHub Pages

1. Push this folder to your repository (e.g. at the path `/RC Timer`).
2. In the repo, go to **Settings → Pages**.
3. Under *Build and deployment*, set **Source** to **Deploy from a branch**.
4. Choose your default branch (usually `main`) and select the **`/RC Timer`** folder next to it.
5. Click **Save**. Your app will be live at:

   ```
   https://<your-username>.github.io/<repo-name>/
   ```

## Notes for race day

- Data lives in each device/browser separately — if you switch phones or tablets mid-event, the leaderboard does not move with it. Stick to one scoring device (or consider adding a CSV export/import later).
- No internet is required while running — once the page has loaded, everything works offline.
