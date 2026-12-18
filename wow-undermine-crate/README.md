# wow-undermine-crate — 와우 포에버 언더마인 상자 장부

`https://loodatools.com/wow-undermine-crate/`

와우 포에버 1.60.1 **손상된 언더마인 보급품 상자**(빛바랜 언더마인화 5개)의 손익을 계산하는 단일 페이지 웹툴.
잘못 놓인 보급품 상자(Waylaid Supply Crate, `wow-forever-tools`·`wow-ah` 보급품 탭)와는 다른 상자입니다.

## 페이지 구성
- **기대값 계산기**: 6개 경매장(PvP/PvE × 얼라이언스/호드/검은바다) 실시간 최저가 × 40상자 실측 표본
  (와우헤드 21 + 인벤 39364 19) → 상자 1개(5주화)·주화 1개·100·165주화 기대 골드, 재료별 24시간 변동률,
  표본 수량·단가 직접 수정.
- **내 상자 장부**: 깐 상자 수 + 재료 수량 → 총 가치·상자당·주화당·기대값 대비 ±%·수수료 5%/15% 차감 실수령.
  localStorage 누적 장부(평균·최고·최저, 삭제·초기화)와 공유용 복붙 문구.
- **상점 교환 비교**: 픽스 시직스(무법항) 장신구 125·직업 허리 100·반지/망토 75·성물 50·상자 5주화를 상자 기대값과 비교.
- 상단 `nav[aria-label="와우 포에버 툴 모음"]` 시리즈 퀵바(5종, 모바일 1줄 가로 스크롤) · 가이드 · FAQ(JSON-LD) · 1줄 제보.

## 데이터 파일
- `data/materials.json` — 재료 21종과 표본 수량. 표본 출처:
  - Wowhead Forever, “Undermine Supply Crates Now Drop More Valuable Rewards” (Squishei, 12-11 핫픽스 후 21상자, Horde PvE).
    원문 표의 Arthas' Tears x15·x6 두 줄은 합 21개로 계산.
  - 인벤 와우 포에버 게시판 39364 “언더주화 상자 19개 깟는데…” (2026-12-17, 19상자 스크린샷 15종).
  - 죽음 연꽃(248822)은 12-11 추가됐지만 두 표본 모두 0회 → 기본 0, 직접 수정 가능.
- `data/prev24h.json` — 24시간 전 스냅샷(현재 시세 `meta.updated`보다 약 24시간 전, 2026-12-17 12:39 KST · 커밋 `f0fb3e9`).
  재생성: `python3 wow-undermine-crate/scripts/build_prev24h.py --write` (git 히스토리에서 자동 선택).
- 라이브 시세는 `../wow-ah/data/forever-kr.json`(매시 5분 GitHub Actions 갱신)을 그대로 fetch 한다. 이 툴을 위해 별도 복사본을 두지 않는다.

## 로컬 확인
```bash
cd hub-repo && python3 -m http.server 8811
# http://127.0.0.1:8811/wow-undermine-crate/
```

## 2026-12-18 첫 배포
- 19상자·21상자·통합 40상자 표본 Python 독립 재계산 0 불일치, Playwright 데스크탑 1440×900 / 모바일 390×844 통과.
- 허브(게임 17종 / 전체 46종) · sitemap.xml · llms.txt · work/tool-catalog.md 반영, `wow-forever-tools`에서 상호링크.
