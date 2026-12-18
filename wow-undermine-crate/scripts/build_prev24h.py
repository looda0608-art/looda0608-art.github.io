#!/usr/bin/env python3
"""언더마인 상자 장부 — 24시간 전 경매장 최저가 스냅샷 생성기.

wow-ah 의 경매장 시세는 GitHub Actions 가 매시간 `wow-ah/data/forever-kr.json` 로
커밋한다. 이 스크립트는 그 git 히스토리에서 현재 파일(`meta.updated`)보다 약 24시간
전에 갱신된 스냅샷을 찾아, 상자 재료 21종의 경매장별 최저가만 뽑아
`wow-undermine-crate/data/prev24h.json` 에 저장한다.

사용:
    python3 wow-undermine-crate/scripts/build_prev24h.py            # hub-repo 루트 기준
    python3 wow-undermine-crate/scripts/build_prev24h.py --hours 24 --write
    python3 ... --rev <commit>   # 특정 커밋을 24시간 전 스냅샷으로 강제 지정

별도 서버 없이 정적 JSON 하나(수 KB)만 추가된다. 시세가 갱신되면 다시 실행해
스냅샷 기준을 옮길 수 있다(처음 배포 시 2026-12-17 12:39 KST 스냅샷).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOOL = HERE.parent
REPO = TOOL.parent
DATA_FILE = "wow-ah/data/forever-kr.json"


def git(*args: str) -> str:
    return subprocess.check_output(["git", "-C", str(REPO), *args], text=True)


def parse_iso(s: str) -> dt.datetime:
    return dt.datetime.fromisoformat(s)


def load_blob(rev: str) -> dict:
    raw = git("show", f"{rev}:{DATA_FILE}")
    return json.loads(raw)


def commit_revs() -> list[str]:
    out = git("log", "--format=%H", "--", DATA_FILE)
    return [x for x in out.splitlines() if x.strip()]


def find_snapshot(cur_updated: dt.datetime, hours: float, forced_rev: str | None) -> tuple[str, dict]:
    target = cur_updated - dt.timedelta(hours=hours)
    if forced_rev:
        return forced_rev, load_blob(forced_rev)
    # 규칙: '약 24시간 전' 시점(target)보다 같거나 늦은 스냅샷 중 가장 이른 것
    # (예: 12-18 11:45 → target 12-17 11:45 → 첫 스냅샷 12-17 12:39, 23.1시간 전)
    after: list[tuple[dt.datetime, str, dict]] = []
    closest: tuple[float, str, dict] | None = None
    for rev in commit_revs():
        try:
            d = load_blob(rev)
            upd = parse_iso(d["meta"]["updated"])
        except Exception:
            continue
        if upd >= cur_updated - dt.timedelta(minutes=30):
            continue  # 현재 파일과 사실상 같은 시점은 제외
        if upd >= target:
            after.append((upd, rev, d))
        diff = abs((upd - target).total_seconds())
        if closest is None or diff < closest[0]:
            closest = (diff, rev, d)
    if after:
        after.sort(key=lambda x: x[0])
        _, rev, d = after[0]
        return rev, d
    if closest is None:
        raise SystemExit("24시간 전 스냅샷을 찾지 못했습니다.")
    return closest[1], closest[2]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--hours", type=float, default=24.0)
    ap.add_argument("--rev", default=None)
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()

    mats = json.loads((TOOL / "data" / "materials.json").read_text(encoding="utf-8"))
    ids = [str(m["id"]) for m in mats["materials"]]

    cur = json.loads((REPO / DATA_FILE).read_text(encoding="utf-8"))
    cur_iso = cur["meta"]["updated"]
    cur_upd = parse_iso(cur_iso)

    rev, prev = find_snapshot(cur_upd, args.hours, args.rev)
    prev_iso = prev["meta"]["updated"]
    prev_upd = parse_iso(prev_iso)
    hours_before = round((cur_upd - prev_upd).total_seconds() / 3600.0, 2)

    prices: dict[str, dict[str, dict[str, int | None]]] = {}
    for realm in ("pvp", "pve"):
        prices[realm] = {}
        for fac in ("alliance", "horde", "blackwater"):
            bag = prev.get("realms", {}).get(realm, {}).get("factions", {}).get(fac, {})
            prices[realm][fac] = {i: (bag[i][0] if i in bag and bag[i] else None) for i in ids}

    out = {
        "note": (
            "wow-ah git 히스토리에서 현재 시세(meta.updated)보다 약 24시간 전에 갱신된 "
            "forever-kr.json 스냅샷의 상자 재료 최저가(구리, 매물 1개당)를 뽑은 파일. "
            "페이지의 24시간 변동률은 이 값과 현재 forever-kr.json 최저가를 비교해 계산한다."
        ),
        "current_updated": cur_iso,
        "current_updated_kst": cur["meta"].get("updated_kst", ""),
        "prev_updated": prev_iso,
        "prev_updated_kst": prev["meta"].get("updated_kst", ""),
        "prev_commit": git("rev-parse", "--short", rev).strip(),
        "hours_before": hours_before,
        "item_ids": ids,
        "prices": prices,
    }
    text = json.dumps(out, ensure_ascii=False, indent=1)
    if args.write:
        (TOOL / "data" / "prev24h.json").write_text(text + "\n", encoding="utf-8")
        print(f"wrote {TOOL / 'data' / 'prev24h.json'}")
    print(
        f"current {out['current_updated_kst']} / prev {out['prev_updated_kst']} "
        f"({hours_before}h before, commit {out['prev_commit']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
