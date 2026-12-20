# Window Mentor Extension — Brave Browser Integration Plan
### حكيم النوافذ — إضافة المتصفح (Official Companion Extension)

> **Companion Repository:** [`JadaanDev/Window-Mentor-Extension`](https://github.com/JadaanDev/Window-Mentor-Extension.git)  
> **Local Workspace Folder:** `streamdeck-scripts/Window-Mentor-Extension/`  
> **Stream Deck Plugin Repo:** [`JadaanDev/WindowMentor`](https://github.com/JadaanDev/WindowMentor.git) (`streamdeck-scripts/ScreenDock/`)  
> **Local Bridge & Dashboard:** `http://127.0.0.1:29055/` · WebSocket `ws://127.0.0.1:29055/ws/brave`

A complete product, UX, and engineering plan for **Window Mentor Extension** — the official Manifest V3 companion extension for **Brave Browser** (and Chromium browsers) that connects over a persistent local WebSocket to **Window Mentor (`حكيم النوافذ`)** on Elgato Stream Deck, unlocking sub-50ms tab-level, audio-level, workspace, and OBS-safe privacy controls.

---

## 1. Why a Dedicated Companion Extension & Repo?

Windows Win32 APIs (`EnumWindows`, `GetWindowText`) can only see the **single active tab title** of each Brave window. They cannot inspect background tabs, read real favicons, detect which tab is playing audio, switch tabs without Alt-Tab roulette, manage Tab Groups, or hide sensitive domains during OBS recordings.

By shipping **Window Mentor Extension** in its own standalone repository (`Window-Mentor-Extension`) and folder (`Window-Mentor-Extension/`):
- **Clean separation of concerns:** Extension releases (Manifest V3 JS/HTML/CSS, Brave/Chrome Web Store zip) evolve independently from the native Windows C# Stream Deck plugin (`ScreenDock.exe`).
- **Official Extension Popup:** Acts as the official browser-side control hub with a live connection indicator and a direct **"Open Window Mentor Dashboard ↗"** launcher pointing to `http://127.0.0.1:29055/`.
- **Zero-lag local WebSocket:** Direct bidirectional messaging on `ws://127.0.0.1:29055/ws/brave` with zero cloud servers, zero telemetry, and zero Chrome DevTools Protocol (`--remote-debugging-port`) hacks.

---

## 2. Locked-In Architecture Decisions

| Decision | Final Choice | Notes |
|---|---|---|
| **Tab Favicons (`brave_tab`)** | **Real Favicons ON by default + User Choice** | Loads real site favicons onto Stream Deck keys by default (cached in-memory with LRU limit). Users can switch anytime in Extension Popup or Dashboard between **`Real Favicons`**, **`Domain Monogram Badges`**, or **`Minimal Text Only`**. |
| **Incognito / Private Windows** | **Hide Completely by default + Full User Freedom** | Hidden completely by default so private tabs never appear on Stream Deck keys or Dashboard. Settings expose full freedom: **`Hide Completely`** (default), **`Mask as Private Tab`** (blurred/generic label, no URL/favicon), **`Show Normally`**, plus independent toggles for *Hide Incognito Audio* and *Block Stream Deck Commands on Private Windows*. |
| **Transport Protocol** | **Persistent Local WebSocket (`ws://127.0.0.1:29055/ws/brave`)** | Sub-50ms tab switching and instant event push. Built natively in `ScreenDock.exe` via `.NET HttpListener.AcceptWebSocketAsync` and kept alive in MV3 via `chrome.alarms` heartbeat + automatic reconnect. |
| **Repo & Folder Structure** | **Standalone Repo `Window-Mentor-Extension`** | Lives at `c:\Users\MD-J\se\streamdeck-scripts\Window-Mentor-Extension\` → `https://github.com/JadaanDev/Window-Mentor-Extension.git`. |
| **Default Language & Branding** | **Arabic (`ar`, RTL) Default + English (`en`, LTR)** | Uses official **حكيم النوافذ — Window Mentor** Saudi red-and-white shemagh mascot (`window-mentor-logo.jpg`), Deep Obsidian (`#07090E`), Shemagh Crimson (`#E11D48`), and Glowing Cyan (`#22D3EE`). |

---

## 3. What Every Brave Button Action Can Do (Full Capability Showcase)

All Brave actions live inside the existing unified **`com.mdj.screendock.key`** action (with a new `Brave Browser` category in the Property Inspector & React Dashboard) and inherit **`ButtonStyleSdk.cs`**, **`keySafeInset`** bezel-safe framing, custom CSS themes, and unlimited multi-monitor support.

### A. Live Tab Slots & Instant Switching

| Action Role | How It Works | What Appears on the Key | 1× Tap | 2× Tap | Long Press (Hold) |
|---|---|---|---|---|---|
| **`brave_tab` (Slot Mode: Stable / Recent / Pinned)** | Just like Window Mentor's screen slots — turns a row or block of Stream Deck keys into live, auto-updating Brave tab buttons (filtered by **All Windows**, **Active Window**, **Monitor #**, or **Pinned Tabs only**). | Real favicon (or monogram if user switches), clean 2-line tab title, domain footer, **Cyan active ring** when focused, **Green speaker pulse** when audible, **Pin dot** if pinned, **Tab Group color bar** at top. | Focus exact Brave window & switch directly to that tab (<50ms) | **Pop tab out** into its own window on the opposite monitor (or send to target screen) | Mute/unmute tab (configurable: Mute, Pin, or Close) |
| **`brave_tab` (Domain / URL Bound)** | Locks a key permanently to a specific site or URL pattern (e.g., `github.com`, `studio.youtube.com`, `chat.openai.com`, `localhost:3000`). | Site favicon + live page title + count badge if multiple matching tabs exist (e.g. `×3`). | Jump straight to the matching open tab — or **open the URL** automatically if not open yet | Cycle through multiple open tabs of that same domain | Reload tab (`F5`) or open a fresh duplicate |
| **`brave_tab` (Dynamic Strip / Monitor-Linked)** | Syncs with Window Mentor's `strip_cycle` (`activeStripScreen`), showing the Brave tabs open on whichever monitor the strip is currently inspecting. | Same clean tab card with monitor badge (`Screen 1 / 2 / 3`). | Activate tab on that screen | Peek / send window behind unfocused (`HWND_BOTTOM`) | Mute or minimize window |
| **`brave_audible_tab`** | Auto-tracks whichever Brave tab is currently playing audio (YouTube, Spotify Web, X Spaces, course videos). | Playing tab favicon + title + animated-style `🔊 LIVE` or `🔇 MUTED` badge. | **Toggle Mute** on that exact background tab without leaving your IDE! | Jump straight to the playing tab | Mute **ALL** audible Brave tabs at once |

### B. Audio & Media Control (Without Leaving Your Focused App)

| Action Role | Purpose | Key Visual | 1× Tap | 2× Tap | Long Press |
|---|---|---|---|---|---|
| **`brave_mute_active`** | Instant audio kill-switch for Brave tabs. | Crimson `🔇 MUTED` vs Cyan `🔊 AUDIO (N)` count badge | Mute/unmute currently audible tab (or active tab) | **Mute ALL Brave tabs** globally | Unmute all muted tabs |
| **`brave_media_ctrl`** | Lightweight media transport for the active or pinned video/audio tab (e.g., YouTube tutorial on Screen 3 while coding on Screen 1). | Play/Pause state + site badge (YouTube, Twitch, etc.) | Play / Pause media in target tab | Skip forward (+10s) / Next track | Jump to the media tab |

### C. Tab Lifecycle & Quick Actions

| Action Role | Purpose | Key Visual | 1× Tap | 2× Tap | Long Press |
|---|---|---|---|---|---|
| **`brave_close_tab`** | Clean tab closer paired with `close_window` (`ALT+F4`). | Shemagh Crimson `× TAB` badge + active tab title snippet | Close active Brave tab (`chrome.tabs.remove`) | **Undo Close** — reopen last closed tab (`chrome.sessions.restore`) | Close all **unpinned** tabs in current window (with optional confirm) |
| **`brave_pin_tab`** | Keep critical tabs locked on the left of Brave's tab strip. | Pin icon (`PINNED` amber vs `PIN` muted) + tab title | Toggle Pin / Unpin on active tab | Duplicate active tab | Detach tab into a standalone window |
| **`brave_new_tab`** | Fast launcher for blank tab or custom preset URL. | `+ TAB` or custom preset icon + label | Open new tab in active (or target screen's) Brave window | Open preset URL in a new **window** on Screen 2/3 | Open Private/Incognito window (optional) |
| **`brave_nav`** | One-tap browser utility key (configurable mode: `Back`, `Forward`, `Reload`, `Hard Reload`, `Copy URL`, `Picture-in-Picture`). | Clean vector icon + mode label | Execute chosen nav action on active Brave tab | Secondary action (e.g. Hard Reload without cache) | Focus Brave address bar / DevTools toggle |

### D. Tab Groups & Multi-Tab Workspaces

| Action Role | Purpose | Key Visual | 1× Tap | 2× Tap | Long Press |
|---|---|---|---|---|---|
| **`brave_cycle_group`** | Binds a key to a **Brave Tab Group** (by name or color, e.g., `Dev Docs`, `Stream Prep`, `Client Work`). | Colored top accent matching Brave's exact group color + group title + tab count (`4 tabs`) | Cycle to the next tab inside that group | Switch to the next Tab Group | Collapse / Expand the group to declutter Brave |
| **`brave_workspace`** | **1-Tap Workspace Launcher** saved from the Dashboard (e.g., *"YouTube Upload Kit"*, *"Daily Dev Stack"*, *"Live Stream Prep"*). | Custom workspace icon/emoji + name + tab count | Open (or focus if already open) the entire set of tabs in one tap | Open workspace on a specific target monitor (`Screen 1 / 2 / 3`) & snap size | Close all tabs belonging to that workspace |

### E. OBS Recording & Streaming Privacy Shield

| Action Role | Purpose | Key Visual | 1× Tap | 2× Tap | Long Press |
|---|---|---|---|---|---|
| **`brave_panic_hide`** | **OBS Live-Safe Panic Button** for creators & streamers. | Shield icon: Green `SAFE` when no blocked domains are visible; pulsing Crimson `⚠️ SENSITIVE` when a blocked domain (Gmail, WhatsApp, Bank, 1Password) is active on screen! | Instantly switch away from any sensitive tab (to a safe tab or blank page) & minimize/park private windows | Move all Brave windows containing sensitive domains off your main/OBS screen to Screen 3 | Toggle **"OBS Recording Safe Mode"** (masks all non-whitelisted tab titles on Stream Deck) |
| **`brave_privacy_toggle`** | Live switch for how private/blocked domains display on Stream Deck keys. | Lock icon (`HIDE` / `MASK` / `SHOW`) | Cycle privacy mode quickly | Add **currently active tab's domain** to `hiddenDomains` blocklist in 1 tap | Open Privacy Settings in Dashboard |

### F. Real-World Creator / Dev Layouts Made Possible
- **Dev + Tutorial Setup (3 Screens):**
  - 4 `brave_tab` keys pinned to your docs, GitHub PRs, `localhost`, and AI chat → jump directly to any tab without touching the mouse.
  - 1 `brave_audible_tab` key → mute/unmute a YouTube tutorial playing on Screen 3 while staying focused inside your IDE on Screen 1.
- **Streamer / YouTuber OBS Setup:**
  - 1 `brave_panic_hide` key right next to your OBS Record toggle → turns crimson if Gmail or WhatsApp Web is accidentally exposed on Screen 1 or Screen 2, and hides it in one tap.
  - 1 `brave_workspace` ("Stream Prep") → opens YouTube Studio, Twitch/Stream Chat, Analytics, and Notes on Screen 3 in a single press.

---

## 4. Official Extension Popup (`popup.html`) Design

Clicking the **Window Mentor Extension** icon in Brave's toolbar opens a sleek, Arabic-first (RTL default, `AR / EN` toggle) official companion popup (`360px` wide) styled to match the Window Mentor Stream Deck Dashboard:

```text
┌──────────────────────────────────────────────┐
│ [Shemagh Logo] حكيم النوافذ — إضافة المتصفح   │
│ Official Window Mentor Stream Deck Extension │
│ [AR / EN]                 ● متصل (14ms WS)   │
├──────────────────────────────────────────────┤
│  🚀 فتح لوحة تحكم حكيم النوافذ (Dashboard) ↗ │  <-- Primary CTA -> http://127.0.0.1:29055/#brave
├──────────────────────────────────────────────┤
│  التبويبات المزامنة: 18   |   الصوت: 1 نشط    │
│  [🔇 كتم كل التبويبات]  [🛡️ إخفاء هذا الموقع] │
├──────────────────────────────────────────────┤
│  ▸ مظهر الأزرار (Key Display)                │
│    أيقونات المواقع (Favicons):               │
│    [● الأيقونات الحقيقية (افتراضي)]          │
│    [○ شارة الحروف (Monogram)]  [○ نص فقط]    │
├──────────────────────────────────────────────┤
│  ▸ الخصوصية والتصفح الخفي (Incognito & OBS)  │
│    نوافذ التصفح الخفي:                       │
│    [● إخفاء كامل (افتراضي)]                  │
│    [○ إخفاء العنوان (Masked)]  [○ عرض عادي]  │
│    [✓] إخفاء صوت التصفح الخفي                │
│    [✓] منع أوامر Stream Deck على الخفي       │
├──────────────────────────────────────────────┤
│  ▸ الاتصال المحلي (Local Bridge)             │
│    ws://127.0.0.1:29055/ws/brave             │
│    رمز الاقتران (Token): [••••••••••••] [نسخ] │
└──────────────────────────────────────────────┘
```

### Popup Capabilities
1. **Official Dashboard Bridge:** Big primary CTA button **"فتح لوحة تحكم حكيم النوافذ / Open Window Mentor Dashboard ↗"** opening `http://127.0.0.1:29055/#brave` in a tab (or focusing it if already open!).
2. **Offline Helpful State:** If Stream Deck / `ScreenDock.exe` isn't running, the status pill turns amber (`Plugin Offline`) with a 1-click **"Reconnect"** button and link to [`github.com/JadaanDev/WindowMentor`](https://github.com/JadaanDev/WindowMentor).
3. **Instant Domain Shield:** Detects the currently active tab's hostname (e.g., `mail.google.com`) and offers a 1-click **"إخفاء هذا الموقع / Hide this domain"** button.
4. **Full Settings Freedom:** Every user preference (Favicon style, Incognito mode, Incognito audio/command lock, custom local port, language `ar`/`en`, pairing token) is stored in `chrome.storage.local` and synced over the WebSocket to `ScreenDock.exe` so the Stream Deck Dashboard and Extension Popup always stay in sync.

---

## 5. System Architecture & Local WebSocket Protocol

```mermaid
flowchart LR
    SD["Elgato Stream Deck\n(Window Mentor Keys)"] <-->|"Stream Deck SDK v2\nLocal WebSocket"| Core["ScreenDock.exe\n(127.0.0.1:29055)"]
    Dash["Window Mentor Dashboard\nhttp://127.0.0.1:29055/"] <-->|"REST + Live State"| Core
    Ext["Window Mentor Extension (MV3)\nbackground.js + popup.html"] <-->|"Persistent WebSocket\nws://127.0.0.1:29055/ws/brave\n(?token=...)"| Core
    Ext <-->|"chrome.tabs / tabGroups\nwindows / sessions / storage"| Brave["Brave Browser\n(Tabs, Audio, Favicons, Groups)"]
```

### Why Persistent Local WebSocket Wins
- **Sub-50ms Latency:** Pressing a `brave_tab` key sends a tiny JSON frame directly down an already-open TCP socket to `background.js` — no polling interval delay, no HTTP handshake overhead.
- **Native .NET Support (Zero Extra NuGet Dependencies):** `DashboardServer.cs` already runs `System.Net.HttpListener` on `127.0.0.1:29055`. On Windows 10/11, `ctx.IsWebSocketRequest` + `ctx.AcceptWebSocketAsync(null)` handles full RFC 6455 WebSockets directly inside `csc.exe` (.NET Framework 4.x).
- **MV3 Service Worker Keepalive:** Chrome/Brave MV3 service workers normally sleep after 30s of inactivity. The extension uses a lightweight `chrome.alarms` 25-second ping + WebSocket `ping/pong` heartbeat (`{ "type": "ping" }`) and exponential backoff reconnect (`1s → 2s → 5s`) so the connection stays rock-solid all day.

### WebSocket Message Schema

#### Extension → Plugin (`ScreenDock.exe`)
- `hello`: `{ "type": "hello", "version": "1.0.0", "browser": "brave", "settings": { ... } }`
- `state_snapshot`: Full sanitized list of windows, tabs (`id`, `windowId`, `index`, `title`, `url`, `domain`, `active`, `pinned`, `audible`, `muted`, `incognito`, `groupId`, `favIconDataUrl`), and tab groups (`id`, `title`, `color`, `collapsed`).
- `tab_delta`: Lightweight incremental update on `tabs.onActivated`, `tabs.onUpdated`, `tabs.onRemoved`, `tabs.onMoved`, `windows.onFocusChanged`.
- `settings_sync`: Pushes user changes made inside `popup.html` (favicon mode, incognito policy, hidden domains, language).
- `command_ack`: `{ "type": "command_ack", "reqId": "...", "ok": true, "latencyMs": 11 }`

#### Plugin (`ScreenDock.exe`) → Extension
- `command`: `{ "type": "command", "reqId": "...", "action": "activate_tab" | "close_tab" | "reopen_closed" | "toggle_mute" | "mute_all" | "toggle_pin" | "duplicate_tab" | "detach_tab" | "cycle_group" | "toggle_group_collapse" | "open_workspace" | "panic_hide" | "new_tab" | "nav" | "media_ctrl", "payload": { ... } }`
- `settings_update`: Syncs changes made in the Stream Deck Dashboard (`http://127.0.0.1:29055/`) back to the extension popup.
- `pong`: Heartbeat reply with active Stream Deck key count and plugin version.

### Companion REST Endpoints (Health, Pairing & Dashboard)
| Endpoint | Method | Purpose |
|---|---|---|
| `/ws/brave?token=<token>` | `WS` | Persistent bidirectional real-time bridge between Extension and `ScreenDock.exe` |
| `/api/brave/state` | `GET` | Returns live sanitized Brave state + connection status + latency for Dashboard & diagnostics |
| `/api/brave/command` | `POST` | Allows Dashboard UI or external MCP/automation tools to trigger Brave commands |
| `/api/brave/pair` | `GET/POST` | Reads or rotates the local pairing token |
| `/api/brave/settings` | `GET/POST` | Reads or updates Brave privacy, favicon, and workspace settings |

---

## 6. Security & Minimal Permissions

- **Manifest V3 Permissions:** `["tabs", "tabGroups", "windows", "sessions", "storage", "alarms"]`
- **Host Permissions:** `["http://127.0.0.1:29055/*", "ws://127.0.0.1:29055/*"]` only.
- **No `<all_urls>`, No Content Scripts by default:** The extension cannot read page DOM, cookies, passwords, or form inputs. *(Optional `scripting` permission only if the user explicitly enables `brave_media_ctrl` play/pause injection on media tabs — requested dynamically via `chrome.permissions.request`.)*
- **Local-Only Auth:** WebSocket handshake validates `?token=<local-token>` against `config.json` and rejects non-loopback origins.

---

## 7. Repository & Folder Layout

### Repo 1: `Window-Mentor-Extension` (Standalone)
**Path:** `c:\Users\MD-J\se\streamdeck-scripts\Window-Mentor-Extension\`  
**GitHub:** `https://github.com/JadaanDev/Window-Mentor-Extension.git`

```text
Window-Mentor-Extension/
├── manifest.json              # Manifest V3 definition (Brave & Chromium)
├── README.md                  # Bilingual AR/EN install & usage guide
├── PLAN.md                    # Full architecture & feature roadmap
├── LICENSE                    # MIT License
├── assets/
│   └── window-mentor-logo.jpg # Official Saudi shemagh mascot
├── icons/                     # Generated 16x16, 32x32, 48x48, 128x128 PNGs
├── src/
│   ├── background.js          # MV3 service worker: WebSocket client, keepalive, Chrome API router
│   ├── privacy.js             # Incognito policy & hiddenDomains filter engine
│   ├── favicon-cache.js       # Smart favicon fetcher/downscaler (32x32 PNG data URI cache)
│   ├── i18n.js                # Arabic (RTL default) & English (LTR) strings
│   └── popup/
│       ├── popup.html         # Official Companion Popup + Dashboard CTA
│       ├── popup.css          # Obsidian + Shemagh Crimson + Cyan RTL/LTR styling
│       └── popup.js           # Live status, Dashboard launcher, instant settings
└── scripts/
    └── pack.ps1               # Packages clean release zip for Brave/Chrome Web Store
```

### Repo 2: `WindowMentor` (Stream Deck Plugin Updates)
**Path:** `c:\Users\MD-J\se\streamdeck-scripts\ScreenDock\`  
**GitHub:** `https://github.com/JadaanDev/WindowMentor.git`

```text
src/
├── BraveBridge.cs             # WebSocket server handler, tab snapshot store, favicon cache, command dispatcher
├── DashboardServer.cs         # Routes /ws/brave + /api/brave/* endpoints
├── KeyRenderer.cs             # Renders brave_* key roles with favicons, audible pulse, group color bar, privacy badges
├── WindowManager.cs           # Combines Brave window matching with multi-monitor detach/snap actions
└── Config.cs                  # Persists braveToken, braveSettings, hiddenDomains, workspaces
dashboard/
└── src/components/
    └── BraveTab.tsx           # New "Brave Tabs" section in React + Tailwind v4 Dashboard
```

---

## 8. Phased Rollout Roadmap

| Phase | Repos Touched | Deliverables |
|---|---|---|
| **Phase 1 — Core WebSocket Bridge & Official Popup** | `Window-Mentor-Extension` + `WindowMentor` | MV3 extension (`manifest.json`, `background.js`, `popup.html` with Dashboard CTA, AR/EN UI, favicon & incognito settings) + `BraveBridge.cs` WebSocket server (`ws://127.0.0.1:29055/ws/brave`) + `brave_tab` (real favicons default ON) & `brave_close_tab`. |
| **Phase 2 — Audio, Groups & OBS Privacy Shield** | `Window-Mentor-Extension` + `WindowMentor` | `brave_audible_tab`, `brave_mute_active`, `brave_pin_tab`, `brave_cycle_group`, `brave_panic_hide`, `brave_privacy_toggle`, full Incognito privacy controls & `hiddenDomains` sync. |
| **Phase 3 — Dashboard Brave Tab & Workspaces** | `WindowMentor` | React **Brave Tabs** manager inside `http://127.0.0.1:29055/#brave`, Workspace Builder (`brave_workspace`), `brave_new_tab`, `brave_nav`, and optional `brave_media_ctrl`. |
| **Phase 4 — Packaging & Dual Release** | Both Repos | Ship **`Window Mentor Extension v1.0.0`** (release zip + Brave install guide) alongside **`Window Mentor v2.0.0`** Stream Deck plugin release. |
