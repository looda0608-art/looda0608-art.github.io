#!/usr/bin/env python3
"""정적 공포의 영역 지역표(data/zones.json) 생성기.
d2r.org/data/terror-zones/<slug> 페이지(빌드 3.4.95032)의 지역 목록·면역 요약을 파싱하고
한국어 이름·티어(S/A/B/C)·한 줄 팁을 붙인다."""
import re, html, os, json

ZONES_DIR = os.environ.get("ZONES_DIR", "tmp/d2rtz/zones")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "zones.json")

AREA_KO = {
 "Abaddon":"아바돈","Ancient Tunnels":"고대 토굴","Arachnid Lair":"독거미 둥지","Arcane Sanctuary":"비전의 성역",
 "Arreat Plateau":"아리앗 고원","Barracks":"병영","Black Marsh":"검은 습지","Blood Moor":"핏빛 황무지",
 "Bloody Foothills":"핏빛 언덕","Burial Grounds":"매장지","Canyon of the Magi":"신비술사의 협곡",
 "Catacombs Level 1":"지하 묘지 1층","Catacombs Level 2":"지하 묘지 2층","Catacombs Level 3":"지하 묘지 3층",
 "Catacombs Level 4":"지하 묘지 4층","Cathedral":"대성당","Cave Level 1":"동굴 1층","Cave Level 2":"동굴 2층",
 "City of the Damned":"저주받은 자들의 도시","Claw Viper Temple Level 1":"발톱 독사 사원 1층",
 "Claw Viper Temple Level 2":"발톱 독사 사원 2층","Cold Plains":"차가운 평야","Crypt":"묘실",
 "Crystalline Passage":"수정 동굴","Dark Wood":"어둠숲","Den of Evil":"악의 소굴","Disused Fane":"버려진 교회당",
 "Disused Reliquary":"버려진 성물실","Drifter Cavern":"부랑자의 동굴","Dry Hills":"메마른 언덕",
 "Durance of Hate Level 1":"증오의 억류지 1층","Durance of Hate Level 2":"증오의 억류지 2층",
 "Durance of Hate Level 3":"증오의 억류지 3층","Far Oasis":"머나먼 오아시스","Flayer Dungeon Level 1":"약탈자 소굴 1층",
 "Flayer Dungeon Level 2":"약탈자 소굴 2층","Flayer Dungeon Level 3":"약탈자 소굴 3층","Flayer Jungle":"약탈자 밀림",
 "Forgotten Reliquary":"잊힌 성물실","Forgotten Temple":"잊힌 사원","Forgotten Tower":"잊힌 탑",
 "Frigid Highlands":"혹한의 고산지","Frozen River":"얼어붙은 강","Frozen Tundra":"얼어붙은 동토",
 "Glacial Trail":"빙하의 길","Great Marsh":"거대 습지","Halls of Anguish":"고뇌의 전당","Halls of Pain":"고통의 전당",
 "Halls of Vaught":"보트의 전당","Halls of the Dead Level 1":"망자의 전당 1층","Halls of the Dead Level 2":"망자의 전당 2층",
 "Halls of the Dead Level 3":"망자의 전당 3층","Harem Level 1":"하렘 1층","Harem Level 2":"하렘 2층",
 "Hole Level 1":"구렁 1층","Hole Level 2":"구렁 2층","Icy Cellar":"얼음 지하실","Infernal Pit":"지옥불 구덩이",
 "Inner Cloister":"내부 회랑","Jail Level 1":"감옥 1층","Jail Level 2":"감옥 2층","Jail Level 3":"감옥 3층",
 "Kurast Bazaar":"쿠라스트 시장","Kurast Causeway":"쿠라스트 둑길","Lost City":"잊힌 도시","Lower Kurast":"하부 쿠라스트",
 "Maggot Lair Level 1":"구더기 굴 1층","Maggot Lair Level 2":"구더기 굴 2층","Maggot Lair Level 3":"구더기 굴 3층",
 "Mausoleum":"영묘","Monastery Gate":"수도원 정문","Nihlathak's Temple":"니흘라탁의 사원","Outer Cloister":"외부 회랑",
 "Outer Steppes":"평원 외곽","Palace Cellar Level 1":"궁전 지하 1층","Palace Cellar Level 2":"궁전 지하 2층",
 "Palace Cellar Level 3":"궁전 지하 3층","Pit Level 1":"구덩이 1층","Pit Level 2":"구덩이 2층",
 "Pit of Acheron":"아케론의 구덩이","Plains of Despair":"절망의 평원","River of Flame":"불길의 강",
 "Rocky Waste":"바위투성이 황무지","Ruined Fane":"허물어진 교회당","Ruined Temple":"허물어진 사원",
 "Sewers Level 1":"하수도 1층","Sewers Level 2":"하수도 2층","Sewers Level 3":"하수도 3층",
 "Spider Cavern":"거미 동굴","Spider Forest":"거미 숲","Stony Field":"바위 벌판","Stony Tomb Level 1":"바위 무덤 1층",
 "Stony Tomb Level 2":"바위 무덤 2층","Swampy Pit Level 1":"습한 구덩이 1층","Swampy Pit Level 2":"습한 구덩이 2층",
 "Swampy Pit Level 3":"습한 구덩이 3층","Tal Rasha's Chamber":"탈 라샤의 방","Tal Rasha's Tomb":"탈 라샤의 무덤",
 "Tamoe Highland":"타모 고원","The Ancients' Way":"고대인의 길","The Chaos Sanctuary":"혼돈의 성역",
 "The Secret Cow Level":"비밀의 젖소방","The Worldstone Chamber":"세계석 보관실","Throne of Destruction":"파괴의 왕좌",
 "Tower Cellar Level 1":"탑 지하 1층","Tower Cellar Level 2":"탑 지하 2층","Tower Cellar Level 3":"탑 지하 3층",
 "Tower Cellar Level 4":"탑 지하 4층","Tower Cellar Level 5":"탑 지하 5층","Travincal":"트라빈칼","Tristram":"트리스트럼",
 "Underground Passage Level 1":"지하 통로 1층","Underground Passage Level 2":"지하 통로 2층",
 "Upper Kurast":"상부 쿠라스트","Valley of Snakes":"뱀의 골짜기","Worldstone Keep Level 1":"세계석 성채 1층",
 "Worldstone Keep Level 2":"세계석 성채 2층","Worldstone Keep Level 3":"세계석 성채 3층",
}

# slug: (한국어 묶음 이름, 영문 묶음 이름, 티어, 한 줄 팁(ko), 팁(en))
META = {
 "blood-moor": ("핏빛 황무지 · 악의 소굴", "Blood Moor & Den of Evil", "C",
   "초반 지역. 밀도·동선 모두 최하라 파밍 시간은 아깝다.", "Starting zone. Lowest density and layout — skip."),
 "cold-plains": ("차가운 평야 · 동굴", "Cold Plains & Cave", "A",
   "동굴 2층까지 짧고 정예가 꾸준해 초·중반 파밍에 무난하다.", "Short run through Cave 1–2 with steady elites."),
 "burial-grounds": ("매장지 · 묘실 · 영묘", "Burial Grounds, Crypt & Mausoleum", "C",
   "무덤 세 곳이 흩어져 있어 이동 시간이 길다.", "Three spread-out tombs mean lots of running."),
 "stony-field": ("바위 벌판 · 트리스트럼", "Stony Field & Tristram", "C",
   "트리스트럼은 좁고 바위 벌판은 넓어 밀도가 고르지 않다.", "Tristram is small; the open Stony Field drags density down."),
 "dark-wood": ("어둠숲 · 지하 통로", "Dark Wood & Underground Passage", "B",
   "지하 통로 1~2층 동선이 짧아 무난하게 한 바퀴 돌 수 있다.", "Compact Underground Passage loop — a solid middle pick."),
 "black-marsh": ("검은 습지 · 잊힌 탑", "Black Marsh & Forgotten Tower", "S",
   "잊힌 탑 5층·구렁까지 한 묶음. 카운테스 룬 파밍과 경험치를 같이 노린다.", "Tower Cellars 1–5 and the Hole in one go — Countess rune runs plus XP."),
 "tamoe-highland": ("타모 고원 · 구덩이", "Tamoe Highland & The Pit", "S",
   "구덩이 1~2층 정예 밀도가 핵심. 외부 회랑에서 진입이 빠르다.", "The Pit Levels 1–2 carry elite density; quick from Outer Cloister."),
 "barracks": ("병영 · 감옥", "Barracks & Jail", "A",
   "감옥 3층과 병영. 좁은 동선이지만 정예 비중이 높다.", "Jail 1–3 and Barracks — narrow but elite-heavy."),
 "cathedral": ("대성당 · 지하 묘지", "Cathedral & Catacombs", "S",
   "대성당·지하 묘지 4층·내부 회랑. 안다리엘과 정예 밀도가 최상급이다.", "Cathedral, Catacombs 1–4 and Inner Cloister — top-tier density and Andariel."),
 "the-secret-cow-level": ("비밀의 젖소방 (카우방)", "The Secret Cow Level", "S",
   "젖소 떼 밀도 최상급. 넓은 광역기와 화염·번개·독 빌드가 빠르다.", "Best pure density in the game for AoE fire, lightning or poison builds."),
 "sewers-level-1": ("하수도", "Lut Gholein Sewers", "A",
   "2막 하수도 3층. 라다먼트와 정예 위주로 동선이 짧다.", "Act 2 Sewers 1–3 — short route, Radament and elites."),
 "rocky-waste": ("바위투성이 황무지 · 바위 무덤", "Rocky Waste & Stony Tomb", "S",
   "바위 무덤 2층과 황무지가 한 묶음. 동선 대비 밀도가 좋다.", "Stony Tomb 1–2 plus the wasteland — strong density for the route."),
 "dry-hills": ("메마른 언덕 · 망자의 전당", "Dry Hills & Halls of the Dead", "A",
   "망자의 전당 3층까지 정예가 꾸준해 안정적이다.", "Halls of the Dead 1–3 with steady elites."),
 "far-oasis": ("머나먼 오아시스 · 구더기 굴", "Far Oasis & Maggot Lair", "C",
   "구더기 굴이 길고 꼬여 있어 효율이 떨어진다.", "Maggot Lair is long and winding — low efficiency."),
 "lost-city": ("잊힌 도시 · 고대 토굴", "Lost City & Ancient Tunnels", "A",
   "잊힌 도시·고대 토굴·뱀의 골짜기. 고대 토굴은 면역이 적어 빌드를 덜 가린다.", "Lost City, Ancient Tunnels and Valley of Snakes — few immunities in the Tunnels."),
 "arcane-sanctuary": ("하렘 · 비전의 성역", "Harem & Arcane Sanctuary", "B",
   "하렘·궁전 지하까지 포함돼 경로가 길고 정예가 흩어져 있다.", "Harem, Palace Cellar and Arcane Sanctuary — long route with scattered elites."),
 "tal-rashas-tomb": ("신비술사의 협곡 · 탈 라샤의 무덤", "Canyon of the Magi & Tal Rasha's Tomb", "S",
   "경험치·아이템 모두 최상위. 일곱 무덤을 차례로 도는 대표 사냥터다.", "Top-tier XP and drops — sweep all seven tombs."),
 "spider-forest": ("거미 숲 · 거미 동굴", "Spider Forest & Spider Cavern", "A",
   "거미 숲·동굴·독거미 둥지. 번개 면역이 적어 번개 빌드가 편하다.", "Spider Forest, Cavern and Arachnid Lair — few lightning immunes."),
 "great-marsh": ("거대 습지", "Great Marsh", "B",
   "단일 지역이지만 넓고 밀도가 낮은 편이다.", "Single, widespread zone with modest density."),
 "flayer-jungle": ("약탈자 밀림 · 약탈자 소굴", "Flayer Jungle & Flayer Dungeon", "S",
   "밀림·소굴·습한 구덩이까지 밀도가 최상급인 경험치 구간이다.", "Jungle, Dungeon and Swampy Pit — top-tier XP density."),
 "kurast-bazaar": ("쿠라스트 시장 · 하부/상부 쿠라스트", "Kurast Bazaar & Kurast", "S",
   "쿠라스트 시장·하부/상부·사원 12개 지역이 한 묶음으로 강력하다.", "Twelve Kurast areas in one window — one of the strongest clusters."),
 "travincal": ("트라빈칼", "Travincal", "S",
   "의회원 3명을 짧은 동선으로 반복. 룬·장비 아이템 파밍의 정석.", "Short Council loop — the classic rune and gear target."),
 "durance-of-hate-level-1": ("증오의 억류지", "Durance of Hate", "A",
   "증오의 억류지 1~3층. 메피스토 동선이 짧아 아이템 파밍에 좋다.", "Durance 1–3 — short Mephisto route for item farming."),
 "outer-steppes": ("평원 외곽 · 절망의 평원", "Outer Steppes & Plains of Despair", "A",
   "평원 외곽·절망의 평원. 이주얼과 정예 밀도가 좋다.", "Outer Steppes and Plains of Despair — Izual plus solid elites."),
 "city-of-the-damned": ("저주받은 자들의 도시 · 불길의 강", "City of the Damned & River of Flame", "A",
   "저주받은 자들의 도시·불길의 강. 헵하스토와 정예가 쏠쏠하다.", "City of the Damned and River of Flame — Hephasto and elites."),
 "the-chaos-sanctuary": ("혼돈의 성역", "The Chaos Sanctuary", "S",
   "봉인 보스 3명+디아블로. 경험치·아이템 모두 최상위 사냥터다.", "Three seal bosses plus Diablo — best-in-class XP and loot."),
 "bloody-foothills": ("핏빛 언덕 · 혹한의 고산지", "Bloody Foothills & Frigid Highlands", "B",
   "핏빛 언덕·혹한의 고산지·아바돈. 줄타기 보스 3명과 정예가 나온다.", "Bloody Foothills, Frigid Highlands and Abaddon — three hill bosses."),
 "arreat-plateau": ("아리앗 고원 · 아케론의 구덩이", "Arreat Plateau & Pit of Acheron", "C",
   "아리앗 고원·아케론의 구덩이. 밀도가 고르지 않다.", "Arreat Plateau and Pit of Acheron — uneven density."),
 "crystalline-passage": ("수정 동굴 · 얼어붙은 강", "Crystalline Passage & Frozen River", "A",
   "수정 동굴·얼어붙은 강. 프로즌스타인과 정예가 꾸준하다.", "Crystalline Passage and Frozen River — Frozenstein and steady elites."),
 "nihlathaks-temple": ("니흘라탁의 사원", "Nihlathak's Temple & Halls", "A",
   "니흘라탁 사원·전당 4곳. 피들스킨과 니흘라탁을 빠르게 본다.", "Temple plus three Halls — quick Pindleskin and Nihlathak."),
 "glacial-trail": ("빙하의 길 · 부랑자의 동굴", "Glacial Trail & Drifter Cavern", "A",
   "빙하의 길·부랑자의 동굴. 본소우 브레이커와 정예가 나온다.", "Glacial Trail and Drifter Cavern — Bonesaw Breaker and elites."),
 "the-ancients-way": ("고대인의 길 · 얼음 지하실", "The Ancients' Way & Icy Cellar", "B",
   "고대인의 길·얼음 지하실. 스냅칩 섀터와 정예가 전부다.", "The Ancients' Way and Icy Cellar — Snapchip Shatter and elites."),
 "frozen-tundra": ("얼어붙은 동토 · 지옥불 구덩이", "Frozen Tundra & Infernal Pit", "C",
   "얼어붙은 동토·지옥불 구덩이. 신규 구간이지만 밀도는 평범하다.", "Frozen Tundra and Infernal Pit — newer areas with average density."),
 "worldstone-keep-level-1": ("세계석 성채 · 파괴의 왕좌", "Worldstone Keep & Throne of Destruction", "S",
   "세계석 성채 3층·파괴의 왕좌·보관실. 바알런 최상급 사냥터다.", "Worldstone Keep 1–3, Throne and Chamber — the Baal run standard."),
}

def parse_page(slug):
    h = open(os.path.join(ZONES_DIR, slug + ".html"), encoding="utf-8", errors="replace").read()
    desc = html.unescape(re.search(r'<meta name="description" content="(.*?)"', h).group(1))
    m = re.match(r"(.+?) \((Act [IV]+)\) as a Terror Zone", desc)
    areas_txt, act_roman = m.group(1), m.group(2)
    areas = [a.strip() for a in re.split(r", and |, | and ", areas_txt) if a.strip()]
    act = {"I":1,"II":2,"III":3,"IV":4,"V":5}[act_roman.replace("Act ","")]
    hl = re.search(r"Hell area level (\d+)[–\-](\d+)", desc)
    hell = [int(hl.group(1)), int(hl.group(2))] if hl else None
    if not hell:
        hm = re.search(r"Hell area level (\d+)", desc)
        if hm: hell = [int(hm.group(1)), int(hm.group(1))]
    txt = re.sub(r"<script.*?</script>", "", h, flags=re.S)
    txt = re.sub(r"<style.*?</style>", "", txt, flags=re.S)
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", txt)))
    i = t.find("Difficulty ")
    seg = t[i:i+400]
    seg = seg.split(" Normal ")[0]
    imms = []
    for w in re.findall(r"(Fire|Cold|Lightning|Poison|Physical|Magic) immune", seg):
        k = w.lower()
        if k not in imms: imms.append(k)
    return areas, act, hell, imms

def main():
    slugs = sorted(META.keys())
    zones = []
    for slug in slugs:
        areas, act, hell, imms = parse_page(slug)
        ko, en, tier, tip_ko, tip_en = META[slug]
        zones.append({
            "slug": slug, "ko": ko, "en": en, "act": act, "tier": tier,
            "hell": hell, "immunities": imms,
            "areasEn": areas,
            "areasKo": [AREA_KO.get(a, a) for a in areas],
            "tipKo": tip_ko, "tipEn": tip_en,
        })
    out = {
        "meta": {
            "source": "https://d2r.org/data/terror-zones (Diablo II: Resurrected build 3.4.95032)",
            "tierBasis": "인벤·트레디아 공포의 영역 등급(아이템·경험치), Maxroll, diablo2.io, d2db 커뮤니티 티어리스트를 종합해 S/A/B/C 4단계로 압축",
            "patch": "3.4.95032", "season": 16, "updated": "2026-12-18",
            "immunityNote": "Hell 난이도에서 각 지역 몬스터 풀에 등장하는 면역 계열(개체 수 아님)",
        },
        "zones": zones,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1); f.write("\n")
    from collections import Counter
    print("wrote", OUT, len(zones), Counter(z["tier"] for z in zones))
    for z in zones:
        missing = [a for a in z["areasEn"] if z["areasKo"][z["areasEn"].index(a)] == a]
        if missing: print("NO KO:", z["slug"], missing)
main()
