# 0.10.1 — The World Repairs

Base: main c238b993eadddcb3475f8f85ac33a596d4451fdd. Save format stays v4; changes are additive, existing season fixtures are not regenerated during restore.

## Changes
- Background simulation uses six phases with deterministic scoring, active lineups, realistic substitution quota, injuries/dismissals and actual player minutes. No routine goalkeeper scorer bias. Tactical tendency is now recorded. This remains a statistical model; deliberately not a full interactive engine for every AI league fixture.
- Undersized European associations share explicit mixed regional leagues, preserving club identity, country and ownership. New calendars spread fixtures across the season; small non-domestic competitions repeat balanced home/away cycles where applicable. Existing schedules keep their original mapping until rollover.
- Discipline cases use a continuous due date and migrate old cross-season cases when checked; staff assignments also use a continuous deadline.
- Formal transfer offers use 1–10 in-game days; weekly advancement still processes due offers. Immediate player-contract decisions retained to avoid reviving indefinite pending contracts.
- U19 five-a-side development league (player's academy + AI clubs), real roster stats and annual archive; overseas academies have location, research prerequisite, acquisition cost and capped annual intake. Eight researched upgrades have prerequisites and real effects. The campus is an interactive management schematic, not a physical 3D construction simulator.
- Simplified fictional financial fair-play rule: non-operating finance excluded, two consecutive excessive operating losses cause eight weeks of next-season registration restriction. Difficulty sliders are connected to rules; weekly ledger and cash scaling agree.
- Match trace samples actual player/ball positions and score across user club matches, with up to 12 recent full traces. Older matches retain text-only replay. Forum topics and NPC comments derive from saved results. No online community.
- Worker uses the same production logic; one atomic world update on successful day/week, main-thread fallback when unavailable. Build artifacts regenerated rather than tracking obsolete dist files.
- Add mandatory repair-0101 and real browser smoke to Pages CI; optional 5/10-season workflow for long acceptance.

## Local targeted acceptance
Passed syntax/load checks and the repair regression on the source graph, 300 games on seed audit-1213: 920 total goals, zero routine goalkeeper goals, all 18 dismissals and 47 injuries below 90 minutes, 1,849 substitute appearances; score/goal and minutes/quota checks. Old tests executed on the source graph: real-career-generations, dynasty, europe-heritage, living-world passed. Research, academy, youth fixture, save restoration, replay and financial restriction validated. The full Node CI and actual Chromium worker/browser checks are required before merging. No claim of 5–10 complete season validation.

## Open limitations
- The Supabase football-nexus project was INACTIVE when checked. Owner authorized restoration within the Free plan; restoration requested and confirmed free organization quota, no plan upgrade/new project. Public login remains disabled until health, real email/SMTP and two-account isolation/offline tests. Do not flip authentication until proven.
- Exact historical squads beyond available sourced archives; additional model-specific footwear photographs need licensed source/de-duplication review. Obey now keeps all original 421 listings and adds 200 new distinct fictional types; 621 listings in total, 300 distinct base types in the home catalogue. No invented real people/photos.
- Youth currently one U19 five-a-side competition for the player's academy, not full U13/U15/U17 eleven-a-side world simulation; campus schematic and sampled pitch replay are intentionally labelled, not photorealistic/continuous full animation.
- PR #6/#9 are superseded in major parts, but remain open for a final provenance and coverage reconciliation rather than blind merge. 
