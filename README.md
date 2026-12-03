# Nakka Premier League (NPL) — Player Draft

A standalone, mobile-friendly cricket draft application for six teams, 15 rounds and 90 total selections. The app uses a local JSON player database and browser local storage. It has no paid services, external libraries or server-side database.

## Included files

- `index.html` — application screens and controls
- `styles.css` — responsive dark navy / gold interface
- `app.js` — wheel, draft rules, search, squads, undo, reset, export and persistence
- `data/players.json` — readable 114-player database (name, father's name and playing role only)
- `data/players.js` — same database bundled for direct offline/local-file startup
- `manifest.webmanifest`, `service-worker.js`, `icons/npl.svg` — installable PWA assets

## Run locally

1. Extract the ZIP archive.
2. Open the `npl-draft-app` folder.
3. For the most reliable browser experience, start a local static server in that folder:

   **Windows:** open PowerShell in the folder and run `py -m http.server 8000`

   **macOS/Linux:** run `python3 -m http.server 8000`

4. Open `http://localhost:8000` in Chrome, Edge or Safari.

The draft itself uses browser local storage and needs no account or backend. Because the player database is bundled in `data/players.js`, you can also open `index.html` directly for local drafting without running a server. The local-server method is recommended for a more consistent browser experience and is required for service-worker/PWA features.

## Draft operation

1. Press **SPIN THE WHEEL · 10 SECONDS**. The wheel animation lasts 10,000 milliseconds and stops at the selected team's segment.
2. Search by player name and choose a result from the suggestions.
3. Press **CONFIRM PLAYER PICK**. That player is removed from the available pool and the team's card updates.
4. Each team can be drawn only once in a round. After six confirmed picks, the next round becomes available automatically.
5. Tap a team card to open its dedicated squad screen. Use **Back to draft** to return.
6. **Undo last pick** restores the last player to availability. **Reset draft** clears all picks after confirmation.
7. **Export CSV** downloads the confirmed selections in a file that opens in Excel.

### Test selection dot

The tiny dot immediately to the right of the spin button arms a test selection. The next spin will select Bara Nakka Capitals if that team has not yet picked in the current round. It does not bypass the one-pick-per-team rule.

## Saving and restoring

Draft progress is automatically saved in local storage for the browser and device being used. Reopen the same website in the same browser profile to continue. Clearing browser site data, using private browsing, or switching devices/browsers can remove or hide that local save. For an important live draft, export CSV periodically as a backup.

## Publish as a website

Upload the contents of this folder (not the outer ZIP) to any static HTTPS host, such as GitHub Pages, Netlify or Cloudflare Pages. No build step is required. Set the published site root to this folder. Keep the `data`, `icons`, manifest and service-worker files at their existing relative paths. HTTPS hosting enables offline caching and PWA installation.

## Install on a phone (PWA)

- **iPhone/iPad:** open the published HTTPS site in Safari → Share → Add to Home Screen → Add.
- **Android:** open the published HTTPS site in Chrome → menu → Install app / Add to Home screen.
- On desktop Chrome/Edge, use the browser's Install control or the app's Install app button when it appears.

The PWA service worker caches the app shell and player database for offline use after the first successful load. Draft progress remains in that browser's local storage.

## Player data and privacy

The source workbook contains 114 non-empty player records. The app imports each record as a separate player ID, including the two similarly named Zainawan entries, so no source record is silently removed. The app database intentionally contains only player full name, father's name and playing role. Timestamp, age, contact number and area are not included.

## Included validation checks

Run `node tests/validate.js` from the project folder (Node.js required) to verify the 114-player database, unique player IDs, privacy-limited fields, 6-team / 15-round / 90-pick rules, wheel segment alignment, and undo/reset model checks. The application JavaScript can also be syntax-checked with `node --check app.js`.
