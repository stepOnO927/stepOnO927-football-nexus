# National authenticity — real rosters and differentiated strength

61 existing national teams, 340 source-linked squad snapshots, 7,967 roster records. Imported from the repository's #9 historical tournament archive; additional 2024 data covers SMR, AND, LIE, FIJ and SOL. Each new career picks a source roster nearest its opening year, following the existing cross-era rules (not a reconstruction of exact current-year membership). Ages and roles use the recorded source era; broad competition positions are mapped to game positions. Ratings are fictional.

Additional roster sources:
- San Marino federation: https://www.fsgc.sm/en/single-news/nazionale-ufficiali-le-convocazioni-per-il-liechtenstein/1352
- Liechtenstein federation: https://www.lfv.li/fileadmin/user_upload/Dateien/Nationalmannschaften/A-Nationalmannschaft/Aufgebote-Nationalmannschaft/2024/Aufgebot-WOF-November2024.pdf
- Andorra 2023/24 qualifying: https://datencenter.dfb.de/en/competitions/uefa-european-championship-qualifying/seasons/18722/teams/andorra?datacenter_name=data-center
- Fiji and Solomon Islands: https://en.wikipedia.org/wiki/2024_OFC_Men%27s_Nations_Cup_squads

Archived players share the club world. Existing real identities are reused. The user's club is never automatically assigned players. Unmatched source clubs use the game's free-agent market. Youth and adult original players remain for genuine shortages/retirement; no mass youth generation when first appointed. Annual depth repair is idempotent. Historical snapshots are not presented as verified contemporary club affiliations.

## Local checks
- 1995: 1,321/1,403 real squad slots (94.2%); smallest real roster 17/23.
- 2005: 1,321/1,403 (94.2%); minimum 18/23.
- 2024: 1,365/1,403 (97.3%); minimum 19/23.
- 2024 Brazil XI 91.1, China 66.3, San Marino 38.1. Brazil won 100/100 in a deterministic statistical simulation against San Marino (not guaranteed in interactive matches).
- All 61 teams had 23 distinct eligible players and functional XI in all three tested starts. Duplicate identity protection, annual retirement depth, shared world and save round-trip passed.
- Full match engine: Brazil vs San Marino 18 wins/20, 2 draws, goals 109:0. Club roster unchanged.
- Chromium local smoke: Spain 26/26 real, strength visible, source link opens the archived source URL, zero runtime errors.
- Build succeeded. Long multi-season and all-suite CI are still required before release.

- Additional checks: legacy standalone era preference and no player ID across multiple national AI squads passed. Legacy universe U09–U12 (independent save, eligibility, full World Cup, youth development) passed. Control 15/15 and phone/gear/chat/offline/cloud-save-mock suites passed. Nine real old save migration fixtures preserved original critical data; six U14 fixture matches also completed.

- Long-season run exposed an injury/suspension roster crash at the second international window. Fixed match-day emergency depth, excluding unavailable and youth players; existing healthy players are prioritized, new original players only fill a genuine minimum XI shortage. Extreme all-eligible-players-injured regression passed without changing the saved squad or the user's club ownership. Full season rerun still pending.

- Same original season seed rerun through week 14: all 14 advances completed; four national matches recorded across the two international windows. Full season beyond week 14 remains pending.
