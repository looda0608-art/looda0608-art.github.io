#!/usr/bin/env python3
"""wow-ah/data/crates.json 빌더 — 잘못 놓인 보급품 상자 30종.

Blizzard 게임 데이터 API(static-forever-kr)의 아이템 '사용 효과' 설명에서
상자별 묶음(재료 이름·수량)을 그대로 뽑고, 재료 이름을 아이템 ID로 매핑한다.

사용:
    BLIZZARD_CLIENT_SECRET=... python3 scripts/build_crates.py
(비밀값은 출력·파일·커밋에 남기지 않는다.)
"""
import base64
import json
import os
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

CLIENT_ID = "d663663ca43e469bb9d73d934253324a"
NS = "static-forever-kr"
LOCALE = "ko_KR"
BASE = "https://kr.api.blizzard.com"
CRATE_IDS = list(range(248682, 248714))  # 248682~248713, 일부 ID는 존재하지 않음
RANKS = {
    "초급": {"favor": 5, "gold": 250},
    "수습": {"favor": 10, "gold": 500},
    "숙련": {"favor": 15, "gold": 750},
    "전문": {"favor": 20, "gold": 1000, "estimated": True},
}
NOTE = (
    "와우 포에버 1.60.1 잘못 놓인 보급품(재료 상자) 30종. 상자별 '묶음 중 하나' 재료 목록·요구 레벨·"
    "품질은 Blizzard 게임 데이터 API(static-forever-kr, 빌드 1.60.1.70399, 2026-12-16 조회)의 "
    "아이템 사용 효과 설명에서 그대로 옮겼습니다. 호의·골드 보상은 베타 공개 자료 기준"
    "(초급 5/2s50·수습 10/5s·숙련 15/7s50, 고급(녹색)은 2배)이고 전문 등급은 받는 퀘스트가 "
    "아직 확인되지 않아 미확인입니다."
)


def token():
    cid = os.environ.get("BLIZZARD_CLIENT_ID", CLIENT_ID)
    sec = os.environ["BLIZZARD_CLIENT_SECRET"]
    basic = base64.b64encode(f"{cid}:{sec}".encode()).decode()
    req = urllib.request.Request(
        "https://oauth.battle.net/token",
        data=b"grant_type=client_credentials",
        headers={"Authorization": "Basic " + basic,
                 "Content-Type": "application/x-www-form-urlencoded"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["access_token"]


def get(tok, path):
    req = urllib.request.Request(BASE + path, headers={"Authorization": "Bearer " + tok})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


def rank_of(name):
    for r in ("초급", "수습", "숙련", "전문"):
        if r in name:
            return r
    return "?"


def main():
    tok = token()
    crates, names = [], []
    for iid in CRATE_IDS:
        try:
            d = get(tok, f"/data/wow/item/{iid}?namespace={NS}&locale={LOCALE}")
        except Exception:
            continue
        if not d.get("name", "").startswith("잘못 놓인 보급품:"):
            continue
        spells = (d.get("preview_item") or {}).get("spells") or []
        desc = spells[0].get("description", "") if spells else ""
        bundles = []
        for line in desc.replace("\r", "").split("\n"):
            m = re.match(r"^-\s*(\d+)\s+(.+)$", line.strip())
            if m:
                bundles.append((m.group(2).strip(), int(m.group(1))))
                if m.group(2).strip() not in names:
                    names.append(m.group(2).strip())
        crates.append({"id": iid, "name": d["name"], "rank": rank_of(d["name"]),
                       "quality": d["quality"]["type"], "req": d["required_level"],
                       "bundles": bundles})

    def find_id(nm):
        d = get(tok, "/data/wow/search/item?namespace=%s&locale=%s&name.ko_KR=%s&_pageSize=50"
                % (NS, LOCALE, urllib.parse.quote(nm)))
        for r in d.get("results", []):
            if r["data"]["name"].get(LOCALE) == nm:
                return int(r["key"]["href"].split("/item/")[1].split("?")[0])
        return None

    idmap = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        for nm, iid in zip(names, ex.map(find_id, names)):
            idmap[nm] = iid

    out = {"note": NOTE, "ranks": RANKS, "crates": []}
    for c in crates:
        out["crates"].append({
            "id": c["id"], "name": c["name"], "rank": c["rank"],
            "quality": c["quality"], "req": c["req"],
            "bundles": [[idmap[nm], nm, q] for nm, q in c["bundles"]],
        })

    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "crates.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"wrote {path}: {len(out['crates'])} crates, "
          f"{sum(len(c['bundles']) for c in out['crates'])} bundles")


if __name__ == "__main__":
    main()
