## Merged build

Windows Simulator Tester now merges Beta Stable (36.0.26300.1234), Dev Feature Update (36.0.26320.3104) and Tester (36.0.26310.2102). The repository is public.

|                                                                |                                                                                                                                                               |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current build: \*\*36.0.26350.2013 — Power Tools Edition\*\*. Mouse gestures, global search, real-image Paint, Ctrl+C/V/S/Z shortcuts, version rollback, a mini compiler and live syntax checking — on top of the merged `all.py` / `all.js` source and System Center. Every earlier release is carried forward. |

## Project identity

- **Product:** Windows Simulator Tester
- **Channel:** Tester (merged) · Alpha | Unstable
- **Version:** 36.0.26350.2013
- **Repository:** Windows-Simulator-Tester

## Quick start

Double-click `outputs/web/启动（需本地服务器）.bat`, or run:

```bat
cd outputs\web
python serve.py
```

Then open **<http://127.0.0.1:8765/index.html>** — the `:8765` port is required. Visiting `http://127.0.0.1` alone means port 80 and will show `ERR_CONNECTION_REFUSED`. If 8765 is occupied, use `set W11SIM_PORT=8791 && python serve.py` and open `http://127.0.0.1:8791/index.html`.

WARNING  
This is using AI to create project！

## What's New

|   |   |
| - | - |

### Tester 26350.2013 — Power Tools Edition

Seven real features, all added without rewriting any existing renderer:

- **Mouse Gesture Lab** — hold the right mouse button and drag in any of eight directions to trigger an action (close window, Start menu, desktop, search, switch window). A live trackpad draws the gesture, and every direction's action is configurable. Global gesture handling is on by default and can be toggled off in the lab.
- **Search Center** — type once to search every registered app, command and historical release; Enter opens the first result. Version hits jump straight into Rollback.
- **Paint with real images** — a new "插入图片 / Insert image" button in Paint opens a local file picker (PNG/JPG/GIF/WebP) and draws the chosen image onto the real canvas with `FileReader`.
- **Ctrl+C / V / S / Z** — copy the Paint canvas, paste it back, save it as PNG, and undo the last stroke. Snap-before-stroke gives a 20-step undo stack; editing fields are never hijacked.
- **Version Rollback** — snapshot the current state, then switch the simulator identity to any of 14 historical releases (9263, 8832, 9513, Stable 38/37, …). The snapshot is always restorable; no source files are deleted.
- **Mini Compiler** — a small JavaScript editor with a captured `console` sandbox ("Run code"), plus copy-to-clipboard. Output and errors are shown inline.
- **Syntax Check** — a lightweight linter that flags unclosed brackets/quotes with line numbers and catches common misspelled keywords (`functon`, `retun`, `cosole`, …).

### Tester 26350.0124 — [Danger Update]

A deliberately dangerous-looking consolidation release. Everything is functional; the badge is the warning.

- **One source for everything** — 94 locale patches plus 22 extra constant modules now live inside a single `work/all.py`; all 56 web modules plus the System Center live inside `work/all.js`. The 172 original files were `git mv`'d to `oldfiles/archive/com/py/` and `oldfiles/archive/com/js/` with history intact.
- **Byte-identical build** — before/after SHA-256 of `scripts/app.js` and `index.html` match exactly; all 11 languages keep 6,587 keys and every historical app, tile and CSS file is carried forward.
- **System Center** — one window groups the mail, notification, control, release, diagnostics, device, connectivity, studio and Alpha-channel centers from every release. Clicking an entry opens the original application through `AppWindows.open()`, so no renderer, setting or saved state was removed.
- **Archive layout** — `oldfiles/archive/com/<extension>/` keeps the retired sources reviewable without them taking part in the build.

> Danger Update is an identity marker, not a promise of breakage. It marks a large structural change to the codebase.

### Tester 26350.0123 — Alpha Labs Edition (Alpha | Unstable)

First build of the 26350 series, on the Alpha channel and explicitly marked **Unstable**.

- **Alpha Lab** — six real experiment switches (Fluent Next visuals, compact Start, taskbar glow, AI sidebar preview, enhanced motion, high contrast) that change live UI classes instantly, persist locally and are recorded in an audit trail with JSON export.
- **Release Channels** — a five-channel board (Stable / Beta / Dev / Tester / Alpha) with honest build identities and risk levels; switching channels is clearly marked as a local simulation that downloads and installs nothing.
- **Diagnostics & telemetry** — reads public browser hardware details (CPU cores, device memory, screen, platform, language, online state) and optionally the local bridge `/api/sys/stats`, with an exportable JSON report. Nothing is uploaded.
- **Honest identity** — badges, BUILD_INFO, What's New and the local server all report the real 26350.0123 Alpha build; a built-in zh-CN fallback stops raw keys before the locale pack finishes loading.
- **Everything kept** — 9263's photo/archive/cleaner tools, the 8832 power tools, account center, AI mail fill, smart pen, secure link, phone link, games, Wi-Fi and every earlier release.

> Alpha channel: features may change or be unstable. This build is for exploration and feedback.

### Tester 26341.9263 — Unstable Apps Edition

- **Photo Viewer** — browse a local photo library with full-screen view and rotation.
- **Archive Tool** — select files and build a ZIP or a self-extracting package; extract in a click.
- **Disk Cleaner** — scan and clear temporary files, thumbnail caches and old logs.
- **Everything kept** — the 8832 power tools (AI butler, File Explorer Pro, multi-user lock, Widget Studio), account center, AI email fill, smart pen, secure link, phone link, games, Wi-Fi and all earlier releases.

### Tester 26341.8832 — Power Tools Edition

- **AI butler 2.0** — type a sentence to open apps, switch theme, run diagnostics or draft mail; remembers the conversation and suggests next steps.
- **File Explorer Pro** — browse whitelisted real folders, preview text, drop files in; writes and deletes only inside the simulator store.
- **Multi-user & lock** — local simulated users, PIN gate, per-user folders and a full-screen lock overlay, clearly marked as a simulation.
- **Widget Studio** — drag-to-arrange grid with real clock/calendar, live CPU/memory, notes and three themes.
- **Everything kept** — account center, AI email fill, app cleanup, smart pen, secure link, phone link, games, Wi-Fi and all earlier releases.

### Tester 26341.0283 — 26341 Series First Build

- **Series opener** — the first build of the 26341 line; the whole 26340 feature set stays exactly where it was.
- **Everything kept** — account center, AI email fill, app cleanup, smart pen, secure link checks, phone link, games, Wi-Fi and all earlier releases remain available.
- **Honest identity** — badges, BUILD_INFO, What's New and the local server all report the real 26341.0283 build.

### Tester 26340.9513 — Efficiency & Account Edition (Beta 1)

- **App cleanup** — duplicate / low-use apps are hidden from Start (one-click restore); high-frequency apps are promoted into one place.
- **Account concept** — a local account center with sign-in, profile and data snapshot, clearly marked as simulated and stored only on this device.
- **AI email fill** — one line in the mail composer drafts recipient, subject and body. Draft only — never auto-sends.
- **Everything kept** — smart pen, secure link, phone link, games, Wi-Fi, screenshots, AI vision and all earlier releases remain available.

### Tester 26340.5013 — Developer Release (Beta 1)

- **Beta 1** — first developer preview of the 26340.5013 branch, dated December 7, 2026; a testing build, not a final release.
- **Stable baseline** — built on 2901; the sticky dark theme and BIOS raw-key fixes remain in place.
- **Honest identity** — version badges, BUILD_INFO and What's New all report the real 26340.5013 build.
- **Everything kept** — smart pen, secure link, phone link, games, Wi-Fi, screenshots, AI vision and all earlier releases remain available.

### Tester 26340.2901 — Stability Edition

- **Dark theme fixed** — the hidden horror mode is armed once by `--dark` and ends permanently with Ctrl+R; reloads and later normal launches stay bright.
- **No more raw keys** — the 7001 module carries a built-in zh-CN fallback, so BIOS screens never show `v7001_*` keys while the language pack is still loading.
- **Reliable launcher** — the startup script resolves the real Python instead of the Microsoft Store stub and verifies port 8765 before opening the browser.
- **Honest version** — every version badge now shows the real build number instead of a stale hardcoded one.

### Tester 26340.0564 — Smart Pen & Secure Link Edition

- **Smart pen connection** — discovers present HID / Wacom styluses through a fixed PowerShell WMI query. Identifiers become opaque tokens and are masked before reaching the browser; pairing and stroke capture are explicitly simulated.
- **Secure link checks** — performs a real TLS handshake and an HTTP 200 probe only for a fixed host whitelist on port 443, with timeouts, no arbitrary shell arguments and a 4 KB response cap.
- **Compact start menu** — a non-invasive class hides non-essential tiles and keeps the eight pinned apps that matter; the real start-menu DOM is never rebuilt.
- **Debugging API** — adds 8 commands (`penScan`, `penPair`, `penInk`, `sslProbe`, `http200`, `startCompact`, `darkOn`, `audit0564`) for 137 total, plus 61 new interface strings across all 11 languages.
- **Carry-forward** — phone link, games, device readouts, real Wi-Fi, screenshots, AI vision, PowerShell, amazcn.com and document previews remain available.

### Tester 26330.9876 — Phone Link Final Edition

- **Phone connection** — enumerates present USB / Android / MTP devices via PowerShell WMI and ADB serials through the local bridge. Identifiers are replaced with opaque tokens and masked before they reach the browser.
- **Read phone data** — lists `DCIM`, `Download`, `Documents` and `Pictures` through ADB. Only small TXT/MD/CSV/JSON/LOG/XML files under `/sdcard/` can be opened; the directory whitelist and fixed ADB argv reject every other path and any shell metacharacters.
- **Charging desk** — reads real battery level and charge state from `dumpsys battery` when ADB is available. The on/off switch is explicitly labelled as simulation: it changes simulator state only and never alters real USB power delivery.
- **Carry-forward** — games, device readouts, real Wi-Fi, screenshots, AI vision, PowerShell, amazcn.com and document previews remain available.
- **15 feature flags** in three default-on groups; **Debugging API** keeps the 121 existing parameters and adds 8 final commands (`phoneScan`, `phoneStatus`, `phoneFiles`, `phoneRead`, `phoneCharge`, `chargeProbe`, `dataSync`, `audit9876`) for 129 total.
- **63 new interface strings** across all 11 languages.

### Tester 26330.8709 — Capture, AI Vision & Docs Edition

- **Screenshot** — press Ctrl+PrtSc (SysRq) anywhere for a real screen capture through the local bridge; PNGs are saved under `%TEMP%\\windows-simulator-tester` and listed in a history view.
- **AI Vision** — load an image, preview it on a canvas and ask a question. Supply your own API key, endpoint and model for real vision answers; requests are forwarded only to whitelisted hosts, with a local description fallback when no key is set.
- **PowerShell** — a safe terminal with `help`, `Get-Date`, `Get-ComputerInfo`, `Get-Process` and `Get-Wifi`; read-only queries go to the local bridge, arbitrary commands are refused.
- **amazcn.com** — a simulated shopping site with six products, a cart, checkout and local orders. No real payments.
- **Document support** — previews for `.ppt`/`.pptx`/`.doc`/`.docx` (OOXML text extraction or legacy string scan), `.csv` and `.svg`, with strict allowed-root path checks and an 8 MB size cap.
- **15 feature flags** in five default-on groups; **Debugging API** keeps the 113 existing parameters and adds 8 new 8709 commands (`capture`, `captureProbe`, `aiVision`, `aiKey`, `psRun`, `shopOpen`, `filePreview`, `audit8709`) for 121 total.
- **85 new interface strings** across all 11 languages.


### Tester 26330.8130 — Games, Devices & Network Edition

- **Arcade** — Snake, Tetris, 2048 and Minesweeper run fully offline with keyboard controls, saved best scores and a play counter.
- **Device Reader** — browser hardware APIs (cores, device memory, screen, pixel ratio, language, platform) plus a real `systeminfo` readout through the local bridge for CPU, physical memory, OS, IP and adapters.
- **Real Wi-Fi** — scan nearby networks and join with a password you type yourself. The bridge builds a temporary WLAN profile, connects via `netsh wlan`, then deletes the profile immediately. Passwords are never persisted or logged. Disconnect is one click.
- **Browser Wi-Fi** — a Wi-Fi status strip is injected into Browser Ultra / Edge windows and links straight to the Wi-Fi lab.
- **Network modes** — bridge (localhost only), direct (no proxy), system proxy and offline simulation, with a live `bridge/status` probe and change history.
- **15 feature flags** in three default-on groups; **Debugging API** keeps the 105 existing parameters and adds 8 new 8130 commands (`arcade`, `deviceProbe`, `wifiScan`, `wifiStatus`, `wifiConnect`, `wifiDrop`, `netMode`, `netProbe`) for 113 total.
- **88 new interface strings** across all 11 languages.

### Tester 26330.8001 — Settings Unified Edition

- **Font Studio** — switch font family (six stacks), size (12–20 px), weight (300–700), line height and letter spacing with an instant live preview. Six one-click presets (Default, Compact, Comfortable, Large print, Code, Serif) and a reset button; your choice is saved to localStorage and applied across the whole simulator via persisted CSS variables.
- **Unified Settings Hub** — 23 standalone settings apps (theme, colors, dark mode, wallpapers, icons, BIOS, layouts, energy, security, shortcuts, Run, awards, migration, bridge, debugging and more) are gathered into one hub under Appearance / System / Productivity / Advanced. Full-text search, star favorites with a quick-access bar, per-app launch counts and one-click launch from a single place.
- **Fonts page in Settings** — a new Fonts page joins the Settings navigation with typography segmented controls and links into the studio; a 2.0 toolbar on every settings screen links Fonts, the hub and the font studio.
- **18 feature flags** in three default-on groups (fonts, hub, settings), all individually switchable.
- **Debugging API** — the 97 existing parameters are preserved and 8 new 8001 commands are registered (`fontLab`, `fontApply`, `fontPreset`, `fontProbe`, `settingsHub`, `hubLaunch`, `hubProbe`, `mergeAudit`), for 105 total. The launcher keeps its local log and `DEBUG_NO_OPEN=1` support.
- **82 new interface strings** across all 11 languages; the historical `26310.6012` entries remain untouched.

### Tester 26330.7001 — BIOS & Desktop Edition

- **Simulated pre-boot BIOS** — an eight-step POST sequence runs before the boot animation, with F2/Del setup, boot order (NVMe/SATA/USB/network), Secure Boot, TPM, fast boot, POST speed and Esc/Enter skip. Configuration and POST history persist locally.
- **Fullscreen layouts** — Standard, Focus, Cinema and Canvas reshape desktop icons, taskbar opacity, wallpaper treatment and window chrome. `Alt+Shift+1…4` selects a layout; `Alt+Shift+F` cycles them.
- **Twelve new shortcuts** — BIOS replay (`Ctrl+Alt+B`), BIOS setup (`Ctrl+Alt+T`), shortcut sheet (`Ctrl+Alt+K`), Run 2.0 (`Ctrl+Alt+R`), Settings 2.0 (`Ctrl+Alt+S`), W11SIM-Award (`Ctrl+Alt+A`) and audit hub (`Ctrl+Alt+Z`) join the layout hotkeys; every press is counted in the audit.
- **System-process BSOD guard** — Task Manager now offers an end-task button for protected system processes (System Idle, svchost, dwm, MsMpEng, RuntimeBroker). Ending one shows its real stop code on a simulated blue screen, then recovers to the desktop.
- **W11SIM-Award** — ten awards covering POST, setup, boot handoff, layouts, hotkeys, BSOD recovery, the award cabinet itself, Run 2.0, Settings 2.0 and audit export.
- **Run & Settings 2.0** — Run gains fuzzy command search, categories, recent history and keyboard navigation; the original Win+R dialog is upgraded in place. Settings gains a 2.0 toolbar with page shortcuts and live layout/award/process-guard controls.
- **12 feature flags** in four default-on groups (BIOS, layouts, shortcuts, system protection).
- **Debugging API** — the 89 existing parameters are preserved and 8 new 7001 commands are registered (`biosLab`, `biosSetup`, `layoutLab`, `keyMap`, `awardCenter`, `run2`, `settings2`, `procProbe`), for 97 total. The launcher keeps its local log and `DEBUG_NO_OPEN=1` support.
- **182 new interface strings** across all 11 languages; the historical `26310.6012` entries remain untouched.

### Tester 26330.6012 — Wallpaper & Widget Edition

- **Wallpaper Plus** — seven Bloom SVGs plus five gradient presets; blur, brightness, saturation, hue, four fit modes (cover/contain/stretch/tile) and three overlays (tint/vignette/aurora) applied live to the desktop `#wall`. Includes a timed slideshow, local image import (max 1.8 MB) and reusable CSS export.
- **Widget Lab** — eight widget types (clock, weather, notes, system, calendar, countdown, quick launch, daily tip). Add, drag to reorder, resize, edit and export your board as JSON; the clock and countdown update live.
- **Widgets panel injection** — your widgets are inserted into the existing `#widgetsPanel .wg-grid` next to the built-in v18 cards, with their own up/down/remove controls and optional bridge telemetry for the system widget.
- **12 feature flags** in three default-on groups (wallpaper, widgets, hub).
- **Debugging API** — the 81 existing parameters are preserved and 8 new 6012 commands are registered in the same console (`wallpaperLab`, `widgetLab`, `superHub6012`, `api6012`, `wallProbe`, `wallExport`, `widgetProbe`, `widgetExport`), for 89 total. The launcher writes a local log under `%TEMP%\windows-simulator-tester` and supports `DEBUG_NO_OPEN=1`.
- **145 new interface strings** localised across all 11 languages; version identity updated in title, welcome page, About, build info, package description and debugger launcher.

### Tester 26330.5032 — Sandbox & Focus Edition

- **Windows Sandbox Lab** — probes the real host through the localhost bridge (`systeminfo`), detects build 18362+, tunes memory (2–16 GB), network, clipboard and audio, records local sessions, and exports a genuine `.wsb` configuration that opens a real Windows Sandbox on a supported host. The page itself never launches a VM.
- **Mouse Focus** — four focus ring styles (soft/bright/neon/outline), a pointer spotlight, keyboard Tab tracking and an optional Web Audio focus tone. All effects install through non-invasive document listeners and can be toggled per feature.
- **Icon Pack 4.0** — twelve redesigned SVG icons with fluent, outline and filled variants. Apply an icon override to any app window and export the entire set as a single SVG sprite.
- **14 feature flags** in four default-on groups (sandbox, focus, icon, hub).
- **Debugging API** — the 73 existing parameters are preserved and 8 new 5032 commands are registered in the same console (`sandboxLab`, `focusLab`, `iconStudio`, `superHub5032`, `api5032`, `sandboxProbe`, `focusProbe`, `iconAudit`). The launcher writes a local log under `%TEMP%\windows-simulator-tester` and supports `DEBUG_NO_OPEN=1`.

### Tester 26330.3265 — Super Hub Edition

- **Bridge Lab** — request history merged from 2139a, one-click retry, multi-host failover and latency probes through the same whitelisted localhost bridge.
- **Run Queue & Search Lab** — sequential execution of whitelisted commands with streamed output; cached filesystem search with result filters, recent queries and JSON export.
- **AI Companion 4** — offline intent routing, six prompt templates, 40-message conversation memory and context tracking; nothing is sent to a remote model.
- **Privacy Shield** — localStorage/JSON integrity audit, sensitive-key detection, privacy score and a live shield switch.
- **Sync Center** — local sync board, offline queue, profile and device roster; no account data leaves the machine.
- **Game Vault** — four-game library with type filters, achievement wall, launch counters and per-game statistics.
- **30 feature flags** — eight groups, all ON by default; 182 new localized strings across all 11 languages.
- **Debugging API** — the original 61 parameters are preserved and 12 new 3265 commands are registered in the same console (`bridgeLab`, `runQueue`, `searchLab`, `aiCompanion`, `privacyShield`, `syncCenter`, `gameVault`, `superHub`, `api3265`, `linkProbe`, `secAuditNow`, `cloudSyncNow`). The launcher also writes a local launch log under `%TEMP%\windows-simulator-tester` and supports `DEBUG_NO_OPEN=1`.
- **Offline i18n hotfix** — all 11 language packs are embedded in `scripts/locales_builtin.js` (2.9 MB). The loader starts from that dictionary and hot-updates through `fetch()` when served over HTTP, so double-clicking `index.html` under `file://` renders real translations instead of raw keys such as `exp_quick` or `upg_title`.


### Tester 26330.2139a — Bridge, Local Runtime & Search

- **Bridge Network Center** — real DNS/proxy status, whitelisted HTTP requests relayed through the localhost server, bypassing browser CORS. 16 allowed hosts, 12-second timeout, 256 KB response cap.
- **Local Runtime** — 12 mapped read-only commands (`ver`, `systeminfo`, `ipconfig`, `hostname`, `whoami`, `python`, `node`, `npm`, `git`, …) run by the local server with fixed argv and captured output; no arbitrary arguments reach a shell.
- **Local Search** — real filesystem search by filename or text content in allowed roots, with previews, directory browsing and a 6000-file scan cap. This is independent of the Bang index.
- **Syntax repairs** — restored the missing import block in `serve.py`, fixed `project.json` key typos (`chanel`, `displayersion`, `mergeFrom`), rebuilt the broken `Debugging API.bat` argument loop, recovered damaged locale strings and restored three deleted test parts.
- **14 feature flags** — bridge / runtime / search / hub, all ON by default; 90 new strings localized across all 11 languages.
- Security boundaries: private-network targets, non-whitelisted hosts and non-whitelisted commands are rejected by the server.

### Tester 26330.0123 — AI, Security, Cloud & Games

**Added**

- **AI Butler 3.0**: local intent routing with real app actions, theme and time commands, chat memory and suggested prompts; text never leaves the browser.
- **Security & Privacy Center**: health score, local storage scan, real permission states, firewall rules with allow/block actions and a local privacy vault.
- **Cloud & Account**: local account profile, device roster from browser-exposed hardware, sync queue and JSON backup; "cloud" is simulated and stays on this device.
- **Game & Entertainment Hub**: game library, three achievements, a reaction-time game, local leaderboard and a lantern toy.
- **Next-Gen Overview**: five module cards, 22 default-on flags across six groups, live audit and full JSON export.
- New Start tiles, five Settings pages, five Command Palette entries and six diagnostics.
- 196 strings localized (195 new keys) across all 11 languages.

### Tester 26312.0123 — Devices & Media Update

**Added**

- **Device Center**: real Bluetooth / USB / MIDI / media-device access via browser APIs, with capability detection and permission feedback.
- **Audio Player**: import and play local audio with volume, waveform and a generated 660Hz test tone; route output to a chosen headset with `setSinkId`.
- **Import Hub**: drag-and-drop multi-file import, type classification, local text storage and in-session previews for binary files.
- **Night Mode 2.0**: manual, scheduled and system-following modes with blue/black/warm tones and live warm, brightness and contrast controls.
- **Bang Search**: a 24-entry local index with live highlighting, `!app` / `!set` / `!help` shortcuts, history and hit-rate stats.
- **Connect & Media** overview, six Start tiles, Settings pages, Command Palette entries and six diagnostics.
- 19 new feature flags, all ON by default; 183 strings localized (182 new keys) across all 11 languages.

|   |   |
| - | - |

### Tester 26311.0123 — Second Developer Release | December, 2026

**Added**

- **Icon Pack 3.0**: 37 unified line glyphs applied to Start tiles, with Fluent / outline / soft / mono styles and a searchable icon library.
- **Lucent Fluent UI**: acrylic, mica, frosted and clear materials for windows, Start, quick settings and notifications, with live corner radius, blur and shadow controls.
- **Detail micro-interactions**: button ripples, keyboard focus rings, skeleton loading, smooth scrolling and a reduced-motion switch.
- **Design & Icons app** with Icons / Materials / Details tabs, JSON report export, Start tile, Settings page, Command Palette entry and 4 diagnostics.
- 12 new feature flags, all ON by default; 60 new strings localized across all 11 languages.
- Existing 9001 apps, 7130 SimEngine and 6438 feedback/sound/BSOD features remain intact.

### Tester 26310.9001 — MEGA UPDATE

**Added**

- **Nine new apps**: Notification Center 2.0 (groups/search/pin/DND/export), Quick Settings 2.0 (reorderable tiles + brightness/volume), Virtual Desktops 2.0 (six named desktops), File Manager 3.0 (real local text CRUD, recycle bin, import/export), System Monitor (live FPS/heap/DOM history), Theme Studio 2.0 (accent, wallpaper rotation, contrast, font scale), Key Map (custom Ctrl+Alt combos with conflict detection), Task Automation (event-to-action rules + log) and Epic Overview.
- **28 new feature flags** across shell, files, system and power-user groups, all ON by default; existing 7130/6438 flag systems remain intact.
- New Start tiles, nine Settings pages, nine Command Palette entries and six diagnostics; 244 new strings localized across all 11 languages.

|   |   |
| - | - |

### Tester 26310.7130 — First Developer Release | December, 2026

**Added / rewritten**

- **Unified feature flag center**: 40 flags across Interface, App Capabilities, Resilience, Developer Tools and Experiments. All ON by default; per-flag toggles, enable-all, restore-defaults and JSON export.
- **Codebase rewrite (interaction/hardware subsystem)**: sound, motion, 0.5% BSOD rolls, hardware readout and tier profiles are now one `SimEngine` (FX / Hardware / BSOD / Flags / Audit). The legacy 6438 entry points delegate to the new engine; existing power/search/update wrappers remain intact.
- **Developer Release app** with Flags, Engine and Audit tabs, rewrite verification, Start tile, Settings page, Command Palette entry and 4 diagnostics.
- **Build identity generation refactor**: short build number is derived from `VERSION` once and reused by title, welcome page, About, package description and locale keys.
- The 6438 `hardwareScale` flag remains a separate legacy flag and is still OFF by default, as originally requested.
- 140 new interface strings localized across all 11 languages.

### Tester 26310.6438 — Interaction & Hardware Update

**Added**

- **Issue Feedback** app: categorized reports with severity and reproduction steps, optional environment attachment, local-only storage and JSON export.
- **Motion and sound**: shutdown, restart, update installation and Start menu search now play synthesized sounds (mutable, never auto-played) and transitions.
- **0.5% BSOD chance**: shutdown, restart and completed update installs may show a simulated blue screen; rolls/triggered/recovered are counted and recovery returns to the lock screen. Can be disabled.
- **Real hardware readout**: browser-exposed CPU cores, memory, GPU renderer, display, network and locale, with a low/medium/high score and JSON export. No uploads or private identifiers.
- **Hardware-aware experience**: adapts animation pace and experience strength to the device tier. Off by default and listed under Feature Flags (`hardwareScale`).
- New Start tiles, Settings pages, Command Palette entries and 5 diagnostics; 90 new strings localized across all 11 languages.

### Tester 26310.6051 — Important & Extensive Fixes

**Fixed**

- **Screen sharing leak**: the snipping tool now stops media tracks on cancel, failure or user stop, with an 8-second fallback timeout.
- **File-read resilience**: onerror callbacks and exception guards added to real file viewing and Base64 file reading.
- **Hanging weather requests**: fetch now uses AbortController so timeouts truly cancel the underlying request.
- **Weather data robustness**: arrays bounded by shortest length with type checks, so missing API fields no longer throw.
- **Idle install timer**: the queue timer stops when the window closes or the queue empties.
- **Chat data healing**: corrupt Copilot sessions are validated, filtered and trimmed on load instead of crashing the page.
- **Reply misrouting**: AI replies now target the session that was active when the message was sent.
- **Unbounded storage**: chats capped at 200 messages and 30 sessions.

**Added**

- **Fix Verification** app with 8 live checks, JSON report export, Start tile, Settings page, Command Palette entry and 4 diagnostics.
- 54 new interface strings localised across all 11 languages; version identity updated everywhere.

### Tester 26310.6012 — Reliability & Security Update

**Fixed**

- **Watch expression execution**: Debugging API watches no longer call `eval`; a safe arithmetic-only evaluator handles numbers, `+ - * / %`, parentheses and constants, and blocks invalid input.
- **External-link protocol bypass**: external-open links in the Edge simulator and real-browser module now accept only http/https and always include `noopener noreferrer`, preventing `javascript:` / `data:` URLs.
- **URL handling**: address-bar input with a non-web scheme falls back to a safe home page instead of being assigned to a link or frame.
- **Local storage resilience**: corrupted simulator JSON keys are detected by the Repair Center and can be reset without touching valid settings.
- **Embedded frames**: frames missing a `sandbox` attribute are detected and can be hardened in one click.

**Added**

- **Repair Center**: a new app window with six live checks, one-click repair, JSON report export, a Start tile, a Settings page, a Command Palette entry and 4 diagnostics checks.
- 68 new interface strings localised across all 11 languages; version identity updated in title, welcome page, About, build info, package description and debugger launcher.


### Tester 26310.5647 — Feature Growth Update

**Added**

- **Weather 2.0**: real city search through Open-Meteo geocoding, live current conditions, a 24-hour timeline and a 7-day forecast, Celsius/Fahrenheit switching and a clearly labelled offline simulation fallback.
- **Date hub**: month calendar with week numbers, live clock and time zone, date selection, day-of-year and days-from-today calculations, plus local events stored in this browser.
- **Copilot Extreme**: persistent chat sessions, suggested prompts, local intent routing, JSON export and real actions — open apps, switch themes, query weather and dates, queue installations and open browser pages.
- **Installation Simulation 2.0**: six-package catalog with versions, sizes and dependency checks; pause/resume install queue with live progress, disk usage, uninstall, timestamped log and an OOBE replay entry.
- **Browser Ultra**: tab groups, history and bookmarks, reading and dark modes, split view, find in page, privacy shield, extensions panel, downloads and snapshot log, linked to SimFilter and Certificate Inspector. Opening the existing Edge tile now uses Browser Ultra.
- 5 new app windows, 5 Start tiles, 5 Command Palette entries, 1 Settings page and 5 diagnostics checks; every new string localised across all 11 languages.

**Changed**

- Build identity `36.0.26310.5647` with `5647` badge; title, welcome page, About, `project.json`, `BUILD_INFO.txt`, `package.json` and the debugger launcher were updated.

### Tester 26310.4123 — Mega Update

**Added**

- **Connectivity Hub**: online status, effective type, downlink and RTT; real `fetch` localhost probing with a 1.8 s timeout plus five-port scanning; enumeration of Web USB, Web Bluetooth, media devices and serial ports; CD content via the file picker; a copyable diagnostic report.
- **Interface upgrade**: Fluent visual layer with window focus highlight, clearer focus rings, light/dark/high-contrast themes, compact density, acrylic and animation toggles; window cascade and two-pane layouts, temporarily hideable taskbar.
- **Major performance update**: Performance Center samples FPS, JS heap, DOM nodes and long tasks via `requestAnimationFrame`; a same-frame rAF scheduler and DOM query cache are backed by a 3000-lookup real benchmark, all switchable at runtime.
- **Debugging API expansion**: 61 parameters in six groups (connectivity, interface, performance, debug, file, build), an interactive terminal with command history, help, batch execution, JSON session import/export, log levels, expression watches and real SHA-256 file hashing.

**Changed**

- Build identity `36.0.26310.4123` with `4123` badge; title, welcome page, About, `project.json`, `BUILD_INFO.txt`, `package.json` and the `Debugging API.bat` launcher were updated. 91 new strings localised across all 11 languages.

### Tester 26310.3105 — Mega Update

**Added**

- **Edge fully available**: multi-tab browser with back/forward/reload/home, address bar and history, favourites, an HTTPS lock that opens Certificate Inspector, external open, and a SimFilter-linked block page with a one-time bypass.
- **Self-developed SimFilter ad blocker**: a fully in-house rule engine (no third-party lists) with 35 built-in rules across ads / tracking / mining / popups / malware, exception rules, custom rules, URL testing, block logs and JSON rule import/export.
- **Extended allowlist**: allowed hosts grow from 6 to 50, grouped into Search, Reference, Developer, Tools and Community; sites that refuse embedding are flagged and can be opened externally.
- **Certificate Inspector**: subject, SAN, issuer, validity, serial, signature, public key, TLS and chain. Real SHA-256 fingerprints via Web Crypto, PEM/DER fingerprinting, copy and JSON export. Certificate fields are explicitly marked as simulated because browser JS cannot read real TLS certificates.
- **certutil command terminal**: Windows-style CLI with `-dump`, `-verify`, `-fingerprint`, `-url`, `-hashfile`, `-store`, `-addstore`, `-delstore`, `-ping`. `-hashfile` computes real SHA-256 / SHA-1 / MD5 hashes of files chosen through the file picker.
- **Bluetooth available**: Web Bluetooth `requestDevice` scanning, `getDevices` paired devices, GATT connect/disconnect and event logs, with a clearly labelled DEMO fallback when the API is unavailable.
- 4 new app windows, 4 Start tiles, 5 Command Palette entries, 1 Settings page, 6 diagnostics checks and 125 new strings localised across all 11 languages.

**Changed**

- Build identity `36.0.26310.3105` with `3105` badge; title, welcome page, About, `project.json`, `BUILD_INFO.txt` and `package.json` updated.

### 36.0 Beta 1 — Public Beta

**Added**

- **Beta Center** with build info, feedback entry, known issues, update channels and Beta sign-off.
- **Feedback Hub** to submit bug, feature, UI and other feedback with voting.
- **Known Issues** with severity and workarounds for the public beta.
- **Update Channels** for Release Preview, Beta and Dev, plus an option to include diagnostics.
- Beta page in Fluent Settings, Command Palette entries, Start tiles and three Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-beta.1-1` with `B1` badge.

### 36.0 Build 70a — Thorough Update

**Added**

- **System Refresh** with unified corners, controls, motion, focus rings and compact layout; apply all in one click.
- **Shortcut Map** with F11, Ctrl+K, Esc, Start and save shortcuts; Ctrl+K focuses Start search and Esc dismisses panels.
- **Settings Portability** to export, import and reset local settings as JSON.
- System Update page in Fluent Settings, Command Palette entries, Start tiles and three Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-build.70a+1` with `70a` badge.
- System-wide focus rings, smoother transitions and refreshed scrollbars.

### 36.0 Build 60a — Milestone 2

**Added**

- **Snipping Tool** with real screen capture, demo capture and PNG export.
- **Paint** with brush, eraser, color, size, clear and PNG export.
- **Desktop Organizer** to sort desktop icons by name or type and restore the original layout.
- **Video Hub** to upload local video, generate thumbnails, metadata and task notes.
- **Video Trim** to set in/out points, preview a segment and export a WEBM clip.
- **Notepad Save-As / Open local file** buttons and **F11 fullscreen** toggle.
- Creative Tools page in Fluent Settings, Command Palette entries, Start tiles and three Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-build.60a-milestone.2+1` with `60a·M2` badge.

### 36.0 Build 35a — Milestone 1.1a

**Added**

- **Automated Gates** with one-click diagnostics, pass/fail results and a pass-rate summary.
- **Milestone History** timeline across 23a, 32a and 35a with review notes.
- Incremental sign-off for Milestone 1.1a.
- Automated Gates page in Fluent Settings, Command Palette entries, Start tiles and two Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-build.35a-milestone.1.1a+1` with `35a·M1.1a` badge.

### 36.0 Build 32a — Milestone 1a

**Added**

- **Milestone Center** with build overview, gate progress, sign-off and the change list from Pre-Beta 23a to Build 32a.
- **Release Gates** with seven gates, pass / review / blocked states and review notes.
- Milestone page in Fluent Settings, Command Palette entries, Start tiles and two Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-build.32a-milestone.1a+1` with `32a·M1a` badge.

### 36.0 Pre-Beta Build 23a

**Added**

- **Pre-beta Dashboard** with build overview, release-readiness checks, feature flags and a change list.
- **Stability Center** with window count, unread notifications, uptime and a pre-beta build log.
- Pre-beta page in Fluent Settings, Command Palette entries, Start tiles and two Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-pre-beta.23a+1` with `PB23a` badge.

### 36.0 Alpha 5 — WinUI rewrite & Icon Pack 2.0

**Added**

- **WinUI 2.0 visual system** with unified corners, acrylic materials, refined window chrome, taskbar, Start and Notification Center.
- **Icon Pack 2.0**: a unified vector icon set covering 50+ app types.
- **WinUI Gallery** for controls, materials and typography; **Icon Gallery** to search, resize and copy SVG icons.
- Appearance page in Fluent Settings, Command Palette entries, Start tiles and two Diagnostics checks.

**Changed**

- Build identity `36.0.0-alpha.5+1` with `α5` badge.
- New strings localized across the 11 supported languages.

### 36.0 Alpha 4 — 16 DAYS ANNIVERSARY

**Added**

- **Anniversary Center** with four tabs: overview, milestone timeline, achievement badges and a shareable card.
- Commemorative desktop theme with gold/violet gradient, Start menu banner and first-run confetti.
- **Celebration** page in Fluent Settings, Command Palette entry and a Diagnostics check.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-alpha.4+1` with `α4 · 16D` badge.


### 36.0 Alpha 3 — Mail & Notifications 2.0

**Added**

- **Mail Hub 2.0**: folders, search, unread filter, star, labels, drafts, attachments, reply, forward and quick reply.
- **Notification Center 2.0**: grouped by app, Do Not Disturb, per-app switches, snooze, history and test notifications.
- Mail & Notifications page in Fluent Settings, Command Palette entries, Start tiles and two Diagnostics checks.
- New strings localized across the 11 supported languages.

**Changed**

- Build identity `36.0.0-alpha.3+1` with `α3` badge.

**Why there is no Alpha 2 on `main`**

- Alpha 2 was intentionally released as a separate, clean-room project named **Winexplore** (`Chentiansuing/Winexplore`), per the request to rewrite the whole project without overwriting this repository.
- That work is not present on this `main` branch. This repository's `main` continues from Alpha 1 directly to Alpha 3, and Alpha 3 brings the validated Mail/Notification experience back into the mainline.
- The temporary commit in Winexplore explicitly carries a “严重重写” warning; this repository was never overwritten.

### 36.0 Alpha 1 — Multitasking Foundation

**Added**

- **Workspaces** app: rename virtual desktops, switch desktops, move windows between desktops and focus windows.
- **Snap Lab**: six visual layout cards that snap the focused window to left, right or a quadrant.
- **Window Groups**: color-code windows and minimize or restore them by group.
- Workspaces & Multitasking page in Fluent Settings, Command Palette entries, Start tiles and three Diagnostics checks.

**Changed**

- Build identity `36.0.0-alpha.1+1` with `α1` badge.
- All new strings localized across the 11 supported languages.

### 35.0 — AI & Productivity

**Added**

- Local **Assistant** with offline rule-based commands for theme, accent, apps and focus sessions.
- **Clipboard History**, **Notifications Center**, **Focus Sessions** and **Sticky Notes** apps.
- Command Palette entries, Start tiles, Fluent-style icons and localized strings for all 11 languages.
- **AI & Productivity** page in Fluent Settings plus five new Diagnostics Center checks.

**Changed**

- Build identity `35.0.0` with `35.0` badge.

### 34.0 Release

**Added**

- Enhanced **Disk Management**: visual partition map, capacity/free statistics, health status, and format, shrink, extend, delete and new volume actions.
- New system apps: **Control Center**, **Performance Monitor** and **Release Hub**, with Start tiles, Fluent-style icons and Command Palette entries.
- **Storage** page in Fluent Settings with disk usage, temp file count, Storage Sense and a direct link to Disk Management.
- Diagnostics Center extended with Disk Management, system apps and Storage checks.

**Changed**

- Build identity `34.0.0` with `34.0` badge.
- All new strings localized across the 11 supported languages.

### 34.0 Beta 3 — Fluent 11 icons & settings completion

**Hotfix build 4**

- Fixed a startup crash caused by an undefined `V34` namespace in the Beta 3 icon module.

**Hotfix build 5**

- Diagnostics Center now recognizes the Fluent UI 3.0 Settings page and the i18n supported-language list, removing two false failures.

**Added**

- Fluent-style Windows 11 vector icons for common apps (Explorer, Edge, Settings, Store, Mail, Photos, Calculator, Terminal, Recycle Bin and more). No Microsoft binary assets are bundled.
- Working switches on Bluetooth, Network, Apps and Account settings pages.
- Build identity `34.0.0-beta.3+3` with `β3` badge.

**Fixed**

- Diagnostics Center entry in Settings.
- Aero material switching from the Settings page.

### 34.0 Beta 2 — Fluent UI 3.0 Settings

**Changed**

- Settings has been completely replaced. The old navigation, cards and event handling are no longer used.
- New Fluent UI 3.0 layout with command bar, search, navigation pane, grouped cards, segmented controls, switches, sliders and color swatches.
- Changes apply in place with a small inline confirmation; no page jumps.
- Build identity `34.0.0-beta.2+2` with `β2` badge.

### 34.0 Beta 1 — A large update

Rebuilt from the 33.0 baseline; the core Settings handling is unchanged.

**Added**

- Aero 3.0 with five materials including animated Aurora, three depth levels, accent tint and glow in a new **Aero Center**.
- File Explorer tabs with new/switch/close and `Ctrl+T`.
- Command Palette history with recently used commands pinned to the top.
- **Diagnostics Center** with one-click checks for shell, Start, Settings, context menus, snap, Aero, wallpaper, tabs, commands and 11 languages.
- Build identity `34.0.0-beta.1+1` with a `β1` badge.
- All new strings localized across the 11 supported languages.

### 33.0 — Act Like Real

**Improved**

- **Windows 11 context menus**: right-click the desktop for View, Sort by, New, Refresh and Personalize; right-click the taskbar for Taskbar settings, Task Manager, lock and Show desktop.
- **Authentic maximize behavior**: hovering the maximize button reveals snap layouts; clicking it really maximizes the window.

**Added**

- Desktop icon size controls, sorting, new folder/text document, refresh feedback and taskbar lock state.
- Command Palette actions to open desktop and taskbar context menus.
- All new strings localized across the 11 supported languages.

### 32.0 — Aero 2.0

**Improved**

- **Aero materials**: choose Glass, Acrylic, Mica or Solid in Personalization; the taskbar, Start menu, notifications, flyouts and windows all respond.
- More visible window and flyout details: accent-tinted title bars, running-app glow and stronger layered shadows.

**Added**

- **Aero Studio**: live material previews, accent tint intensity, accent glow and visual element samples.
- Command Palette entries for Aero Studio and quick material switching.
- All new strings localized across the 11 supported languages.

### 31.2 — Settings Apply Fix

**Fixed**

- Settings now show a live preview in Personalization: wallpaper, theme, taskbar style, density, Aero and preset update immediately after each change.
- The taskbar now visibly responds to the Aero switch.
- Wallpapers are embedded as inline SVG data URIs, removing all external-path dependence.

### 31.1 — Wallpaper Fix

**Fixed**

- Bloom wallpaper paths in the stylesheet now resolve correctly from `styles/` to `assets/wallpapers/`, so the desktop background and all seven Settings previews display properly.

### 31.0 — Windows 11 Restoration Complete

**Improved**

- **Bloom wallpapers**: seven original-style Windows 11 Bloom wallpapers replace the old gradients; Settings previews now show the real wallpapers.
- **Shell polish**: full-width taskbar, centered Start, window corners and flyouts are aligned with Windows 11.

**Added**

- **Windows key shortcuts**: Win+E, I, R, A, N, W, V, G and D (also usable with Ctrl+Alt) now launch Explorer, Settings, Run, quick settings, notifications, widgets, clipboard, Game Bar and the desktop.
- **Run dialog**: type an app name or system command and press Enter; available from Start, Win+R and Command Palette.
- All new strings are localized across the 11 supported languages.

### 30.0 — A plan to become original Windows 11

**Improved**

- **Authentic taskbar**: full-width bottom taskbar with centered icons is now the default; Personalization can switch back to the floating taskbar.
- **11 locales in sync**: the new shell option and all new app strings are localized across every supported language.

**Added**

- **Xbox**: game library home with a simulated player.
- **Game Bar**: performance overlay and capture controls.
- **Quick Assist**: simulated Get help / Give help connection flow.
- **Windows Tools**: a hub that opens the existing administrative tools.
- All four apps are available from Start and Command Palette, with a Windows Tools quick action.

### 29.0 — Ultra Update

**Improved**

- **Performance & stability**: non-essential animations pause when the page is hidden; new app timers are tracked and cleared when windows close.
- **Theme presets**: Personalization gains Fluent, Aurora, Sunset, Emerald and Mono presets that apply accent, wallpaper, density and Aero glass together.
- **Localization phase 2**: the six locales added in 28.1 receive more UI strings, including 29.0 features.

**Added**

- **System Monitor**: live CPU / memory / network chart that pauses sampling on hidden pages.
- **Clipboard Vault**: locally saved text snippets with copy and delete.
- **Focus Timer**: focus and short-break countdown with start, pause, reset and duration buttons.
- **File Search**: filter already-selected real files by name or extension, and sort by name, size or date.
- All four apps are available from Start and Command Palette, with two new palette actions.

### 28.1 — Language Expansion

**Added**

- Six new locales in the top language bar: **English (UK)**, **Français**, **Deutsch**, **Español**, **Português (BR)** and **繁體中文 (香港)**, bringing the total to 11.
- New locales fully inherit the existing key set, so no translated screen falls back due to a missing key.
- Core setup, Settings, Start, app names and release notes are localized for the new locales; long-tail strings use the English or Traditional Chinese base.

### 28.0 — Super Full Update

**Added**

- **Real Files**: choose a local folder or files and browse real names, sizes and dates in a read-only view, with text and image previews. Files are processed in the browser and are never uploaded.
- **File Analyzer**: summarize the currently selected files by extension, total size and largest items.
- **Text Tools**: word/character/line counts, case conversion, reverse, Base64 encode/decode, copy and clear.
- **Color Studio**: pick a color, copy its hex value and generate a seven-step light/dark palette.
- **Server Files**: browse and load text files from the local server's Temp directory.
- **More commands**: five new app entries and two quick actions in Command Palette (Ctrl+Shift+K).
- Full localization of all new strings and release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.


### 27.0 — Super Feature Update

**Added**

- **Command Palette**: press Ctrl+Shift+K (or open it from Start) to search and launch apps or run shortcuts such as Go to desktop, dark mode, Aero Glass and What's new.
- **Dynamic Lighting**: configure static, breathing, rainbow and wave effects for keyboard, mouse, headset and light strip, with color, brightness and speed controls.
- **Energy Saver**: battery level, estimated time, Balanced / Saver / Max battery life modes and a power-usage breakdown.
- **Studio Effects**: simulated background blur, eye contact, noise suppression and auto framing with a live preview.
- **Passkeys**: add, delete and sync passwordless sign-in keys; state is stored locally.
- Full localization of all five features and release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 26.1 — Aero Glass

**Added**

- **Aero Glass toggle**: a new switch under Settings → Personalization controls translucent glass on the taskbar, Start, app windows and notification center.
- **Two finishes**: On adds stronger blur, glass highlights and an accent outline; Off switches those surfaces to opaque backgrounds for more stable text.
- **Saved preference**: the Aero state is stored locally together with theme and density settings.
- Full localization of the new strings and release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 26.0 — UI Update

**Improved**

- **Unified visual language**: dialogs, Start, the taskbar, app windows and the notification center share consistent corners, glass surfaces and softer shadows.
- **Interface density**: a new Comfortable / Compact switch under Settings → Personalization tightens spacing and Start tiles for smaller screens; the choice persists in local preferences.
- **Readability and focus**: dark-mode contrast, keyboard focus outlines and reduced-motion behavior are refined without adding background timers.
- Full localization of the new UI strings and release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 25.0 — 20 DAYS ANNIVERSARY

**Added**

- **Anniversary visuals**: a gold ribbon on the welcome screen, an anniversary version badge, and a desktop banner on first entry.
- **Milestone card**: a lightweight recap of 20 DAYS, version 25.0 and five languages; reopen it any time from the notification center.
- **Lightweight celebration**: confetti uses only transform/opacity, respects reduced-motion settings, and is cleared immediately on close with no leftover timers.
- Full localization of the anniversary UI and release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 24.0 — Performance & Responsiveness

**Improved**

- **No memory leaks on window close**: drag/resize listeners attached to `document` are now removed when a window closes, and per-window process caches are released. Repeatedly opening and closing apps no longer accumulates detached DOM.
- **Timer hygiene**: `clearTimers()` now clears and resets every global timer handle (perf chart, focus, captions, voice, game bar, recorder, boot menu). Toggling features repeatedly can no longer orphan intervals in the background.
- **Fewer repaints**: Task Manager performance cards, the setup performance chart, the log overlay, Copilot typing, and the install animation now update in place instead of rebuilding whole DOM/SVG subtrees. The clock caches its `Intl.DateTimeFormat` instance, and the install loop stops animating while paused.
- Full localization of the new release notes in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 23.1 — Start Menu Reset

**Added**

- **Cleaner pinned area**: the Start menu now shows 12 essential apps by default instead of 40+ tiles, making the menu shorter and faster to scan.
- **Categorized all apps**: every app is grouped into System, Productivity, Creative, Settings and Tools, with instant keyword search across all apps.
- **Pin control**: pin or unpin any app from the all-apps list; the layout is saved locally and can be restored to the default with one click.
- **Ctrl+A skip shortcut**: press Ctrl+A (or Cmd+A) anywhere in the setup flow to jump straight to the desktop; browser select-all is preserved inside text fields and on the desktop. Listed in the keyboard-shortcuts help.
- Full localization of the new strings in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 23.0 — Advanced System Tools

**Added**

- **Device Manager**: browse hardware by category, check driver health, disable/enable, uninstall devices and rescan hardware.
- **Disk Management**: visual disk and partition map with new simple volume, format, shrink volume and change drive letter actions.
- **Registry Editor**: browse the registry tree, add string or DWORD values, edit/delete values and search keys. Simulation only.
- **Windows Terminal**: tabbed PowerShell / Command Prompt shells with built-in commands, command history and copyable output.
- **Services**: inspect service status, startup type, path and dependencies; start, stop or restart services.
- Full localization for all five new apps in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 22.0 — System Apps Expansion

**Added**

- **Printers & scanners**: add/remove printers and scanners, set default, print a test page, and manage a live print queue window (pause/resume/cancel jobs).
- **Bluetooth & devices**: toggle Bluetooth, pair or unpair devices with battery levels, and connect/disconnect.
- **Task Scheduler**: create tasks with triggers and actions, enable/disable, run on demand, and browse the task library.
- **Event Viewer**: browsable Windows Logs with levels, sources, timestamps and event details; filter by level and clear logs.
- **Windows Sandbox**: disposable sandbox desktop with its own apps and state, reset on close.
- Full localization for all five new apps in zh-CN, zh-TW, en-US, ja-JP and ko-KR.

### 15.1 — Quality Update

**Fixed**

- Dark mode: Settings text is now readable (dark theme variables and hard-coded colors corrected).
- Taskbar and tray icons are no longer inverted by the legacy dark-mode filter.
- Toggle switch thumb no longer overflows the track in the "on" state.
- Notification center no longer shows "No new notifications" while notifications exist; the empty state returns after clearing.
- Dark-mode scrollbars are now translucent instead of bright white.

**Added**

- Task Manager: new **Startup** tab with four startup apps, impact level (High/Medium/Low) and per-app enable/disable.
- Clipboard history: **pin** an entry to the top and **delete** individual entries (kept for the session).
- Settings search: shows "No matching settings" when nothing matches.

### 20.0 — System Tools

- **Task Manager**: Processes and Performance tabs, app and system processes, live CPU/memory/disk/network charts, end task.
- **Clipboard history** (Ctrl+Shift+V): records copied text, click to copy again, up to 12 entries.
- **Storage Sense**: scans temporary files, Recycle Bin and update cache, then cleans them with a progress animation.
- **Focus assist**: 25-minute countdown, suppresses toasts while active, auto-restores when finished.
- **Settings search**: filters the navigation list live, Enter jumps to the first match, Esc clears.
- **Keyboard shortcut guide**: hold Win or click the version badge to open it.
- **Dynamic theme**: derives the accent color from the wallpaper and switches dark/light by time of day.
- **Install report export**: saves edition, device, partition and duration as Markdown from the finish page.
- **Notification cleanup**: unread dot, mark as read on open, clear all at once.

### 14.0 — Interface Rewrite

- Rewrote the visual language of dialogs, forms, the install page, OOBE and the desktop shell.
- New motion system: spring easing, staggered entrances, window scale-in, page cross-fade, dock-style taskbar magnification, pointer parallax and button ripples.
- New Fluent icon pack (inline SVG sprite) across desktop, Start, taskbar, tray and title bars.
- Performance pass: lower backdrop blur radii, `contain: layout paint` on overlays, passive and rAF-throttled pointer events, and animations paused while the page is hidden.
- Reduced-motion option in Settings > Personalization, plus OS `prefers-reduced-motion` support.


### Earlier

Versions 3.0–13.0 added the multi-language installer, OOBE, desktop environment, built-in apps, camera recording, local-time-aware apps, and per-version documentation pages.

This program use MIT License!

---

MIT License

Copyright (c) 2026 Chentiansuing

Permission is hereby granted, free of charge, to any person obtaining a copy  
of this software and associated documentation files (the "Software"), to deal  
in the Software without restriction, including without limitation the rights  
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell  
copies of the Software, and to permit persons to whom the Software is  
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all  
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR  
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,  
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE  
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER  
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,  
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALING
---------------------------------------------------------------------

---

No link and copyright to Windows,Microsoft,and all of others.  
Using AI To create.No obfuscate.  
Any resemblance to actual persons or events is purely coincidental.

(c) 2026 Chentiansuing.All rights reserved.  
Any problems please commit in pull ruquest/discussion.
