#!/usr/bin/env python3
"""
와우 포에버(KR) 경매장 수집기 — Blizzard 공식 Game Data / Auction House API.

- dynamic-forever-kr 네임스페이스의 경매장 매물을 서버 구분(PvP / 일반(PvE))과
  진영(얼라이언스/호드/검은바다)별로 나누어 단가 기준 집계한다.
- Blizzard API는 경매장 이름을 '얼라이언스 경매장'처럼 진영 이름만으로 내려줘서
  PvP·일반(PvE) 경매장이 이름이 같다. 실제 구분은 경매장 ID로 한다(REALMS 참고).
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
import subprocess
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

# 경매장 ID → 서버 구분·진영 매핑.
# - ruleset 1 = "PvP", ruleset 2 = "일반(PvE)" (data/wow/ruleset/{id} 응답의 name)
# - KR 포에버에서 실제 매물이 있는 경매장은 6곳이며 두 서버로 나뉜다.
#   PvP(connectedRealm 1):   110 얼라이언스 · 113 호드 · 116 검은바다
#   일반(PvE)(connectedRealm 2): 111 얼라이언스 · 114 호드 · 117 검은바다
#   (2026-12-16 tradly.co.kr 경매장 API 의 auctionHouseId 매핑과 최저가·물량 대조로 확인,
#    ruleset index 가 두 ruleset 모두에 15개 경매장 ID 를 나열하므로 이름만으로는 구분 불가)
REALMS = {
    "pvp": {"name": "PvP", "ruleset": 1, "houses": {110: "alliance", 113: "horde", 116: "blackwater"}},
    "pve": {"name": "일반(PvE)", "ruleset": 2, "houses": {111: "alliance", 114: "horde", 117: "blackwater"}},
}
HOUSE_REALM = {hid: (rk, fac) for rk, rv in REALMS.items() for hid, fac in rv["houses"].items()}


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


def fetch_house(token, hid, rid, realm):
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
            "realm": realm, "rows": rows, "auctions": n_auctions, "commodities": n_comm}


def _aggregate_factions(houses):
    """한 서버(realms) 안의 경매장 매물을 진영별로 합쳐 아이템 통계로 만든다."""
    merged = {}
    for h in houses:
        if not h or not h["faction"]:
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
    return out


def aggregate(results):
    """서버(PvP / 일반(PvE))별로 따로 집계한다."""
    realms = {}
    houses = []
    for rk, rv in REALMS.items():
        hs = sorted([h for h in results if h and h.get("realm") == rk], key=lambda h: h["house"])
        hmeta = [{"id": h["house"], "name": h["name"], "faction": h["faction"], "realm": rk,
                  "auctions": h["auctions"], "commodities": h["commodities"],
                  "listings": len(h["rows"])} for h in hs]
        houses.extend(hmeta)
        facs = _aggregate_factions(hs)
        realms[rk] = {
            "name": rv["name"],
            "factions": facs,
            "houses": hmeta,
            "auction_count": sum(h["auctions"] for h in hs),
            "commodity_count": sum(h["commodities"] for h in hs),
            "item_count": sum(len(v) for v in facs.values()),
        }
    return realms, houses


def _git(args, cwd, check=False):
    r = subprocess.run(["git", *args], cwd=cwd, text=True, capture_output=True)
    if check and r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} :: {r.stderr.strip()}")
    return r


def publish_data(repo_root, rel_paths, retries=5):
    """수집 결과를 커밋하고 main 에 올린다(수동 실행 때는 호출하지 않는다).

    2026-12-17까지 워크플로 마지막 단계의 `git push` 가 하루 몇 번
    `! [rejected] main -> main (fetch first)` 로 실패했다. 수집에 2~3분이 걸리는
    동안 POE2 시세 갱신 등 다른 파이프라인이 먼저 main 에 push 해서 생기는
    non-fast-forward 이고, 수집 결과는 매번 새로 만든 값이므로 최신 main 위에
    다시 얹어 재시도하면 된다. (워크플로 파일 수정은 저장소 앱에 workflows
    권한이 없어 막히므로 스크립트에서 처리한다. 이미 올렸다면 워크플로의
    커밋 단계는 'no changes' 로 끝나 실행이 성공한다.)
    """
    if _git(["rev-parse", "--is-inside-work-tree"], repo_root).returncode != 0:
        print("      ! git 저장소가 아니어서 커밋을 건너뜀", file=sys.stderr)
        return False
    _git(["config", "user.name", "wow-ah-bot"], repo_root)
    _git(["config", "user.email", "actions@users.noreply.github.com"], repo_root)
    _git(["add", *rel_paths], repo_root, check=True)
    if _git(["diff", "--cached", "--quiet"], repo_root).returncode == 0:
        print("      커밋할 변경 없음", flush=True)
        return True

    snapshot = {}
    for rel in rel_paths:
        with open(os.path.join(repo_root, rel), "rb") as f:
            snapshot[rel] = f.read()

    def commit():
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        _git(["commit", "-m", f"chore(wow-ah): 경매장 시세 자동 갱신 {stamp}"],
             repo_root, check=True)

    commit()
    for attempt in range(1, retries + 1):
        if _git(["push", "origin", "HEAD:main"], repo_root).returncode == 0:
            print(f"      push 완료(시도 {attempt}회)", flush=True)
            return True
        print(f"      push 거부됨 · 최신 main 위에서 재시도 {attempt}/{retries}", flush=True)
        time.sleep(2 * attempt)
        if _git(["fetch", "--depth=1", "origin", "main"], repo_root).returncode != 0:
            continue
        _git(["reset", "--hard", "FETCH_HEAD"], repo_root, check=True)
        for rel, blob in snapshot.items():
            with open(os.path.join(repo_root, rel), "wb") as f:
                f.write(blob)
        _git(["add", *rel_paths], repo_root, check=True)
        if _git(["diff", "--cached", "--quiet"], repo_root).returncode == 0:
            print("      최신 main 에 같은 데이터가 이미 있음", flush=True)
            return True
        commit()
    print("      ! 경매장 데이터 push 가 재시도 끝에 실패", file=sys.stderr)
    return False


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
    listed = house_list(token)
    unknown = [hid for hid, _ in listed if hid not in HOUSE_REALM]
    targets = [(hid, HOUSE_REALM[hid][0]) for hid, _ in listed if hid in HOUSE_REALM]
    print(f"      ruleset×house {len(listed)}개 · PvP/PvE 매핑 대상 {len(targets)}곳"
          + (f" · 미매핑 무시 {unknown}" if unknown else ""), flush=True)

    print("[2/4] 매물 수집", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = [ex.submit(fetch_house, token, hid, REALMS[rk]["ruleset"], rk) for hid, rk in targets]
        for f in as_completed(futs):
            r = f.result()
            if r:
                results.append(r)
                print(f"      [{REALMS[r['realm']]['name']}] #{r['house']} {r['name']}: "
                      f"매물 {r['auctions']} · 소모품 {r['commodities']}", flush=True)
    realms, hmeta = aggregate(results)
    total = sum(rv["item_count"] for rv in realms.values())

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
            "default_realm": "pvp",
            "realms": {rk: {"name": rv["name"], "auction_count": rv["auction_count"],
                            "commodity_count": rv["commodity_count"], "item_count": rv["item_count"],
                            "houses": rv["houses"]} for rk, rv in realms.items()},
            "source": "Blizzard Game Data API · Auction House",
        },
        # 이전 버전 페이지 호환: factions 는 기본 서버(PvP) 집계
        "factions": realms["pvp"]["factions"],
        "realms": {rk: {"name": rv["name"], "factions": rv["factions"]} for rk, rv in realms.items()},
    }
    with open(os.path.join(args.out, "forever-kr.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    print("[3/4] 아이템 이름", flush=True)
    need = set()
    for rv in realms.values():
        for items in rv["factions"].values():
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

    if os.environ.get("GITHUB_ACTIONS") == "true":
        repo_root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
        rels = [os.path.relpath(os.path.abspath(os.path.join(args.out, name)), repo_root)
                for name in ("forever-kr.json", "items-ko.json")]
        rels = [p.replace(os.sep, "/") for p in rels]
        print("[publish] 수집 결과 커밋·푸시", flush=True)
        if not publish_data(repo_root, rels):
            sys.exit("경매장 데이터 push 실패")


if __name__ == "__main__":
    main()
