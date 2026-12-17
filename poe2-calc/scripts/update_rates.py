#!/usr/bin/env python3
"""Fetch Path of Exile 2 currency prices and write poe2-calc/rates.json.

Source: poe2scout public API (https://api.poe2scout.com), which aggregates the
in-game Currency Exchange order book. The API sends no CORS header, so the page
cannot call it directly; this script runs server-side (GitHub Actions) and
commits a same-origin snapshot that the browser reads instead.

    python3 poe2-calc/scripts/update_rates.py [--out poe2-calc/rates.json] [--check]

Design notes
- Base unit is the Exalted Orb (price 1.0), the unit the game itself uses for
  small trades. Every other currency is stored as "how many Exalted Orbs one
  unit is worth" so the page never has to chain conversions.
- Only the current softcore challenge league is used. If the league changes
  (new season), the file follows it automatically.
- Writes nothing when the fetched data is unusable, so a bad API day leaves the
  previous snapshot in place instead of publishing zeroes.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request

API = "https://api.poe2scout.com/poe2"
UA = "loodatools-poe2-calc/1.0 (https://loodatools.com/poe2-calc/; looda0608@gmail.com)"

# Korean names for the currencies the calculator shows. poe2scout only sends
# English text, and the Korean client uses its own official wording.
KO_NAMES = {
    "exalted": "엑잘티드 오브",
    "greaterexaltedorb": "상위 엑잘티드 오브",
    "perfectexaltedorb": "완벽한 엑잘티드 오브",
    "divine": "신성한 오브",
    "chaos": "카오스 오브",
    "greaterchaosorb": "상위 카오스 오브",
    "perfectchaosorb": "완벽한 카오스 오브",
    "vaal": "바알 오브",
    "regal": "제왕의 오브",
    "greaterregalorb": "상위 제왕의 오브",
    "perfectregalorb": "완벽한 제왕의 오브",
    "alch": "연금술의 오브",
    "chance": "기회의 오브",
    "annul": "소멸의 오브",
    "transmute": "변환의 오브",
    "greaterorboftransmutation": "상위 변환의 오브",
    "perfectorboftransmutation": "완벽한 변환의 오브",
    "aug": "확장의 오브",
    "greaterorbofaugmentation": "상위 확장의 오브",
    "perfectorbofaugmentation": "완벽한 확장의 오브",
    "fracturingorb": "분열의 오브",
    "mirror": "칼란드라의 거울",
    "gcp": "보석세공사의 프리즘",
    "bauble": "유리세공사의 구슬",
    "whetstone": "대장장이의 숫돌",
    "scrap": "갑옷장이의 고철",
    "artificers": "장인의 오브",
    "etcher": "비전술사의 에칭",
    "hinekoraslock": "히네코라의 자물쇠",
    "cryptickey": "난해한 열쇠",
    "lesserjewellersorb": "하위 주얼러의 오브",
    "greaterjewellersorb": "상위 주얼러의 오브",
    "perfectjewellersorb": "완벽한 주얼러의 오브",
    "chanceshard": "기회의 파편",
    "regalshard": "제왕의 파편",
    "artificersshard": "장인의 파편",
    "transmutationshard": "변환의 파편",
    "wisdom": "지혜의 두루마리",
}

# Gold the Currency Exchange charges per item acquired. Read from poe2db's
# Currency Exchange page (https://poe2db.tw/us/Currency_Exchange), 2026-12-17.
# The in-game order window is authoritative; these are defaults the user can edit.
GOLD_FEE = {
    "exalted": 120,
    "greaterexaltedorb": 360,
    "perfectexaltedorb": 1000,
    "divine": 800,
    "chaos": 160,
    "greaterchaosorb": 500,
    "perfectchaosorb": 1500,
    "vaal": 160,
    "regal": 120,
    "greaterregalorb": 360,
    "perfectregalorb": 1000,
    "alch": 200,
    "chance": 1000,
    "annul": 1000,
    "fracturingorb": 1000,
    "mirror": 25000,
    "gcp": 1000,
    "bauble": 750,
    "whetstone": 500,
    "scrap": 250,
    "artificers": 1000,
    "etcher": 500,
    "transmute": 50,
    "greaterorboftransmutation": 150,
    "perfectorboftransmutation": 450,
    "aug": 20,
    "greaterorbofaugmentation": 60,
    "perfectorbofaugmentation": 180,
    "hinekoraslock": 6000,
    "cryptickey": 2500,
    "lesserjewellersorb": 200,
    "greaterjewellersorb": 600,
    "perfectjewellersorb": 1000,
    "wisdom": 1,
    "chanceshard": 100,
    "regalshard": 12,
    "artificersshard": 100,
    "transmutationshard": 4,
}


def norm(api_id: str) -> str:
    return "".join(ch for ch in (api_id or "").lower() if ch.isalnum())


def get_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return json.loads(r.read().decode("utf-8"))


def pick_league(leagues):
    current = [l for l in leagues if l.get("IsCurrent")]
    softcore = [l for l in current if not str(l.get("Value", "")).startswith("HC ")]
    return (softcore or current or leagues or [None])[0]


def update_preset(data) -> None:
    """Keep the page's offline preset in sync with rates.json.

    The page fetches rates.json first; the inline preset is only the fallback used
    when that fetch fails (file://, offline, a broken deploy). Refreshing it with
    every run means the fallback is never months old.
    """
    app = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app.js")
    if not os.path.exists(app):
        return
    src = open(app, encoding="utf-8").read()
    start = "/*RATES_PRESET_START*/"
    end = "/*RATES_PRESET_END*/"
    a, b = src.find(start), src.find(end)
    if a < 0 or b < 0 or b < a:
        print("preset markers not found in app.js", file=sys.stderr)
        return
    slim = {
        "league": data["league"],
        "fetchedAt": data["fetchedAt"],
        "source": data["source"],
        "sourceUrl": data["sourceUrl"],
        "goldSource": data["goldSource"],
        "items": [
            {"id": i["id"], "name": i["name"], "ko": i["ko"], "ex": i["ex"], "qty": i["qty"], "gold": i["gold"]}
            for i in data["items"]
        ],
    }
    out = src[:a + len(start)] + json.dumps(slim, ensure_ascii=False, separators=(",", ":")) + src[b:]
    if out != src:
        open(app, "w", encoding="utf-8").write(out)
        print("preset refreshed in app.js")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "rates.json"))
    ap.add_argument("--check", action="store_true", help="print the result, do not write")
    ap.add_argument("--min-items", type=int, default=15)
    args = ap.parse_args()

    leagues = get_json(API + "/Leagues")
    league = pick_league(leagues)
    if not league:
        print("no league returned", file=sys.stderr)
        return 2
    name = league["Value"]

    from urllib.parse import quote
    data = get_json(API + "/Leagues/" + quote(name) + "/Currencies/ByCategory?Category=currency&PerPage=200&Page=1")
    raw = data.get("Items") or []
    items, seen = [], set()
    for it in raw:
        api_id = norm(it.get("ApiId"))
        price = it.get("CurrentPrice")
        if not api_id or api_id in seen or not price or price <= 0:
            continue
        seen.add(api_id)
        en = (it.get("Text") or "").replace(" Orb", " Orb").strip()
        items.append({
            "id": api_id,
            "name": en,
            "ko": KO_NAMES.get(api_id, ""),
            "ex": round(float(price), 4),
            "qty": int(it.get("CurrentQuantity") or 0),
            "gold": GOLD_FEE.get(api_id, 0),
        })
    if len(items) < args.min_items:
        print("only %d usable items, refusing to write" % len(items), file=sys.stderr)
        return 3

    items.sort(key=lambda x: -x["ex"])
    divine = next((i for i in items if i["id"] == "divine"), None)
    if not divine:
        print("no divine price, refusing to write", file=sys.stderr)
        return 3

    out = {
        "schema": 1,
        "realm": "poe2",
        "league": name,
        "isHardcore": str(name).startswith("HC "),
        "base": "exalted",
        "source": "poe2scout (in-game Currency Exchange)",
        "sourceUrl": "https://poe2scout.com/",
        "api": "https://api.poe2scout.com/poe2",
        "goldSource": "poe2db.tw/us/Currency_Exchange (2026-12-17) — per item acquired, in-game window is authoritative",
        "fetchedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "exaltedPerDivine": round(divine["ex"], 4),
        "items": items,
    }

    if args.check:
        print(json.dumps(out, ensure_ascii=False, indent=2)[:2000])
        return 0

    old = None
    if os.path.exists(args.out):
        try:
            old = json.load(open(args.out, encoding="utf-8"))
        except Exception:
            old = None
    # Skip the write when nothing moved (keeps the hourly commit quiet).
    if old and old.get("league") == out["league"] and old.get("items") == out["items"]:
        update_preset(old)
        print("no change — %s, %d items" % (name, len(items)))
        return 0

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    update_preset(out)
    print("wrote %s — %s, %d items, 1 div = %.2f ex" % (args.out, name, len(items), divine["ex"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
