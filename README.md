# Deathrun

A multiplayer 3D browser obstacle-course game built with Three.js and Supabase Realtime. Designed as a static site for GitHub Pages so desktop and iPad Safari players can play together in the same room.

## Overview

- **Two Roles**: Runners race from the start pad to the checkered finish arch while one Trapper watches from an elevated sky booth and activates traps on cooldowns.
- **Sliding Mechanic**: Sprint and slide under sweeping bars, closing gates, spike ceilings, and low crusher tunnels, chain slide-jumps across gaps, boost down sloped ramps, and survive icy floors and tilting ramps.
- **5 Toy-Box Sky Maps**: Candy Cloud Circuit, Lava Lollipop Ridge, Windup Toy Workshop, Frosty Fizz Peaks, and Crayon Canyon. Every round builds a seeded, guaranteed-completable randomized trap layout.
- **Cross-Device Play**: Works on desktop browsers (keyboard + mouse) and iPad Safari (multi-touch virtual joystick, Jump/Slide/Sprint buttons, tappable trap controls, safe-area insets, Add to Home Screen support).

## File Structure

- `index.html` - Application shell, menus, lobby, HUD, touch controls, modals, and iPad Safari meta tags.
- `style.css` - Toy-block board-game UI styling, safe-area insets, dynamic viewport sizing, and touch hygiene.
- `game.js` - Three.js 3D engine, flat-shaded blocky characters, Runner physics and slide mechanics, Trapper camera, match state machine, and Customize 3D preview.
- `maps.js` - The 5 themed maps, deterministic seeded PRNG, guaranteed-completable course planner, and instanced low-poly environment meshes.
- `traps.js` - All 11 traps (Sweep Bar, Close Gate, Spike Roof, Ice Floor, Tilt Ramp, Boost Trap, Rail Slide, Crush Tunnel, Drop Tiles, Toy Hammer, Push Wall).
- `network.js` - Supabase Postgres + Realtime (Presence and Broadcast) networking, public server list, private room codes, host migration, Safari background reconnect, and Local Tab Mode fallback.
- `controls.js` - Unified desktop keyboard/mouse, iPad Bluetooth keyboard, and multi-touch input controller.
- `icons.js` - Custom toy-block outlined SVG icons and strict emoji-stripping text sanitizers.
- `audio.js` - Procedural Web Audio sound effects with first-gesture unlock for Safari.
- `config.js` - Supabase Project URL and public anon key settings.
- `manifest.json` - Web App Manifest for fullscreen iPad Home Screen installation.
- `supabase-setup.sql` - SQL script to create the `rooms` table, indexes, RLS policies, and stale-room cleanup function.

---

## Controls

### Desktop (Keyboard and Mouse)
- **Move**: `W A S D` or Arrow keys
- **Jump**: `Space` (jump mid-slide for a momentum-preserving Slide-Jump)
- **Sprint**: `Shift`
- **Slide**: `C` or `Left Ctrl` while sprinting/moving
- **Camera**: Drag mouse on canvas or press `Q` / `E` (camera also gently auto-follows)
- **Trapper**: Press keys `1` through `8`, click trap buttons along the bottom, or click traps directly in the 3D view. Use `A` / `D` or drag to pan along the course.

### iPad / Touch Devices
- Touch controls appear automatically on touch screens (Bluetooth keyboards also keep working at the same time).
- **Runner**: Virtual joystick on the left (pushing fully forward auto-sprints), large **Jump**, **Slide**, and **Sprint** buttons on the right. Drag open space on the canvas to adjust camera angle.
- **Trapper**: Tap the numbered trap buttons along the bottom or tap any trap directly in the 3D view. Use **Pan Start**, **Pan Finish**, drag, or **Auto-Follow Leader**.
- Open **Settings** (gear icon) to adjust touch button size, swap joystick left/right, change camera sensitivity, set quality (`Auto`, `High`, `Low`), or toggle sound.

---

## Step 1: Set Up Supabase (Free Realtime Backend)

Supabase handles the public server browser, private room codes, live player sync, and trap triggers.

1. Create a free account and project at [https://supabase.com](https://supabase.com).
2. In your Supabase project dashboard, open **SQL Editor** in the left sidebar.
3. Click **New query**, paste the full contents of `supabase-setup.sql` from this repository, and click **Run**.
   - This creates the `public.rooms` table, indexes on `is_public`, `updated_at`, and `code`, Row Level Security (RLS) policies for anonymous multiplayer clients, and the `cleanup_stale_rooms()` helper function.
4. Confirm **Realtime** is enabled (it is enabled by default on new Supabase projects; you can check under **Project Settings -> API** and **Realtime**). Broadcast and Presence channels work automatically without needing database replication enabled on `rooms`.
5. Go to **Project Settings -> API** and copy:
   - **Project URL** (looks like `https://xxxxxxxxxxxx.supabase.co`)
   - **anon public** API key (safe to include in a static site because RLS controls access)
6. Open `config.js` and paste your values:
   ```js
   export const DEFAULT_CONFIG = {
     SUPABASE_URL: 'https://YOUR-PROJECT-ID.supabase.co',
     SUPABASE_ANON_KEY: 'YOUR-ANON-PUBLIC-KEY',
   };
   ```
   Alternatively, you can leave `config.js` blank during local testing and enter the URL and anon key inside the game's **Settings -> Online Server** panel.

---

## Step 2: Deploy to GitHub Pages

Because Deathrun uses only static files (HTML, CSS, ES modules, and CDN builds of Three.js and Supabase JS), no build step is required.

1. Push this repository (including your updated `config.js`) to GitHub.
2. On GitHub, open your repository and go to **Settings -> Pages**.
3. Under **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: choose your main branch (for example `main`) and folder `/ (root)`.
4. Click **Save**.
5. After 1-2 minutes, GitHub Pages publishes the site at:
   `https://<your-username>.github.io/<your-repo-name>/`
6. Open that HTTPS URL on both desktop and iPad to play together in the same room.

---

## Step 3: Test Locally with Two Browser Tabs

You can test full multiplayer right away on your computer using two browser tabs:

1. Start a lightweight static web server in the repository folder (ES modules require HTTP rather than `file://`):
   ```bash
   python3 -m http.server 8080
   ```
2. Open `http://localhost:8080` in **Tab 1** and again in **Tab 2**.
   - If you have not entered Supabase keys yet, the top-right badge shows **Local Tab Mode** (uses `BroadcastChannel` + `localStorage` to connect tabs in the same browser).
   - Once your Supabase keys are configured, the badge shows **Supabase Online** and rooms work across different browsers, computers, and iPads.
3. In **Tab 1**:
   - Optionally open **Customize** to pick a name and candy body color.
   - Click **Host Game**, enter a room name, leave it **Public** (or pick **Private** to test room codes), and click **Create Room**.
4. In **Tab 2**:
   - Click **Play** to see the room in the Public Servers list and click **Join** (or click **Join by Code** and enter the 5-letter code shown in Tab 1's lobby).
5. In **Tab 1** (the Host), the **Start Match!** button unlocks once 2 players are in the room. Click **Start Match!**
6. One tab plays as the **Trapper** (press `1`-`8` or click traps) while the other plays as a **Runner** (`WASD`, `Space`, `Shift`, `C` / `Left Ctrl` to slide). Roles rotate automatically on Round 2.

---

## Step 4: Test on an iPad (and Add to Home Screen)

To play between an iPad and a desktop computer in the same room, make sure Supabase is configured (Step 1) and the site is served over HTTPS (GitHub Pages in Step 2).

1. Open your GitHub Pages URL in **Safari** on your iPad.
2. Rotate your iPad to **landscape** orientation (if you enter a round in portrait, a friendly Rotate Your iPad card reminds you).
3. Tap anywhere on the screen to unlock Web Audio sound effects (use the speaker icon in the top-right corner or HUD to mute anytime).
4. Join the same public room or enter the room code hosted on your desktop browser (or host from the iPad and join from desktop).
5. Verify touch play:
   - Use the left virtual joystick to move (push fully forward to auto-sprint) and tap **Jump** and **Slide** on the right at the same time.
   - When it is your turn as Trapper, tap the numbered trap cards along the bottom or tap traps directly in the 3D scene.
   - Lock the screen briefly (under 20 seconds) and return to verify automatic reconnect.

### Add to Home Screen for Fullscreen Play on iPad
1. With the game open in iPad Safari, tap the **Share** icon (square with upward arrow) in Safari's top toolbar.
2. Scroll the share sheet and tap **Add to Home Screen**.
3. Confirm the name **Deathrun** and tap **Add**.
4. Launch **Deathrun** from your iPad Home Screen icon to play in standalone fullscreen mode without Safari's address bar.
