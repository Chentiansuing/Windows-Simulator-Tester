# Windows Simulator Tester

A browser-based Windows 11 simulator built for exploration and testing. This is a merged, public build that combines **Beta Stable**, **Dev Feature Update** and **Tester**, and carries forward every release ever shipped. It is made with AI and published as-is.

> **Channel:** Tester (merged) · Alpha | Unstable
> **Current build:** `36.0.26350.2013` — **Power Tools Edition**

---

## Quick start

Double-click `outputs/web/启动（需本地服务器）.bat`, or run:

```bat
cd outputs\web
python serve.py
```

Then open **<http://127.0.0.1:8765/index.html>**.

- The `:8765` port is required. Visiting `http://127.0.0.1` alone uses port 80 and returns `ERR_CONNECTION_REFUSED`.
- If 8765 is busy: `set W11SIM_PORT=8791 && python serve.py`, then open `http://127.0.0.1:8791/index.html`.
- Hidden horror/dark mode is armed once with `--dark` and ends permanently with `Ctrl+R`; reloads and later normal launches stay bright.

---

## Current build — 26350.2013 Power Tools

Seven real features, added without rewriting any existing renderer:

| Feature | What it does |
| --- | --- |
| **Mouse Gesture Lab** | Right-drag in any of eight directions to trigger an action (close window, Start, desktop, search, switch window). Live trackpad, configurable action map, global handling on by default. |
| **Search Center** | Type once to search every app, command and historical release; `Enter` opens the first result, version hits jump into Rollback. |
| **Paint with real images** | "Insert image" button opens a local picker (PNG/JPG/GIF/WebP) and draws onto the real canvas via `FileReader`. |
| **Ctrl+C / V / S / Z** | Copy the Paint canvas, paste it back, save as PNG, undo the last stroke (20-step snapshot stack); editing fields are never hijacked. |
| **Version Rollback** | Snapshot current state, switch simulator identity to any of 14 historical releases; always restorable, no source files deleted. |
| **Mini Compiler** | JavaScript editor with a captured-`console` sandbox ("Run code") and copy-to-clipboard; output and errors shown inline. |
| **Syntax Check** | Lightweight linter flagging unclosed brackets/quotes with line numbers and common misspelled keywords (`functon`, `retun`, `cosole`, …). |

Everything from every earlier release is carried forward.

---

## What's inside

The simulator ships a broad set of apps and subsystems, all local-first and simulation-only unless explicitly stated:

- **Shell & desktop** — Fluent UI, themes, wallpapers, icon packs, BIOS POST simulation, layouts, context menus, Run 2.0, Command Palette, task manager, virtual desktops.
- **Productivity** — File Explorer Pro, Notepad, Paint, Photos, Snipping Tool, calendar, clipboard, widgets, text & color tools.
- **AI & assistants** — local intent-routing butlers, Copilot sessions, AI mail fill, AI vision (bring your own key), with text that never leaves the browser by default.
- **Devices & network** — phone link, smart pen, Bluetooth, real Wi-Fi scanning through the local bridge, device/hardware readouts, connectivity hub.
- **Developer tools** — Debugging API, mini compiler, syntax check, local runtime, certutil, bridge lab, search lab.
- **Games** — snake, tetris, 2048, minesweeper, reaction game, arcade with saved scores.
- **Settings & diagnostics** — a unified Settings Hub, feature flags, diagnostics center, audit and JSON export across 11 languages.

See [CHANGELOG.md](CHANGELOG.md) for the complete version-by-version history (66 releases).

---

## Architecture

- **Merged source** — all locale patches live in `work/all.py`; all web modules live in `work/all.js`. The original 172 sources are archived under `oldfiles/archive/com/<extension>/` with git history intact.
- **System Center** — one window groups the mail, notification, control, release, diagnostics, device, connectivity, studio and Alpha-channel centers; entries open the original apps through `AppWindows.open()`.
- **Local bridge** — `serve.py` exposes whitelisted, localhost-only APIs for hardware, filesystem, Wi-Fi, screenshots and system stats. No arbitrary shell arguments and no uploads.
- **Offline i18n** — all 11 language packs are embedded in `scripts/locales_builtin.js`; a built-in zh-CN fallback prevents raw keys before the pack loads.

---

## Release channels

`Stable` · `Beta` · `Dev` · `Tester` · `Alpha`. Channel switching is a clearly labelled local simulation — it downloads and installs nothing.

---

## License & notes

MIT License. Copyright (c) 2026 Chentiansuing.

This program uses AI to create. No obfuscation. No link or copyright to Windows, Microsoft, or any other third party. Any resemblance to actual persons or events is purely coincidental.

Any problems: please open a pull request or discussion.

<details>
<summary>Full MIT License</summary>

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

</details>

<!--
KNOWN ISSUES — 36.0.26341.9263 (Unstable Apps Edition)
These are reproducible in this build. All are simulated in-app and never
touch the real system; they recover automatically or via the on-screen button.

  KI-9263-01  Interface hang (卡死)
    Repro: Disk Cleaner -> "Scan". The UI freezes at "Not Responding".
    Recovery: "Force close" button; otherwise auto-recovers in ~12s.

  KI-9263-02  Crash / BSOD (崩溃)
    Repro: Disk Cleaner -> "Restart to finish". A blue screen appears with a
    stop code (DRIVER_IRQL_NOT_LESS_OR_EQUAL / CRITICAL_PROCESS_DIED).
    Recovery: "Restart" button; otherwise auto-recovers in ~12s.

  KI-9263-03  Missing DLL (找不到 .dll)
    Repro: Archive Tool -> check a file -> "Create self-extracting package".
    A startup error reports a missing msvcp140.dll / vcruntime140.dll, etc.
    Recovery: "Retry" / "Cancel"; otherwise auto-recovers in ~12s.

  KI-9263-04  Missing critical file (找不到关键文件)
    Repro: Disk Cleaner -> check "Old logs" -> "Start cleaning".
    A boot error reports a missing bootmgr / system configuration hive.
    Recovery: "OK" button; otherwise auto-recovers in ~12s.

  KI-9263-05  Screen artifacts (花屏)
    Repro: Photo Viewer -> open "corrupt_sample.jpg" -> "View full screen".
    Coloured blocks, noise and colour shift cover the screen.
    Recovery: auto-recovers in ~12s.

  KI-9263-06  Screen tearing (撕裂)
    Repro: Photo Viewer -> open "corrupt_sample.jpg" -> "Rotate".
    Horizontal bands shift and scroll as if refresh were out of sync.
    Recovery: auto-recovers in ~12s.

No fault lab, issue list or diagnostics console is exposed in the UI; the
rough edges only surface while using the apps as intended.
-->
