# 포에버 경매장 시세 조회기 (wow-ah)

https://loodatools.com/wow-ah/

포에버(1.60.1) 한국 서버 경매장 시세를 Blizzard 공식 게임 데이터 API에서 받아 **PvP 서버 / 일반(PvE) 서버**로 나누어 진영별로 비교하는 무료 웹 도구입니다.

## 기능
0. **PvP / 일반(PvE) 서버 선택** — 상단 토글로 서버를 고르면 해당 서버 경매장만 집계합니다(`localStorage`에 마지막 선택 기억, 기본값 PvP). Blizzard API는 경매장 이름을 진영 이름만으로 내려줘서 같은 이름의 경매장이 서버별로 존재합니다(아래 데이터 참고).
1. **시세 검색** — 얼라이언스·호드·검은바다(중립) 최저가·중간가·등록 수량·거래대금을 카드 한 장에. 한국어 아이템 이름 실시간 검색.
2. **즐겨찾기** — 로그인 없이 `localStorage`에 저장하고, 목록을 URL 해시에 담아 공유.
3. **진영 차익 랭킹** — 싼 진영 매입 → 비싼 진영 가격으로 중립 경매장 판매 가정, 수수료 15%를 뺀 단위 순이익·수익률·잠재이익 정렬.
4. **제작 마진** — 재료 최저가를 경매장 시세에서 자동으로 채우고 완성품 수수료 5% 반영.
5. **장인의 계약서 순비용** — 계약서 + 요구 제품 최저가에서 12/8 핫픽스로 늘어난 퀘완 보상 골드(수습 1골드·숙련 2.5골드·전문 6골드)를 빼고, 평판(수습 175·숙련 225·전문 300) 1점당 골드 계산. 순비용이 마이너스인 '돈 버는 계약서'는 배지로 표시하고 맨 위로 정렬.
6. **보급품 상자 30종** — 잘못 놓인 보급품(재료 상자) 30종·묶음 96개의 빈 상자 최저가 + 최저 묶음 재료값 − 골드 보상 = **상인의 호의 1개당 골드**. 등급(초급·수습·숙련·전문)·고급(녹색) 배수·보상값 직접 수정 지원.

## 데이터
- `data/forever-kr.json` — `realms.{pvp|pve}.factions.{alliance|horde|blackwater}` 아이템 집계 `[최저단가, 중간단가, 총수량, 등록수, 거래대금]` (코퍼 단위). `factions`(최상위)는 이전 버전 호환용 PvP 집계입니다.
  - 서버 구분(경매장 ID): **PvP** = 110 얼라 · 113 호드 · 116 검은바다 / **일반(PvE)** = 111 얼라 · 114 호드 · 117 검은바다 (ruleset 1 = PvP, ruleset 2 = 일반)
- `data/items-ko.json` — 아이템 한국어 이름·등급·분류
- `data/writs.json` — 장인의 계약서 150종(요구 품목·등급·평판·직업)
- `data/crates.json` — 잘못 놓인 보급품 상자 30종(등급·품질·요구 레벨·묶음 재료 96종). Blizzard 게임 데이터 API `static-forever-kr`의 아이템 사용 효과 설명에서 추출

## 갱신
`.github/workflows/update-wow-ah.yml`이 1시간마다 `scripts/fetch_wow_ah.py`를 실행해 데이터를 커밋합니다.
필요한 저장소 시크릿: `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET` (값은 코드·로그에 남기지 않습니다).

수집에 2~3분이 걸리는 동안 POE2 시세 갱신 등 다른 파이프라인이 먼저 `main`에 push하면 워크플로 마지막 단계의 `git push`가 `! [rejected] (fetch first)`로 거부됩니다(2026-12-17 하루 4회 실패). 데이터는 매 실행 새로 만드는 값이므로 `GITHUB_ACTIONS=true`일 때 스크립트가 직접 커밋·푸시하고, 거부되면 최신 `main`으로 reset한 뒤 결과를 다시 얹어 최대 5회 재시도합니다(다른 파이프라인 커밋은 보존). 이미 올라갔으면 워크플로의 커밋 단계는 `no changes`로 끝납니다.

## 면책
팬 제작 비공식 도구입니다. 경매장·아이템 데이터는 Blizzard Entertainment 게임 데이터 API를 사용하며, Blizzard와 제휴·후원 관계가 없습니다.

## LoodaPack 애드온 베타 (2026-12-20)

- 페이지 아래 `#loodapack` 섹션에서 와우 포에버용 경량 모듈식 애드온 `LoodaPack v0.1.0-beta`를 내려받을 수 있습니다: `/wow-ah/downloads/LoodaPack-v0.1.0-beta.zip` (저장소: `work/wow-addon-loodapack/`).
- 구성: `BagMailTracker`(우편 미수령 첨부 포함 재료 카운터·툴팁 합산) · `LiteCraftCost`(경매장 시세 로컬 캐시 + 전문기술 원가/마진) · `FrameMoverScale`(창 그립 이동·Ctrl+휠 크기·전투 중 차단) · `LoodaExport`(가방·은행·우편·시세 JSON, `schema: loodapack.v1`).
- 페이지 내 연동: `window.LOODA_IMPORT_PACK(payload)` 가 붙여넣은 JSON의 시세(`prices`)와 보유량(`characters.*.bags/bank/mail`)을 제작 마진 계산기(`priceOf` 오버라이드, `S.packPrices`/`S.packHold`)에 반영합니다. 데이터는 브라우저 안에서만 처리되며 서버로 보내지 않습니다.
- 버전 이력·패치노트: GitHub Releases `loodapack-v0.1.0-beta` · 변경 이력 `changelog.html` 2026-12-20 항목.
