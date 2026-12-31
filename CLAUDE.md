# CLAUDE.md

## What this is

GLSS (Girl Life School Skip) is a runtime mod for Girl Life: English Community Version, a QSP text game. It automates the
Pavlovsk school day and the university routine: one-click attendance, background "ghost" attendance, auto-lunch, and
participation settings, all off by default and toggled on the mod's Options page. Repo: `xBandaku/GLSS`.

## Language, runtime, dependencies

- QSP source (`.qsrc`, one "location" per file), compiled to `glss/glss.qsp` and loaded by the game with `inclib` from its
  `mod/` folder (Settings → Mods → install `glss`).
- Compiler: `qsp-cli` from the upstream game checkout in `reference/nightly/tools/` (`.exe` on Windows, `qsp-cli` on Linux,
  `qsp-cli-mac` on macOS).
- Tests: Node 24 (`engines: >=24`) with `@qsp/wasm-engine` 3.0.0 and `@qsp/converters` 2.0.0, pinned exactly.
- Upstream game pinned at commit `e979c25c5568b55879b3cbfe74bc769c913c9605` (Girl Life 0.9.9.6; in `ci.yml` and
  `REQUIREMENTS.md`).

## Layout

```
glss/
  locations/                    mod source (the only game code that is ours)
    mod_glss.qsrc               dispatcher: runs on every location change; gates and injects actions
    mod_glss_sleep.qsrc         runs the dispatcher from the game's sleep hooks
    mod_glss_stat.qsrc          takes back absences from a time jump, right after each stat
    mod_glss_onremove.qsrc      moves the menu return point off the mod before it is removed
    mod_glss_setup.qsrc         $mod_info (name, version '00403' = "0.4 fix 3"); must stay first in glss.qproj
    mod_glss_functions.qsrc     school: ghost_credit, skipped_absences, auto_lunch, auto_day, day_end, day_grades, pay_attention, reconcile_grades
    mod_glss_uni_functions.qsrc university: credit_period/credit_exam, timetable rows ('row'/'field'), auto_uni_day
    mod_glss_uni_electives_functions.qsrc  electives (skill points only, no grades)
    mod_glss_options.qsrc / mod_glss_readme.qsrc  in-game Options and readme pages
  glss.qproj                    build manifest; a .qsrc not listed here is silently left out
  glss.qsp                      compiled mod, committed on purpose (rebuild after any locations/ change)
  Make_mod.bat / Make_mod.sh    build scripts (macOS path untested)
  tests/automation.mjs          regression suite (QSP WASM), runs every case against source and compiled glss.qsp
.github/workflows/              ci.yml (build + test on push/PR), release.yml (v* tag → GitHub release of glss.qsp)
reference/nightly/              third-party upstream game checkout, git-ignored, read-only
REQUIREMENTS.md                 fresh Windows setup (Git, Node 24.22.1, reference fetch)
```

## Commands (from the repo root)

```
git init reference/nightly
git -C reference/nightly fetch --depth 1 https://gitlab.com/kevinsmartstfg/girl-life.git e979c25c5568b55879b3cbfe74bc769c913c9605
git -C reference/nightly checkout --detach FETCH_HEAD
npm ci --prefix glss/tests --ignore-scripts          # once
cd glss && Make_mod.bat                               # or: bash Make_mod.sh
npm test --prefix glss/tests -- reference/nightly     # 72 cases as of v0.4.3
```

On Windows PowerShell use `npm.cmd` (REQUIREMENTS.md). Direct build: `qsp-cli --compile locations glss.qsp glss.qproj
--no-builddate` from `glss/`. The user asked to be asked before tests are run.

Syntax check (from the old CLAUDE.md, not run this session because auto mode blocked it): merge mod and game with
`reference/nightly/tools/txtmerge.py`, concatenate the two `.txt` files, run `tools/Parser/qsp_parser.exe --level error`.
The game alone has about 90 missing-location errors; compare against that baseline. Checking the mod alone gives false
"location does not exist" errors.

## Conventions

- Location files start with `# name` and end with `--- name ---------------------------------`. Comments are `!!`.
  Handlers are `if $ARGS[0] = 'name': ... exit end` blocks, called with `gs`/`gt`/`func`/`$func`.
- Every mod variable is prefixed `glss` (persistent settings and day stamps live in the `glss[...]` array). Temporaries
  are `killvar`ed at the end of each handler.
- Day guards compare to `daystart` (e.g. `glss['grades_day'] = daystart`). Upstream attendance flags are reused on
  purpose: `gschoolVars['last_attendance']` for school, `uni_period['first'|'second'|'third'|'exam']` for university.
- The dispatcher must stay silent (no text, no screen change) and restores `will_cost` around everything it does.
- Upstream bugs are copied on purpose where noted (teaching-studies "ask a question" stat/subject, Asian/African
  Studies 102 rewards). Don't "fix" them in the mod.
- Tabs, LF line endings for `.qsrc`/`.sh`/`.qproj`, CRLF for `.bat` (`.gitattributes`).
- Feature text is repeated in `README.md`, `glss/README.md`, `mod_glss_options.qsrc` and `mod_glss_readme.qsrc`.
  Change all four together.

## Gotchas

- Mod hooks: `mod_glss` runs after the destination location's code, so it sees the finished `$curacts` and can add
  `act`s. Sleep hooks call `mod_glss_sleep`, `stat` calls `mod_glss_stat`. The game also calls
  `_stat_display`, `_func`, `_arousal` and `_outfit` when they exist, and silently skips a missing one (`mod_system.qsrc`).
- `$curacts` text: older players keep the original case, newer ones uppercase it. Compare with `$ucase(...)`.
- School one-click finds hallway actions by their English labels (`mod_glss.qsrc`). Matching on where they lead was
  rejected: the morning and break actions both go to `school_day 'schedule'`, and so does the detention
  punishment "Leave the school" screen. A label rename upstream disables the button.
- `school_day 'short_break'` never sets `$menu_arg`, so `$menu_arg` stays `'morning'` all day.
- An unpaired apostrophe inside a `!!` comment opens a string and swallows the following lines.
- QSP `$x` and `x` are the same variable (`killvar 'x'` clears both).
- Tests use fixture stubs for `time`, `stat`, `money`, `food`, `uni_grounds`, `school_day`, `school_grounds`, so
  they can't catch upstream changes to those screens. The suite does fail when the game no longer has a location,
  variable or array key that the mod uses; QSP itself reads an unknown name as 0 without an error.
- `reference/nightly/` is not ours: don't edit or review it as project code.
- Don't use the latest upstream when reproducing CI. Bump the pin in `ci.yml` and `REQUIREMENTS.md` together.

## Current state (2026-12-26)

- Latest release: v0.4.3 (PRs #9, #10, #12 and #13). It supports Girl Life 0.9.9.6 only. The game renamed the school and
  university locations and many variables; v0.3.1 is the last version for 0.9.9.2.
- `reconcile_grades` recognises a real lesson by `class['school_<subject>_class_day_<week>'] = 1`, which only
  `attend_class` sets (the mod marks its own credit with 2). Homework raises the same weekly counter as lessons.
- Previous release: v0.3.1 (PR #5, squash-merged as 2b19655). It added:
  - test path fix, suspension gate, one-click at morning/lunch breaks, macOS build script, Node version
  - restored the 8:00-8:59 "Rush to class" on the school grounds when ghost attendance already ran
  - ghost university credits each lecture once it starts (9:00, 11:00, 13:15)
  - suspended-day absence wording, new school tests, SHA-pinned actions
  - university timetables rewritten as data rows (checked equal to the old if-chains on all 1,638 cases)
- Not done: an in-game playtest of v0.3.1 (late "Rush to class" at 8:xx; 11:00 lecture still offered at 10:00 with
  ghost university on).
- PR #5's merged description still has attribution lines. Auto mode blocked removing them; the user will edit it.
- Dependabot PR #6 upgrades `@qsp/converters` to 2.0.0 and `@qsp/wasm-engine` to 3.0.0. Tests resolve those packages
  through `exports`, await engine calls, read numbers with a `#` prefix, and call `openGame(data)` without the old
  `isNewGame` flag.
- Decided: ghost credit keeps the game treating Sveta as at school for archetype points (`archetypes.qsrc:491`).

## Git and PRs

Do not add attribution to pull requests or commits. In PR descriptions, leave out the hidden claude-projects-attribution comment, the "Requested by ... · project thread" line, the "Generated with Claude Code" line, and any claude.ai session link. In commit messages, leave out Co-Authored-By: Claude and Claude-Session trailers.

- Work on a branch and open a PR to `main`. Rebuild and commit `glss/glss.qsp` with any `glss/locations/` change.
- Bump `$mod_info[1]` in `mod_glss_setup.qsrc` and add a changelog entry in `glss/README.md` for behaviour changes.
- Releases come from pushing a `v*` tag. CI rebuilds and tests, then publishes the tested `glss.qsp`.
- Commit or open PRs only when the user asks.

## Keeping docs in sync

After any change that alters features, commands, setup steps, folder structure, dependencies, or behavior, update README.md in the same change so it matches the code. Don't rewrite sections the change didn't touch. After any change that alters what the project is or does, check the GitHub About section (description, website, topics). If it's out of date, update it with `gh repo edit` and tell me exactly what you changed. If `gh` isn't installed or authenticated, give me the exact text to paste instead. Update the "Current state" and folder structure parts of CLAUDE.md too when they stop being true.

The mod's feature text also lives in `glss/README.md`, `mod_glss_options.qsrc` and `mod_glss_readme.qsrc`.
