# 디아2R 공포의 영역 실시간 트래커 (d2r-tz)

https://loodatools.com/d2r-tz/

디아블로 II: 레저렉션 3.4(래더 시즌 16)의 온라인 **공포의 영역(테러존)**을 실시간으로 보여 주는 무료 웹 트래커입니다.

## 기능
- **지금 공포의 영역** — 현재 구역·지역·막·티어 배지, 다음 로테이션까지 남은 시간(서버 시각 보정), 진행 바
- **다음 공포의 영역** — 다음 구역과 시작까지 남은 시간
- **22 Nights of Terror 안내** — 이벤트 기간에는 19개 인기 구역(7개 묶음)이 하루 종일 열리고 매일 04:00 KST에 창이 갱신됩니다
- **S/A/B/C 티어표 34개 구역** — 막별 정렬, 지옥 면역 계열 아이콘, 현재 구역 강조, 티어 필터
- **브라우저 알림** — S티어 / A티어 이상 / 직접 고른 구역, 다음 차례 S티어 예고, 소리(Web Audio)
- **최근 12구간 이력**, 한국어·영어 전환(`?lang=en`)

## 데이터
- 원본: `https://d2r.org/api/trackers/terror-zones` (D2R.ORG 공개 트래커. robots.txt가 해당 API 경로를 허용, Cache-Control 20초)
- 응답에 `Access-Control-Allow-Origin`이 없어 브라우저에서 직접 못 읽습니다 → `.github/workflows/update-d2r-tz.yml`이 GitHub Actions cron(`*/5 * * * *`)으로 `scripts/fetch_tz.py`를 실행해 `data/tz.json`에 커밋하고, 페이지는 같은 출처의 JSON을 60초마다 다시 읽습니다.
- `data/tz.json`은 현재 구간(zones/from/until)이 바뀔 때만 갱신됩니다(이벤트 기간에는 하루 1회, 평소에는 30분마다). API 실패 시 마지막 정상 데이터를 유지합니다.
- `data/zones.json`은 정적 지역표입니다. d2r.org/data/terror-zones (빌드 3.4.95032)의 34개 구역 지역 목록·지옥 면역과 한국어 이름, 커뮤니티 티어리스트를 종합한 S/A/B/C 티어, 한 줄 평가를 담았습니다.
- 데이터 지연·부정확 가능성이 있으며 인게임 `/terrorized` 명령이 항상 최종 기준입니다. Blizzard 공식 API가 아닙니다.

## 면책
팬 제작 비공식 도구입니다. Diablo® II: Resurrected™는 Blizzard Entertainment의 상표이며, Blizzard와 제휴·후원 관계가 없습니다.
