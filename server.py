#!/usr/bin/env python3
"""
Cosmos Archive — Real NASA APOD Birthday & Date Curation Server
Fetches 100% genuine NASA APOD photographs for any Month/Day (and optional Year),
caches images locally for instant zero-CORS 300 DPI canvas export, and serves the studio UI.
"""

import concurrent.futures
import datetime
import hashlib
import html as htmllib
import json
import math
import os
import re
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from typing import Optional

ALLOWED_IMAGE_HOSTS = frozenset({"assets.science.nasa.gov", "apod.nasa.gov"})


def is_allowed_nasa_image_url(url: str) -> bool:
    """Strict SSRF guardrail: only HTTPS URLs on official NASA APOD hosts."""
    if not url or any(ch in url for ch in ("\r", "\n", " ")):
        return False
    parsed = urllib.parse.urlparse(url)
    return (
        parsed.scheme == "https"
        and parsed.hostname in ALLOWED_IMAGE_HOSTS
        and parsed.username is None
        and parsed.password is None
    )

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
CACHE_DIR = os.path.join(BASE_DIR, "cache")
IMG_CACHE_DIR = os.path.join(CACHE_DIR, "images")
META_CACHE_DIR = os.path.join(CACHE_DIR, "meta")

os.makedirs(IMG_CACHE_DIR, exist_ok=True)
os.makedirs(META_CACHE_DIR, exist_ok=True)

USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

MONTH_NAMES = [
    "", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
]


def compute_lunar_phase(year: int, month: int, day: int) -> dict:
    """Compute astronomical lunar phase age & illumination for any Gregorian date."""
    # Reference known New Moon: 2000-01-06 18:14 UTC
    ref = datetime.datetime(2000, 1, 6, 18, 14, tzinfo=datetime.timezone.utc)
    target = datetime.datetime(year, month, day, 12, 0, tzinfo=datetime.timezone.utc)
    synodic = 29.53058867
    days = (target - ref).total_seconds() / 86400.0
    age = days % synodic
    frac = age / synodic
    illum = round((1 - math.cos(2 * math.pi * frac)) / 2 * 100)

    if age < 1.85 or age >= 27.68:
        name_en, name_cn = "New Moon", "新月"
    elif age < 5.54:
        name_en, name_cn = "Waxing Crescent", "蛾眉月"
    elif age < 9.23:
        name_en, name_cn = "First Quarter", "上弦月"
    elif age < 12.92:
        name_en, name_cn = "Waxing Gibbous", "盈凸月"
    elif age < 16.61:
        name_en, name_cn = "Full Moon", "满月"
    elif age < 20.30:
        name_en, name_cn = "Waning Gibbous", "亏凸月"
    elif age < 23.99:
        name_en, name_cn = "Last Quarter", "下弦月"
    else:
        name_en, name_cn = "Waning Crescent", "残月"

    return {
        "age": round(age, 1),
        "fraction": round(frac, 4),
        "illumination": illum,
        "nameEn": name_en,
        "nameCn": name_cn,
    }


def clean_joined_text(parts):
    text = " ".join(p.strip() for p in parts if p.strip())
    text = re.sub(r"\s+([.,;:!?\)])", r"\1", text)
    text = re.sub(r"(\()\s+", r"\1", text)
    text = re.sub(r"\s{2,}", " ", text)
    return text.strip()


def fetch_single_apod(year: int, month: int, day: int):
    """Fetch and parse a single real NASA APOD page (with disk cache)."""
    # APOD began 1995-06-16
    try:
        dt = datetime.date(year, month, day)
    except ValueError:
        return None
    today = datetime.date.today()
    if dt < datetime.date(1995, 6, 16) or dt > today:
        return None

    date_key = f"{year:04d}-{month:02d}-{day:02d}"
    cache_file = os.path.join(META_CACHE_DIR, f"{date_key}.json")
    if os.path.exists(cache_file):
        try:
            with open(cache_file, "r", encoding="utf-8") as f:
                cached = json.load(f)
                return cached if cached.get("imageUrl") else None
        except Exception:
            pass

    yy = f"{year % 100:02d}"
    apod_url = f"https://apod.nasa.gov/apod/ap{yy}{month:02d}{day:02d}.html"

    try:
        req = urllib.request.Request(apod_url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw_html = resp.read().decode("utf-8", errors="ignore")
            final_url = resp.geturl()
    except Exception:
        return None

    # Find real high-res NASA APOD DAM image (automatically skips video-only days!)
    dam_match = re.search(
        r"https://assets\.science\.nasa\.gov/content/dam/science/cds/apod/[^\s\"'<>]+\.(?:jpg|jpeg|png|webp)",
        raw_html,
        re.IGNORECASE,
    )
    if not dam_match:
        # Fallback to classic apod.nasa.gov/apod/image/ format if not redirected
        classic_match = re.search(
            r'(?:href|src)="(image/\d{4}/[^"]+\.(?:jpg|jpeg|png))"',
            raw_html,
            re.IGNORECASE,
        )
        if classic_match:
            img_url = "https://apod.nasa.gov/apod/" + classic_match.group(1)
        else:
            # Cache miss (video day) so we don't re-fetch
            with open(cache_file, "w", encoding="utf-8") as f:
                json.dump({"imageUrl": None}, f)
            return None
    else:
        img_url = dam_match.group(0)

    # Extract Title
    title_match = re.search(r'<meta\s+property="og:title"\s+content="([^"]+)"', raw_html, re.I)
    raw_title = htmllib.unescape(title_match.group(1)) if title_match else ""
    # Strip "APOD: YYYY Month DD - " and " - NASA Science"
    title = re.sub(r"^APOD:\s*\d{4}\s+[A-Za-z]+\s+\d{1,2}\s*[-–—]\s*", "", raw_title).strip()
    title = re.sub(r"\s*[-–—]\s*NASA Science\s*$", "", title).strip()
    if not title:
        title = f"Astronomy Picture of the Day ({date_key})"

    # Extract Explanation and Credit from cleaned text lines
    clean_html = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", raw_html, flags=re.S | re.I)
    plain = htmllib.unescape(re.sub(r"<[^>]+>", "\n", clean_html))
    lines = [l.strip() for l in plain.splitlines() if l.strip()]

    explanation = ""
    credit = "NASA / APOD"

    exp_idx = None
    date_idx = None
    for i, line in enumerate(lines):
        if line.startswith("Explanation:") and exp_idx is None:
            exp_idx = i
        elif exp_idx is not None and line == "Date" and i > exp_idx:
            date_idx = i
            break

    if exp_idx is not None:
        end_i = date_idx if date_idx else min(exp_idx + 25, len(lines))
        exp_parts = [lines[exp_idx].replace("Explanation:", "", 1).strip()] + lines[exp_idx + 1:end_i]
        explanation = clean_joined_text(exp_parts)

    for i, line in enumerate(lines):
        if line == "Credit" and i + 1 < len(lines):
            cred_parts = []
            for j in range(i + 1, min(i + 8, len(lines))):
                if lines[j].startswith("Authors & editors") or lines[j].startswith("A service of"):
                    break
                cred_parts.append(lines[j])
            c_txt = clean_joined_text(cred_parts)
            c_txt = re.sub(r"^(?:Image\s+)?Credit\s*(?:&\s*Copyright)?:\s*", "", c_txt, flags=re.I).strip()
            if c_txt:
                credit = c_txt
            break

    result = {
        "date": date_key,
        "displayDateEn": f"{MONTH_NAMES[month]} {day}, {year}",
        "displayDateCn": f"{year}年{month}月{day}日",
        "year": year,
        "month": month,
        "day": day,
        "archiveId": f"AP{yy}{month:02d}{day:02d}",
        "title": title,
        "credit": credit,
        "explanation": explanation,
        "rawImageUrl": img_url,
        "imageUrl": f"/api/image?url={urllib.parse.quote(img_url, safe='')}",
        "nasaUrl": final_url,
        "lunarPhase": compute_lunar_phase(year, month, day),
    }

    with open(cache_file, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False)

    return result


def fetch_date_collection(month: int, day: int, exact_year: Optional[int] = None, limit: int = 8, soft_budget: float = 6.0):
    """Fetch exact birth year APOD (if provided) + multiple real NASA APODs from the same month/day across years.
    Uses single-wave concurrency + adaptive early return: never returns 0 if requests are still in flight,
    but stops waiting on slow stragglers once enough valid photos have arrived.
    """
    import time
    current_year = datetime.date.today().year
    candidate_years = []

    if exact_year and 1995 <= exact_year <= current_year:
        candidate_years.append(exact_year)

    # Curated spread of recent & iconic NASA APOD years for rich variety (Webb, Hubble, New Horizons, Voyager, etc.)
    preferred = [
        current_year, current_year - 1, 2024, 2023, 2022, 2021, 2019,
        2018, 2016, 2015, 2013, 2011, 2009, 2007, 2005, 2003, 2000
    ]
    for y in preferred:
        if 1995 <= y <= current_year and y not in candidate_years:
            candidate_years.append(y)

    # Launch all 12 candidates in one wave instead of 8+4 sequential waves
    batch = candidate_years[:12]
    results = []
    by_year = {}
    need_exact = (exact_year is not None and 1995 <= exact_year <= current_year)
    started = time.perf_counter()

    ex = concurrent.futures.ThreadPoolExecutor(max_workers=len(batch))
    try:
        fut_map = {ex.submit(fetch_single_apod, y, month, day): y for y in batch}
        for fut in concurrent.futures.as_completed(fut_map):
            y = fut_map[fut]
            try:
                data = fut.result()
                if data:
                    data["isExactBirthday"] = (exact_year is not None and y == exact_year)
                    by_year[y] = data
            except Exception:
                pass

            exact_resolved = (not need_exact) or (exact_year in by_year) or fut_map_done(fut_map, exact_year)
            elapsed = time.perf_counter() - started
            # Stop immediately once we hit limit, or after soft_budget once we have >= 4 valid photos
            if exact_resolved and (len(by_year) >= limit or (len(by_year) >= 4 and elapsed >= soft_budget)):
                break
    finally:
        ex.shutdown(wait=False, cancel_futures=True)

    # Preserve order: exact birth year first, then newest-to-oldest
    for y in batch:
        if y in by_year:
            results.append(by_year[y])
            if len(results) >= limit:
                break

    return results


def fut_map_done(fut_map, target_year):
    for fut, y in fut_map.items():
        if y == target_year:
            return fut.done()
    return True


class CosmosHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def log_message(self, format, *args):
        # Quiet clean logging
        pass

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/apod":
            qs = urllib.parse.parse_qs(parsed.query)
            try:
                month = int(qs.get("month", [7])[0])
                day = int(qs.get("day", [13])[0])
                year_str = qs.get("year", [""])[0].strip()
                exact_year = int(year_str) if year_str else None
                if not (1 <= month <= 12 and 1 <= day <= 31):
                    raise ValueError("Invalid date")
                if exact_year is not None and not (1980 <= exact_year <= datetime.date.today().year):
                    raise ValueError("Invalid year")
                # Validate calendar day when exact year is provided (e.g., reject Feb 30)
                if exact_year is not None:
                    datetime.date(exact_year, month, day)
            except ValueError:
                return self.send_json({"error": "请输入有效的年份、月份与日期"}, status=400)

            # Fast path for shared gift links: fetch only the chosen photo date (1 request instead of 12)
            photo_date = qs.get("photo", [""])[0].strip()
            single_mode = qs.get("single", [""])[0] == "1"
            if single_mode and re.match(r"^\d{4}-\d{2}-\d{2}$", photo_date):
                py, pm, pd = map(int, photo_date.split("-"))
                item = fetch_single_apod(py, pm, pd)
                if item:
                    item["isExactBirthday"] = (exact_year is not None and py == exact_year)
                    birth_lunar = compute_lunar_phase(exact_year, month, day) if exact_year else None
                    return self.send_json({
                        "query": {"year": exact_year, "month": month, "day": day},
                        "birthLunarPhase": birth_lunar,
                        "count": 1,
                        "items": [item],
                    })

            items = fetch_date_collection(month, day, exact_year=exact_year, limit=8)
            birth_lunar = compute_lunar_phase(exact_year, month, day) if exact_year else None
            return self.send_json({
                "query": {"year": exact_year, "month": month, "day": day},
                "birthLunarPhase": birth_lunar,
                "count": len(items),
                "items": items,
            })

        if parsed.path == "/api/image":
            qs = urllib.parse.parse_qs(parsed.query)
            img_url = qs.get("url", [""])[0]
            if not is_allowed_nasa_image_url(img_url):
                self.send_error(400, "Invalid image URL")
                return

            key = hashlib.sha256(img_url.encode("utf-8")).hexdigest()
            ext = ".png" if img_url.lower().endswith(".png") else ".jpg"
            ctype = "image/png" if ext == ".png" else "image/jpeg"
            cached_path = os.path.join(IMG_CACHE_DIR, key + ext)

            if not os.path.exists(cached_path):
                try:
                    req = urllib.request.Request(img_url, headers={"User-Agent": USER_AGENT})
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        data = resp.read()
                    with open(cached_path, "wb") as f:
                        f.write(data)
                except Exception as e:
                    self.send_error(502, f"Failed to fetch NASA image: {e}")
                    return
            else:
                with open(cached_path, "rb") as f:
                    data = f.read()

            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            self.wfile.write(data)
            return

        return super().do_GET()


def main():
    port = int(os.environ.get("PORT", "3080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), CosmosHandler)
    print(f"Cosmos Archive server running at http://localhost:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
