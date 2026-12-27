import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALLOWED_STYLES,
  isValidGregorianDate,
  computeLunarPhase,
  encodeGiftToken,
  decodeGiftToken,
  hydrateShardRecord,
  getImageCandidates,
  buildCuratorialNotes,
} from "../public/js/cosmos.js";
import { FRAME_PALETTES, tokenizeMixedText } from "../public/js/frames.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DATA_DIR = path.join(PUBLIC_DIR, "data");

test("Gregorian date guardrail accepts 1980-2026 & leap days and rejects invalid dates", () => {
  assert.equal(isValidGregorianDate(1980, 1, 1), true);
  assert.equal(isValidGregorianDate(2000, 2, 29), true);
  assert.equal(isValidGregorianDate(null, 2, 29), true);
  assert.equal(isValidGregorianDate(2001, 2, 29), false);
  assert.equal(isValidGregorianDate(2020, 2, 30), false);
  assert.equal(isValidGregorianDate(1979, 5, 20), false);
});

test("Astronomical lunar phase accurately computes pre-1995 and post-1995 birth nights", () => {
  const oct1989 = computeLunarPhase(1989, 10, 1);
  assert.equal(oct1989.nameCn, "新月");
  assert.ok(oct1989.illumination <= 3);

  const jul2005 = computeLunarPhase(2005, 7, 13);
  assert.equal(jul2005.nameCn, "上弦月");
  assert.ok(jul2005.illumination >= 35 && jul2005.illumination <= 50);
});

test("Exclusive gift token round-trips CJK recipient, sender, and message cleanly", () => {
  const payload = {
    y: 1994,
    m: 10,
    d: 1,
    p: "2025-10-01",
    s: "blush",
    w: "gallery",
    to: "林溪",
    from: "阿哲",
    msg: "愿你永远有仰望星空的自由，生日快乐！",
  };
  const token = encodeGiftToken(payload);
  assert.ok(!token.includes("林溪"), "Token must not expose plaintext recipient in URL");
  const decoded = decodeGiftToken(token);
  assert.deepEqual(decoded, payload);
  assert.equal(decodeGiftToken("not-valid-base64!!!"), null);
});

test("Mixed CJK and Latin tokenizer splits Chinese per character without breaking English words", () => {
  const tokens = tokenizeMixedText("Happy 生日 to 林溪!");
  assert.ok(tokens.includes("Happy"));
  assert.ok(tokens.includes("生"));
  assert.ok(tokens.includes("日"));
});

test("Curatorial 3-part narrative injects 1980-1995 era milestones and orbit counts", () => {
  const item = {
    title: "The Eagle Nebula",
    archiveId: "AP190713",
    explanation: "Star-forming pillars in the Eagle Nebula.",
  };
  const lunar = computeLunarPhase(1990, 7, 13);
  const notes = buildCuratorialNotes(item, { year: 1990, month: 7, day: 13 }, lunar, 13290);
  assert.ok(notes.what.includes("The Eagle Nebula"));
  assert.ok(notes.meaning.includes("1990 年") && notes.meaning.includes("暗淡蓝点"));
  assert.ok(notes.elevation.includes("公转了") && notes.elevation.includes("13,290"));
});

test("Single source of truth FRAME_PALETTES covers all 6 distinct frame styles", () => {
  for (const style of ["bauhaus", "blush", "polaroid", "white", "slate", "observatory"]) {
    assert.ok(FRAME_PALETTES[style], `Missing palette for ${style}`);
  }
});

test("All 12 monthly shards cover 366/366 calendar days and >10,000 valid NASA DAM URLs", () => {
  let totalDays = 0;
  let totalPhotos = 0;

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    const file = path.join(DATA_DIR, `${mm}.json`);
    assert.ok(fs.existsSync(file), `Missing shard ${mm}.json`);
    const shard = JSON.parse(fs.readFileSync(file, "utf-8"));
    const dayKeys = Object.keys(shard);
    totalDays += dayKeys.length;

    for (const dd of dayKeys) {
      const list = shard[dd];
      assert.ok(Array.isArray(list) && list.length > 0, `Empty day ${mm}-${dd}`);
      totalPhotos += list.length;

      const hydrated = hydrateShardRecord(list[0], 2005);
      const candidates = getImageCandidates(hydrated, 960);
      assert.ok(
        candidates[0].startsWith("https://assets.science.nasa.gov/"),
        `Invalid DAM candidate URL on ${mm}-${dd}: ${candidates[0]}`
      );
    }
  }

  assert.equal(totalDays, 366, `Expected all 366 calendar days, got ${totalDays}`);
  assert.ok(totalPhotos > 10500, `Expected >10,500 NASA photos, got ${totalPhotos}`);
});

test("Legacy GIF assets bypass NASA dynamicimage resizer and fall back to raw DAM URLs", () => {
  const gifItem = hydrateShardRecord(
    ["1996-05-01", "Legacy Comet Animation", "NASA", "https://apod.nasa.gov/apod/image/comet.gif", "", ""],
    1996
  );
  const candidates = getImageCandidates(gifItem, 960);
  assert.ok(candidates.length >= 1);
  assert.ok(
    candidates.every((u) => !u.includes("/dynamicimage/")),
    `GIF URL must bypass dynamicimage resizer: ${candidates.join(", ")}`
  );
  assert.ok(candidates[0].includes("/content/dam/"));
});

test("HTML SEO, Open Graph, favicon, and 6-frame DOM sync guardrails", () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
  for (const needle of [
    'rel="canonical"',
    'rel="icon"',
    'property="og:title"',
    'property="og:description"',
    'property="og:image"',
    'name="twitter:card"',
    'id="styleActiveDesc"',
    'id="btnRandom"',
  ]) {
    assert.ok(html.includes(needle), `public/index.html missing ${needle}`);
  }
  for (const style of ALLOWED_STYLES) {
    assert.ok(html.includes(`id="frame-${style}"`), `Missing frame DOM #frame-${style}`);
    assert.ok(html.includes(`data-style="${style}"`), `Missing style selector button data-style="${style}"`);
  }
});

test("CSS has no dead frame rules, duplicate develop keyframes, or 90vw mobile overflow traps", () => {
  const css = fs.readFileSync(path.join(PUBLIC_DIR, "styles.css"), "utf-8");
  assert.ok(!css.includes(".frame-carbon"), "Dead CSS .frame-carbon should remain removed");
  assert.ok(!css.includes("@keyframes silverDevelop"), "Duplicate keyframe silverDevelop should remain removed");
  assert.ok(!css.includes("90vw"), "Frames should use 100% max-width instead of 90vw to prevent mobile clipping");
  assert.ok(css.includes("overflow-x: clip"), "Root overflow-x: clip guardrail missing");
});

test("Static deployment config (vercel.json) and MIT LICENSE are intact", () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "vercel.json"), "utf-8"));
  assert.equal(vercel.outputDirectory, "public");
  assert.equal(vercel.buildCommand, "");
  assert.ok(fs.existsSync(path.join(ROOT_DIR, "LICENSE")), "Missing MIT LICENSE file");
});
