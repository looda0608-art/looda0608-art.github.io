#!/usr/bin/env python3
"""d2r-tz/data/tz.json 빌더 — d2r.org 공개 공포의 영역 트래커 API를 읽어 정규화한다.

출처: https://d2r.org/api/trackers/terror-zones
  - d2r.org robots.txt가 `/api/trackers/terror-zones$`를 명시적으로 허용
  - Cache-Control: public, max-age=20 (20초 캐시) → 5분 간격 실행은 과호출이 아니다
  - 응답 헤더에 Access-Control-Allow-Origin이 없어 브라우저 직접 호출은 CORS로 막힌다
    → GitHub Actions가 대신 받아 같은 저장소의 data/tz.json으로 커밋하고,
      페이지는 same-origin JSON을 읽는다.

원칙:
  - API가 ok:true가 아니거나 네트워크 오류면 파일을 건드리지 않고 종료(마지막 정상 데이터 유지)
  - 현재 구간(zones/from/until)이 이전 파일과 같으면 파일을 다시 쓰지 않는다(커밋 방지)

사용:
    python3 d2r-tz/scripts/fetch_tz.py
"""
from __future__ import annotations

import datetime as dt
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = "https://d2r.org/api/trackers/terror-zones"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "data", "tz.json")
UA = "loodatools-d2r-tz/1.0 (+https://loodatools.com/d2r-tz/)"


def iso_utc(ms):
    if not isinstance(ms, (int, float)):
        return None
    return dt.datetime.fromtimestamp(ms / 1000, tz=dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def slim_zone(z):
    z = z or {}
    return {
        "slug": z.get("slug"),
        "name": z.get("name"),
        "act": z.get("act"),
        "areas": list(z.get("areas") or []),
    }


def slim_slot(s):
    if not isinstance(s, dict):
        return None
    zones = [slim_zone(z) for z in (s.get("zones") or [])]
    return {
        "slot": s.get("slot"),
        "from": s.get("from"),
        "until": s.get("until"),
        "name": s.get("name"),
        "act": s.get("act"),
        "forecast": bool(s.get("forecast")),
        "reports": s.get("reports"),
        "zones": zones,
    }


def signature(d):
    """커밋 여부를 가르는 의미 있는 값(현재·다음 구간과 최근 이력의 첫 항목)."""
    cur = d.get("current") or {}
    nxt = d.get("next") or {}
    rec = (d.get("recent") or [{}])[0]
    return json.dumps(
        {
            "cur": [cur.get("from"), cur.get("until"), [(z.get("slug"), z.get("areas")) for z in cur.get("zones", [])]],
            "next": [nxt.get("from"), nxt.get("until"), [(z.get("slug"), z.get("areas")) for z in nxt.get("zones", [])]],
            "recent_from": rec.get("from"),
            "recent_slots": [r.get("from") for r in (d.get("recent") or [])[:3]],
        },
        ensure_ascii=False,
        sort_keys=True,
    )


def fetch():
    req = urllib.request.Request(API, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    try:
        raw = fetch()
    except Exception as e:  # noqa: BLE001 — 실패 시 기존 파일 유지
        print(f"[d2r-tz] fetch failed: {e}", file=sys.stderr)
        return 0
    if not raw.get("ok"):
        print(f"[d2r-tz] API not ok: {str(raw)[:200]}", file=sys.stderr)
        return 0

    current = slim_slot(raw.get("current"))
    nxt = slim_slot(raw.get("next"))
    if not current or not current.get("zones"):
        print("[d2r-tz] current has no zones; keeping previous file", file=sys.stderr)
        return 0

    recent = [slim_slot(s) for s in (raw.get("recent") or [])[:12]]
    zones_now = current.get("zones") or []
    event = len(zones_now) > 1 or (current.get("name") or "").lower().endswith("zones at once")

    out = {
        "source": "d2r.org",
        "sourceName": "D2R.ORG Terror Zone Tracker",
        "sourceUrl": "https://d2r.org/trackers/terror-zones",
        "apiUrl": API,
        "fetchedAt": dt.datetime.now(tz=dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "serverNow": raw.get("now"),
        "slotMs": raw.get("slotMs") or 1800000,
        "slot": raw.get("slot"),
        "endsAt": raw.get("endsAt"),
        "lastReportAt": raw.get("lastReportAt"),
        "lastReportIso": iso_utc(raw.get("lastReportAt")),
        "event": event,
        "current": current,
        "next": nxt,
        "recent": recent,
    }

    prev = None
    if os.path.exists(OUT):
        try:
            prev = json.load(open(OUT, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            prev = None
    if prev is not None and signature(prev) == signature(out):
        print("[d2r-tz] no change; leaving file as is")
        return 0

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, OUT)
    print(f"[d2r-tz] wrote {OUT}: event={event} zones={[z['slug'] for z in zones_now]} until={iso_utc(current.get('until'))}")

    if os.environ.get("GITHUB_ACTIONS") == "true":
        repo_root = os.path.abspath(os.path.join(HERE, "..", ".."))
        rel = os.path.relpath(os.path.abspath(OUT), repo_root).replace(os.sep, "/")
        if not publish(repo_root, rel, out):
            return 1
    return 0


def _git(args, cwd, check=False):
    r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit(f"git {' '.join(args)} failed: {r.stderr.strip()}")
    return r


def publish(repo_root, rel_path, payload):
    """다른 파이프라인이 먼저 push해 non-fast-forward면 최신 main 위에 다시 얹어 최대 5회 재시도."""
    if _git(["rev-parse", "--is-inside-work-tree"], repo_root).returncode != 0:
        print("[d2r-tz] not a git repo; skipping commit", file=sys.stderr)
        return True
    _git(["config", "user.name", "d2r-tz-bot"], repo_root)
    _git(["config", "user.email", "actions@users.noreply.github.com"], repo_root)
    _git(["add", rel_path], repo_root, check=True)
    if _git(["diff", "--cached", "--quiet", "--", rel_path], repo_root).returncode == 0:
        print("[d2r-tz] nothing staged to commit")
        return True

    blob = (json.dumps(payload, ensure_ascii=False, indent=1) + "\n").encode("utf-8")

    def commit():
        stamp = dt.datetime.now(tz=dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        # 다른 작업이 스테이징해 둔 파일이 있어도 이 파일만 커밋한다.
        _git(["commit", "-m", f"chore(d2r-tz): 공포의 영역 자동 갱신 {stamp}", "--", rel_path], repo_root, check=True)

    commit()
    for attempt in range(1, 6):
        if _git(["push", "origin", "HEAD:main"], repo_root).returncode == 0:
            print(f"[d2r-tz] pushed (attempt {attempt})")
            return True
        print(f"[d2r-tz] push rejected; retrying on latest main ({attempt}/5)", file=sys.stderr)
        time.sleep(2 * attempt)
        if _git(["fetch", "--depth=1", "origin", "main"], repo_root).returncode != 0:
            continue
        _git(["reset", "--hard", "FETCH_HEAD"], repo_root, check=True)
        full = os.path.join(repo_root, rel_path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "wb") as f:
            f.write(blob)
        _git(["add", rel_path], repo_root, check=True)
        if _git(["diff", "--cached", "--quiet", "--", rel_path], repo_root).returncode != 0:
            commit()
    print("[d2r-tz] push failed after 5 attempts", file=sys.stderr)
    return False


if __name__ == "__main__":
    sys.exit(main())
