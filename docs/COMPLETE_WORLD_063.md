# 0.6.3 — Compatible recovery of legacy branches

Base: main 0.6.2, commit 8f87e3d8abb481b1bfd8f226977452294b36a05e.
Reviewed source: PR #9 commit f9315320028cc025a8ef6bd78181b8193975a530 (includes #6).
The old branches are not merged wholesale.

## Retained and adapted
- 301 procurement items, equipment inventory, delivery, maintenance and training/health effects.
- Property buying, leasing, resale and financial/ground effects.
- Flight and hotel booking, cancellation and match-preparation effects; only one flight and hotel per fixture. Existing travel reservations cannot be overwritten without compensation.
- Staff tasks and results sent through the current TheyChat model; current market hiring rules retained (no double compensation).
- 28 phone entries; original phone design and existing sponsorship, transfer, chat, calendar and news applications preserved.
- Licensed image archive restored during Pages builds using sparse checkout of the pinned legacy commit; original credits retained. Portraits match normalized full name and source birth year, never attach a photo to an invented player; fallback if missing.
- Legacy national tournament database parsed as JSON only, with invalid ages filtered; browse historical squad lists and source links in Resource Diagnostics. Classic appointments still use the tested 61-country system.
- 132 additional factual players from sourced historical club seasons added to new classic worlds, excluding all existing identities. Ages, positions and skills vary.
- Card accumulation separated by competition; eight league yellows, five cup/European yellows, single-match red suspension; a suspension is consumed only by a subsequent club fixture.
- The original 32-team Champions League, domestic and national calendars, V4 save compatibility, business, cloud, and offline logic retained. The stale 16-team tournament and redundant V5 migration were deliberately not copied.

## Limits
The catalog has 150 named real clubs: 80 with exact season archive coverage and 70 with sourced historical international-roster club affiliations, explicitly labeled mixed-era. Mixed-era squads are not exact historical club-season squads. National archive browser is a reference, not a separate historical-national career selection system. New archived market pool appears on new careers; existing careers have their current roster preserved. The photo archive is restored by CI, not checked into the new branch as thousands of duplicate binary files. The older full lock-screen/desktop OS code is not copied, because it conflicts with current phone integrations; the seven new apps are native to the existing shell.

## Acceptance
Local: complete-world, historical-world, national-authenticity, gameplay-completion, TheyChat, social-career, legacy parser, Chromium 28 app smoke test. Full season and legacy-save suites are retained in CI. Pages deploy requires all gates.
