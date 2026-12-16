#!/usr/bin/env python3
"""
와우 포에버(KR) 경매장 수집기 — Blizzard 공식 Game Data / Auction House API.

- dynamic-forever-kr 네임스페이스의 모든 경매장(얼라이언스/호드/검은바다) 매물을 모아
  진영별로 단가 기준 집계한다.
- static-forever-kr 네임스페이스로 아이템 한국어 이름을 붙인다(items-ko.json).
- BLIZZARD_CLIENT_SECRET 은 환경변수에서만 읽고 절대 출력/저장하지 않는다.

사용:
    BLIZZARD_CLIENT_ID=... BLIZZARD_CLIENT_SECRET=... python3 fetch_wow_ah.py --out ../data
"""
import argparse
import base64
import json
import os
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone

CLIENT_ID = os.environ.get("BLIZZARD_CLIENT_ID", "d663663ca43e469bb9d73d934253324a")
CLIENT_SECRET = os.environ.get("BLIZZARD_CLIENT_SECRET", "")
REGION = os.environ.get("BLIZZARD_REGION", "kr")
API = f"https://{REGION}.api.blizzard.com"
NS_DYNAMIC = f"dynamic-forever-{REGION}"
NS_STATIC = f"static-forever-{REGION}"
LOCALE = "ko_KR"
TOP_ITEM_NAMES = int(os.environ.get("TOP_ITEM_NAMES", "2400"))


def make_token():
    if not CLIENT_SECRET:
        sys.exit("BLIZZARD_CLIENT_SECRET 환경변수가 필요합니다.")
    data = urllib.parse.urlencode({"grant_type": "client_credentials"}).encode()
    req = urllib.request.Request(
        "https://oauth.battle.net/token",
        data=data,
        headers={"Authorization": "Basic "
                 + base64.b64encode(f"{CLIENT_ID}:{CLIENT_SECRET}".encode()).decode()},
    )
    last = None
    for i in range(5):
        try:
            with urllib.request.urlopen(req, timeout=45) as r:
                return json.load(r)["access_token"]
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3 * (i + 1))
    sys.exit(f"OAuth 토큰 발급 실패: {last}")


def api(url, token, tries=4, timeout=180):
    last = None
    for i in range(tries):
        req = urllib.request.Request(
            url, headers={"Authorization": "Bearer " + token, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read()[:200].decode("utf-8", "replace")
            if e.code == 404:
                return None
            last = f"HTTP {e.code} {body}"
            time.sleep(1.5 * (i + 1))
        except Exception as e:  # noqa: BLE001
            last = str(e)
            time.sleep(1.5 * (i + 1))
    print(f"  ! 실패 {url} :: {last}", file=sys.stderr)
    return None


def house_list(token):
    """ruleset 인덱스에서 경매장 id를 모은다(중복 제거)."""
    ids = {}
    rs = api(f"{API}/data/wow/ruleset/index?namespace={NS_DYNAMIC}&locale={LOCALE}", token) or {}
    for r in rs.get("rulesets", []):
        idx = api(f"{API}/data/wow/ruleset/{r['id']}/auctions/?namespace={NS_DYNAMIC}&locale={LOCALE}", token) or {}
        for h in idx.get("auctions", []):
            hid = int(h["key"]["href"].split("/auctions/")[1].split("?")[0])
            ids.setdefault(hid, r["id"])
    return sorted(ids.items())


def faction_of(name):
    if "얼라" in name or "Alliance" in name:
        return "alliance"
    if "호드" in name or "Horde" in name:
        return "horde"
    if "검은바다" in name or "Blackwater" in name:
        return "blackwater"
    return None


def fetch_house(token, hid, rid):
    base = f"{API}/data/wow/ruleset/{rid}/auctions/{hid}?namespace={NS_DYNAMIC}&locale={LOCALE}"
    d = api(base, token)
    if not d:
        return None
    rows = []
    for a in d.get("auctions", []):
        q = a.get("quantity") or 0
        b = a.get("buyout") or 0
        if q and b:
            rows.append((a["item"]["id"], b / q, q))
    n_auctions = len(rows)
    curl = (d.get("commodities") or {}).get("href")
    n_comm = 0
    if curl:
        cd = api(curl + f"&locale={LOCALE}", token)
        if cd:
            for a in cd.get("auctions", []):
                q = a.get("quantity") or 0
                up = a.get("unit_price") or 0
                if q and up:
                    rows.append((a["item"]["id"], up, q))
            n_comm = len(cd.get("auctions", []))
    return {"house": hid, "name": d.get("name", ""), "faction": faction_of(d.get("name", "")),
            "rows": rows, "auctions": n_auctions, "commodities": n_comm}


def aggregate(results):
    merged = {}
    houses = []
    for h in results:
        if not h:
            continue
        houses.append({"id": h["house"], "name": h["name"], "faction": h["faction"],
                       "auctions": h["auctions"], "commodities": h["commodities"],
                       "listings": len(h["rows"])})
        if not h["faction"]:
            continue
        bucket = merged.setdefault(h["faction"], {})
        for iid, unit, qty in h["rows"]:
            b = bucket.setdefault(iid, [[], 0, 0, 0])
            b[0].append(unit)
            b[1] += qty
            b[2] += 1
            b[3] += unit * qty
    out = {}
    for fac, bucket in merged.items():
        items = {}
        for iid, (prices, qty, n, value) in bucket.items():
            prices.sort()
            items[str(iid)] = [round(prices[0]), round(statistics.median(prices)),
                               qty, n, round(value)]
        out[fac] = items
    return out, houses


def item_name(token, iid):
    d = api(f"{API}/data/wow/item/{iid}?namespace={NS_STATIC}&locale={LOCALE}", token,
            tries=2, timeout=60)
    if not d:
        return None
    return {"n": d.get("name"), "q": (d.get("quality") or {}).get("type"),
            "c": (d.get("item_class") or {}).get("name"),
            "s": (d.get("item_subclass") or {}).get("name"),
            "l": d.get("level"), "b": d.get("is_stackable", False)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data")
    ap.add_argument("--writs", default="data/writs.json")
    ap.add_argument("--workers", type=int, default=12)
    ap.add_argument("--budget", type=float, default=240.0)
    args = ap.parse_args()
    t0 = time.time()
    token = make_token()
    os.makedirs(args.out, exist_ok=True)

    print("[1/4] 경매장 목록", flush=True)
    houses = house_list(token)
    print(f"      house {len(houses)}곳", flush=True)

    print("[2/4] 매물 수집", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = [ex.submit(fetch_house, token, hid, rid) for hid, rid in houses]
        for f in as_completed(futs):
            r = f.result()
            if r:
                results.append(r)
                print(f"      #{r['house']} {r['name']}: 매물 {r['auctions']} · 소모품 "
                      f"{r['commodities']}", flush=True)
    agg, hmeta = aggregate(results)
    total = sum(len(v) for v in agg.values())

    kst = timezone(timedelta(hours=9))
    now = datetime.now(kst)
    payload = {
        "meta": {
            "updated": now.isoformat(timespec="seconds"),
            "updated_kst": now.strftime("%Y-%m-%d %H:%M"),
            "namespace": NS_DYNAMIC, "region": REGION, "locale": LOCALE,
            "houses": hmeta,
            "auction_count": sum(h["auctions"] for h in hmeta),
            "commodity_count": sum(h["commodities"] for h in hmeta),
            "item_count": total,
            "source": "Blizzard Game Data API · Auction House",
        },
        "factions": agg,
    }
    with open(os.path.join(args.out, "forever-kr.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    print("[3/4] 아이템 이름", flush=True)
    need = set()
    for items in agg.values():
        for iid, _ in sorted(items.items(), key=lambda kv: kv[1][3], reverse=True)[:TOP_ITEM_NAMES]:
            need.add(int(iid))
    if os.path.exists(args.writs):
        for w in json.load(open(args.writs, encoding="utf-8")).get("writs", []):
            for k in ("writ_id", "item_id"):
                if w.get(k):
                    need.add(int(w[k]))
    npath = os.path.join(args.out, "items-ko.json")
    names = {}
    if os.path.exists(npath):
        try:
            names = json.load(open(npath, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            names = {}
    todo = [i for i in sorted(need) if str(i) not in names]
    print(f"      필요 {len(need)}종 · 신규 {len(todo)}종", flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(item_name, token, i): i for i in todo}
        for f in as_completed(futs):
            if time.time() - t0 > args.budget:
                for x in futs:
                    x.cancel()
                break
            iid = futs[f]
            try:
                v = f.result()
            except Exception:  # noqa: BLE001
                v = None
            if v and v.get("n"):
                names[str(iid)] = v
            done += 1
            if done % 100 == 0:
                json.dump(names, open(npath, "w", encoding="utf-8"),
                          ensure_ascii=False, separators=(",", ":"))
                print(f"      {done}/{len(todo)}", flush=True)
    with open(npath, "w", encoding="utf-8") as f:
        json.dump(names, f, ensure_ascii=False, separators=(",", ":"))
    left = len([i for i in need if str(i) not in names])
    print(f"[4/4] 완료 · 아이템 {total}종 · 이름 {len(names)}종(남음 {left}) · {time.time()-t0:.0f}s",
          flush=True)


if __name__ == "__main__":
    main()
