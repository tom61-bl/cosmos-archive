# Cosmos Archive · 生日宇宙策展馆

> **Type any date (1980–2026) to curate the real NASA Astronomy Picture of the Day from that night — framed in 6 zero-plastic museum materials, sealed as a darkroom silver-gelatin gift link, and exportable at 600 DPI Ultra-HD.**

[![CI & GitHub Pages](https://github.com/tom61-bl/cosmos-archive/actions/workflows/pages.yml/badge.svg)](https://github.com/tom61-bl/cosmos-archive/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-171716.svg)](LICENSE)
[![NASA APOD Shards](https://img.shields.io/badge/NASA_APOD-10%2C967%2B_Photos_%C2%B7_366_Days-0b101d.svg)](https://tom61-bl.github.io/cosmos-archive/)
[![Zero Build](https://img.shields.io/badge/Stack-Vanilla_ES_Modules_%2B_Python-3b4252.svg)](#architecture)

### [Launch Live Studio — `tom61-bl.github.io/cosmos-archive` ↗](https://tom61-bl.github.io/cosmos-archive/)

![Cosmos Archive — Darkroom Starry Gallery Preview](docs/assets/preview-cosmos.png)

---

## Highlights

- **366/366 Calendar Days · 10,967+ Verified NASA APOD Shards** — Pre-indexed into 12 immutable monthly JSON shards (`public/data/01.json`–`12.json`) backed by NASA Science DAM `dynamicimage` CDN for zero-503 static playback and instant 0ms cached frame switching.
- **6 Museum-Grade Physical Material Frames** — Spring-damped 3D physics (desktop mouse + passive mobile touch) with procedural cotton paper/anodized metal grain and decoupled cast shadows:
  1. **Bauhaus Suspension** — Brushed stainless rods & optical floating acrylic slab
  2. **Polaroid Blush Cotton** — Dusty rose archival cotton paper edition
  3. **SX-70 Twilight Opal** — Iridescent mother-of-pearl sheen
  4. **Gallery Pure White** — 45° beveled museum box frame
  5. **Ando Architectural Slate** — Matte concrete gray mat & frame
  6. **Palomar Observatory** — Anodized black aluminum glass plate with reticle ticks & lunar telemetry
- **Analog Darkroom Gift Mode (`?g=`)** — Generate an encoded, recipient-only gift URL that opens behind a darkroom safelight veil and develops the photograph through a 4.6-second silver-gelatin chemical bath & liquid meniscus sweep.
- **600 DPI 2× Ultra-HD & Lockscreen Exports** — Native HTML5 Canvas exports with mixed CJK/Latin typography wrapping:
  - Framed Photo Print (up to `3600 × 2520 px`)
  - 9 × 12 cm Museum Exhibition Placard (`2126 × 2834 px`)
  - 9:19.5 Clock-Safe Phone Lockscreen Wallpaper (`1290 × 2796 px`)
- **Astronomical Lunar Phase & 3-Part Curatorial Notes** — Computes exact synodic lunar phase for any birth night (including 1980–1995 pre-APOD era milestones) and generates a 3-part exhibition narrative.

---

## Architecture

```text
cosmos-archive/
├── public/
│   ├── index.html          # Semantic studio UI, darkroom gift veil, SEO/OG metadata
│   ├── styles.css          # Daylight & starry dark gallery themes, 6 physical frames
│   ├── data/01..12.json    # 12 monthly shards (366/366 days, 10,967+ NASA APOD records)
│   └── js/
│       ├── cosmos.js       # Pure domain engine: date validation, lunar math, gift codec, curatorial notes
│       ├── frames.js       # Single source of truth palettes + 600 DPI Canvas exporters
│       ├── stage.js        # Spring-damped 3D rig (mouse + touch) & 4.6s darkroom controller
│       └── main.js         # Thin UI coordinator, prefetch pipeline & keyboard navigation (← / →)
├── server.py               # Optional zero-dependency Python dev server & SSRF-hardened NASA image proxy
├── tests/
│   ├── cosmos.test.mjs     # Node.js built-in test runner (domain, shards, DOM/SEO, CSS & config guardrails)
│   └── test_server.py      # Python unittest (JS/Python lunar math parity & SSRF guardrail)
└── .github/workflows/
    └── pages.yml           # PR + Push CI verification & automated GitHub Pages deployment
```

---

## Quick Start

### 1. Run Locally (Zero Dependencies)

```bash
git clone https://github.com/tom61-bl/cosmos-archive.git
cd cosmos-archive
python3 server.py
# Open http://localhost:3080
```

Or deploy `public/` directly to GitHub Pages, Vercel (`vercel.json` preconfigured), or Cloudflare Pages — no bundler or build step required.

### 2. Run Automated Guardrail Tests

```bash
npm test          # Node.js domain, 366-day shard integrity, DOM/SEO & CSS guardrails
npm run test:py   # Python lunar parity & SSRF image proxy guardrails
```

---

## 中文简介

**Cosmos Archive · 生日宇宙策展馆** 是一个零构建、美术馆级的天文摄影策展与线上赠礼 Web 应用：

- **覆盖 1980–2026 全部年份**：内置 12 个月度分片共 **10,967+ 张 NASA APOD 官方真实天文影像**，366 天全覆盖，静态秒开。
- **6 款去塑料感实体装裱**：包豪斯金属杆悬浮亚克力、宝丽来蔷薇粉绒棉纸、SX-70 暮光贝母、象牙纯白立体框、安藤建筑暖灰框、帕洛马天文台深空黑铝底片；支持桌面端与移动端触控阻尼 3D 光影及 `← / →` 键盘切换底片。
- **暗房银盐显影礼盒（`?g=`）**：一键生成专属加密礼物链接，收礼人打开后经历安全灯暗房拆封与 4.6 秒银盐显影定影仪式。
- **600 DPI 超清打印与锁屏壁纸**：一键导出高分辨率装裱星图、9 × 12 cm 美术馆展签（含出生当晚月相、公转天数与三段式策展解说）以及 `1290 × 2796 px` 避让锁屏时钟的深空手机壁纸。

---

## License

MIT © [tom61-bl](https://github.com/tom61-bl) — Astronomical photography sourced from [NASA Astronomy Picture of the Day (APOD)](https://apod.nasa.gov/).
