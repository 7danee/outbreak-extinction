<p align="center">
  <img src="media/readme-header.png" alt="Outbreak Extinction" width="100%">
</p>

<p align="center">
  <b>A standalone extinction-style survival / PvP gamemode for FiveM.</b><br>
  Loot zones · Redzone &amp; Darkzone PvP · Zombies · Persistent locker · Crafting · Vehicles · Crews<br>
  TypeScript (client + server) · React NUI · MySQL bundled — no framework required.
</p>

---

> [!WARNING]
> **This is an unfinished gamemode and parts of it are untested.**
> I'm releasing it for free and as-is because I no longer have a use for it.
> It boots, persists and plays, but several systems were only tested by a single
> player or never tested in-game after their last change (see
> [Known issues & untested parts](#known-issues--untested-parts)).
> Expect bugs, treat it as a solid base to build on — not a finished product.

---

## Screenshots

| | |
|---|---|
| ![Landing](media/screenshots/landing.png) | ![Deploy](media/screenshots/hub-deploy.png) |
| ![Inventory & locker](media/screenshots/hub-inventory.png) | ![Crafting](media/screenshots/hub-crafting.png) |
| ![Outstore](media/screenshots/hub-outstore.png) | ![Leaderboard](media/screenshots/hub-leaderboard.png) |

<sub>UI screenshots from the browser preview with demo data.</sub>

<p align="center"><img src="media/features.png" alt="Features" width="100%"></p>

## Features

**The loop:** connect → pick a permanent operator name → build your character →
choose a zone → loot, fight, survive → stash your gear in the locker before you
die, because **death drops everything you carry**.

- **Branded loadscreen → login → lobby** — seamless hand-off, scenic lobby camera,
  the character only spawns when you deploy.
- **Zones** — Safe / Redzone / Darkzone with live HUD. No PvP and invincibility
  inside safe zones.
- **Server-authoritative inventory** — slots, weight, stacking, durability,
  drag &amp; drop, double-click to use.
- **Persistent locker** — 100 safe slots in the lobby. Your bag is lost on death,
  the locker never is.
- **Loot points** with weighted loot tables and respawn timers.
- **Loot events** — timed airdrops and a cargo ship with map blips and countdown HUD.
- **Zombies** — client-side AI in combat zones.
- **Combat** — real GTA weapons from inventory items, ammo from ammo items,
  server-side kill arbiter (distance + rate limit), equipped weapons are restored
  on redeploy.
- **Crafting** — recipes pull materials from bag + locker.
- **Vehicles** — vehicle items spawn a car; get out and it packs itself back into
  your bag after 2 seconds.
- **Progression** — XP, levels, Extinction Points leaderboard, cash and G-Coins.
- **Outstore** — spend G-Coins (earned by playing) on vehicles, gear and ammo.
- **Player marketplace** — escrowed listings, offline payouts, market tax.
- **Crews &amp; friends** — create/join/leave, owner can rename and kick.
- **Character editor** — male/female freemode, heritage, hair, face features.
- **Discord** — Discord id stored per player, optional avatar in the profile.
- **Settings** — interaction hints, crosshair, streamer mode, reduce motion, HUD scale.
- **Content lives in the database** — zones, spawns, loot points, loot tables,
  items and events are editable rows, no code changes needed.

## Requirements

- A recent **FXServer** artifact with **OneSync enabled** (`set onesync on`).
- **MySQL or MariaDB** (recommended). The driver is bundled — **no oxmysql needed**.
  Without a database the resource runs in memory-only mode (nothing persists).
- No framework (ESX/QBCore) — it is a standalone gamemode. It was only ever run as
  the **only** gamemode on a server; combining it with other frameworks or spawn
  scripts is untested.

## Installation

1. Download `outbreak-extinction.zip` from the
   [latest release](https://github.com/7danee/outbreak-extinction/releases/latest).
2. Extract it into your server's `resources/` folder
   (you should end up with `resources/outbreak-extinction/fxmanifest.lua`).
3. Add to `server.cfg` — the convars **before** the `ensure`:

```cfg
set onesync on

# Database (created automatically if it does not exist)
set obext_mysql "mysql://user:password@127.0.0.1:3306/outbreak"

# Optional: Discord avatars in the profile (bot token, no special intents needed)
# set obext_discord_token "YOUR_BOT_TOKEN"

# Admin commands (see below)
add_ace group.admin command.obext_gcoins allow
add_ace group.admin command.obext_cash allow
add_ace group.admin command.obext_give allow

ensure outbreak-extinction
```

4. Start the server. On first start the resource creates all tables and seeds the
   game content. Watch the console for:

```
[outbreak-extinction] MySQL connected — persistence enabled.
[outbreak-extinction] content loaded from DB: 3 zones, …
```

> Convars are only read when the **whole server** starts. After changing them,
> restart FXServer — `restart outbreak-extinction` is not enough.

## Controls

| Key | Action |
|---|---|
| `Caps Lock` | Toggle inventory (mouse appears) |
| `E` | Loot / interact |
| `F1` | Despawn back to the lobby menu |
| `F2` | Re-open the lobby menu (fallback) |
| Double-click item | Use (bag) · store / take (lobby locker) |

All keys can be rebound in *Settings → Key Bindings → FiveM*.

## Admin commands

Run from the server console (without `/`) or in chat with the ACE permissions above.

| Command | Description |
|---|---|
| `obext_gcoins <id> <amount>` | Add (or remove with a negative amount) G-Coins |
| `obext_cash <id> <amount>` | Add or remove cash |
| `obext_give <id> <itemId> [qty]` | Give an item (bag first, locker if full) |

Item ids: `weapon_pistol`, `weapon_smg`, `weapon_carbine`, `ammo_pistol`,
`ammo_rifle`, `armor_plate`, `medkit`, `bandage`, `scrap_metal`, `electronics`,
`water_bottle`, `canned_food`, `veh_kuruma`, `veh_bifta`, `veh_sultan`.

## Economy

- **Cash** — level-ups, marketplace sales. Spent on the marketplace.
- **G-Coins** — 500 to start, then earned from level-ups, kills, zombie kills and
  looting. Spent in the Outstore and on name changes (750).
- **Extinction Points** — leaderboard score.

All values live in `ProgressionConfig` in `src/shared/config.ts`; Outstore prices
in `src/shared/store.ts`, recipes in `src/shared/crafting.ts`.

## Editing content

Zones, spawn points, loot points, loot tables, items, weapon mappings and loot
events are stored in the `game_*` tables. Empty tables are seeded from the code
defaults on first start. Edit the rows, then restart the resource. The server pushes
zones and the item catalogue to every client, so markers, spawns and item labels
follow the database. Full schema: [`sql/database.sql`](sql/database.sql).

> New items added in `src/shared/items.ts` show up automatically even if the
> database was seeded earlier. Changing an *existing* item (e.g. its weight) must
> also be done in `game_items`, because the database wins.

## Building from source

Node.js 20+ required.

```bash
git clone https://github.com/7danee/outbreak-extinction
cd outbreak-extinction
npm install
npm --prefix web install

npm run build:all   # client + server bundle (dist/) and NUI (web/dist/)
npm run package     # release/outbreak-extinction.zip, ready to drop in
npm run dev:web     # NUI in the browser with mock data (http://localhost:5174)
```

Optional: `npm run deploy` copies the build into a server folder — set
`OBEXT_DEST=<path>` or create `deploy.local.json` with `{ "dest": "<path>" }`.

```
src/shared   config, items, recipes, store, events, types (no natives)
src/client   spawn, zones, loot, zombies, vehicles, appearance, NUI bridge
src/server   players + DB, inventory, loot, market, crews, combat, admin
web/         React NUI (single self-contained index.html via Vite)
web-load/    branded loadscreen
sql/         reference schema (tables are created automatically)
```

## Known issues & untested parts

Honest status at release (v0.9.0):

- **Untested in-game after their last change:** Outstore purchases, crew rename /
  kick, the settings effects, the Caps Lock inventory toggle, admin commands and
  G-Coin rewards.
- **Only tested alone, never with several players:** PvP kill credit, crews,
  friends, buying/selling between players, contested airdrops.
- **Unfinished / missing:** prestige is shown but cannot be gained, no kill feed,
  no battle pass, no admin panel, only three zones are seeded, Outstore cosmetics
  don't exist, no sounds, no localisation (English UI only).
- Balance (loot tables, prices, rewards, zombie density) was never tuned with real
  players.

Issues and pull requests are welcome.

## Brand kit

Logos, a FiveM server icon (96×96) and a server-list banner (1865×108) are in
[`media/brand/`](media/brand/BRAND.md) — also attached to every release as
`outbreak-extinction-brandkit.zip`.

## License

[Outbreak Extinction License](LICENSE) — free to use and modify, also on servers
that accept donations. **Selling it, putting it behind a paywall or escrow, or
bundling it into paid products is not allowed.** Keep the copyright notice and a
link to this repository. **The name "Outbreak Extinction" stays** — no renaming or
rebranding, and the name/logo in the loadscreen and login must remain (you may add
your own server name next to it).

## Credits

Made by [7danee](https://github.com/7danee). Inspired by the classic
extinction-style survival servers. Fonts: Poppins &amp; Inter (SIL OFL 1.1).
Icons: Font Awesome Free.
