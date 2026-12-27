<!-- app-standard -->
# City Fun Time

Before changing anything here, read **APP_MAP.md**: the code map (every page, server function, table and who calls
what, with line numbers) and how each kind of change is made. Then open only the files it points to.
Workflow, design rules and product knowledge: `.claude/skills/cityfuntime/SKILL.md`.
After a change, refresh the map: `python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/standard/app_map.py cityfuntime`.
The app standard every app follows: C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/standard/README.md.
<!-- /app-standard -->
**Small fixes and play-test notes:** use the `/cft-fix` skill. Read `FIX_INDEX.md` (where everything lives) and use
`python -I tools/where.py <words>` for exact line ranges; skip the guide, the map and ANVIL_NOTES. Notes inbox:
`PLAYTEST.md`. Balance numbers: `D.TUNE` at the end of `theme/assets/cft-content.js`. Play-test panel: `?debug=1`.
**Testing (the user, 2026-12-26):** on a branch only `python tools/quick.py` (about a minute), then push so they can try it in Anvil staging;
many fixes per push. Everything (`python tools/quick.py --release`) only before a merge to master. Never run a server for them.
**Developer docs:** `docs/dev/README.md` (architecture, one page per engine module, testing, deploy, AI review
checklist in `docs/dev/changing-code.md`). Change a module -> update its page in the same commit; `python -I tools/doc_check.py`
(run by check.py) fails if the docs name code that no longer exists.
