# AGENTS.md

GLSS is a QSP mod for Girl Life: English Community Version, not a standalone app. Source lives in
`glss/locations/` (one QSP location per `.qsrc`); the compiled `glss/glss.qsp` is committed and loaded by the game.
`CLAUDE.md` has dated design/current-state notes; verify stale claims against code and config.

## Setup

- The pinned upstream checkout is required at `reference/nightly` (commit
  `e979c25c5568b55879b3cbfe74bc769c913c9605`, Girl Life 0.9.9.6). It is git-ignored and read-only: don't edit it or review it as project
  code. The pin lives in `.github/workflows/ci.yml` and `REQUIREMENTS.md`; bump both together.
- Fresh setup:

  ```powershell
  git init reference/nightly
  git -C reference/nightly fetch --depth 1 https://gitlab.com/kevinsmartstfg/girl-life.git e979c25c5568b55879b3cbfe74bc769c913c9605
  git -C reference/nightly checkout --detach FETCH_HEAD
  npm.cmd ci --prefix glss/tests --ignore-scripts
  ```

- Node 24 (`engines: >=24`). On Windows PowerShell use `npm.cmd`; `npm.ps1` may be blocked by execution policy.
  Dependencies are pinned exactly, so use `npm ci`, not `npm install`.

## Build

- From `glss/`: `cmd /c Make_mod.bat` (Windows) or `bash Make_mod.sh` (Linux; macOS path untested). Direct equivalent
  (Linux path; use `..\reference\nightly\tools\qsp-cli.exe` on Windows):
  `../reference/nightly/tools/qsp-cli --compile locations glss.qsp glss.qproj --no-builddate`.
- On Linux, `chmod u+x reference/nightly/tools/qsp-cli` first; the upstream binary is not executable in Git.
- After any `glss/locations/` change, rebuild and commit `glss/glss.qsp`. It is tracked on purpose; the test suite
  runs both source and compiled mod, so a stale qsp fails.
- A `.qsrc` missing from `glss/glss.qproj` is silently left out of the build. Keep `mod_glss_setup` first: it defines
  `$mod_info`, which the game reads for mod metadata.
- `$mod_info[1]` is a zero-padded version: `00403` = "0.4 fix 3". Bump it for behavior changes.

## Tests

- From the repo root: `npm test --prefix glss/tests -- reference/nightly`.
- `glss/tests/automation.mjs` takes `<game checkout> [node_modules]`; relative paths resolve from `INIT_CWD`, so run
  the command from the repo root.
- One script, no per-test filter: 36 tests run against both source and compiled qsp (72 cases). Before them it
  checks that every location, variable and array key the mod uses exists in the game source. Ask before running the suite.
- Tests drive handlers directly with `gs`/`gt` and set `$onnewloc = 'mod_glss'` to simulate the dispatcher.
- Fixtures stub `time`, `stat`, `money`, `food`, `uni_grounds`, `school_day`, and `school_grounds`; tests cannot
  catch upstream changes to those screens. A manual in-game playtest is still required.
- `automation.mjs` loads `@qsp/converters` and `@qsp/wasm-engine` through each package's `exports` map. Engine calls that
  run game code are async; numeric reads use a `#` prefix so unset values come back as 0.

## Wiring

- `mod_glss.qsrc` is the dispatcher for every location change; `mod_glss_sleep.qsrc` runs it from the sleep hooks. It runs after the destination screen
  exists, so it can inspect `$curacts` and append actions, but it must stay silent (no text/screen change) and restore
  `will_cost`.
- The game calls `mod_glss_<hook>` for the `sleep`, `stat`, `stat_display`, `func`, `arousal`, and `outfit` hooks and
  skips it silently when the location is missing. The mod has `mod_glss_sleep` and
  `mod_glss_stat`.
  Removing a mod runs its `mod_<name>_onremove`.
- `mod_glss_functions` = school; `mod_glss_uni_functions` = university; `mod_glss_uni_electives_functions` =
  electives.
- All mod variables are `glss`-prefixed; settings and records live in `glss[...]`. `killvar` temporaries at the end of
  each handler.
- Day guards compare `daystart`. Reuse upstream attendance flags: `gschoolVars['last_attendance']` for school,
  `uni_period['first'|'second'|'third'|'exam']` for university.
- School one-click detection uses English action labels in `$curacts`; an upstream label rename disables it. Don't
  match on destinations there: several hallway actions share them. University detection does inspect destinations.

## QSP and game quirks

- Location files start with `# name` and end with `--- name ---`; handlers are `if $ARGS[0] = 'name': ... exit end`.
- `$x` and `x` are the same variable; `killvar 'x'` clears both.
- Comments are `!!`; an unpaired apostrophe inside one opens a string and swallows the following lines.
- `$curacts` action code is case-preserved in 5.7 and uppercase in newer players. Normalize with `$ucase` when
  matching destinations; labels are compared as written.
- `school_day 'short_break'` never sets `$menu_arg`, so it stays `'morning'`.
- Use tabs; `.qsrc`/`.sh`/`.qproj` are LF, `.bat` is CRLF, `.qsp` is binary (`.gitattributes`).
- Upstream bugs are replicated on purpose (teaching-studies "ask a question" subject/stat, Asian/African Studies 102
  rewards). Don't "fix" them.

## Docs and workflow

- Feature text is duplicated in `README.md`, `glss/README.md`, `mod_glss_options.qsrc`, and `mod_glss_readme.qsrc`;
  update all four together.
- Behavior change: bump `$mod_info[1]` and add a `glss/README.md` changelog entry.
- Feature/command/setup/structure/dependency/behavior change: update `README.md`; refresh the dated "Current state" and
  folder structure in `CLAUDE.md` if stale; check the GitHub About with `gh repo edit` and report exactly what changed.
- Work on a branch and open a PR to `main`. Releases come from pushing a `v*` tag; CI rebuilds/tests and publishes the
  tested `glss.qsp`.
- Commit or open PRs only when asked. Never add Claude/AI attribution, co-author trailers, or session links to commits
  or PRs.
