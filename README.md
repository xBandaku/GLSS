<div align="center">
  
# GLSS (Girl Life School Skip)

[![Version](https://img.shields.io/github/v/release/xBandaku/GLSS?color=%230567ff&label=Latest%20Release&style=for-the-badge)](https://github.com/xBandaku/GLSS/releases/latest)
![Downloads](https://img.shields.io/github/downloads/xBandaku/GLSS/total?label=Total%20Downloads&style=for-the-badge)
[![License](https://img.shields.io/github/license/xBandaku/GLSS?style=for-the-badge)](LICENSE)

</div>

A mod for **[Girl Life: English Community Version](https://gitlab.com/kevinsmartstfg/girl-life)** (an adult 18+ life-sim game for the QSP engine) that makes the Pavlovsk school routine and the university routine optional, so your mornings are yours again.

**Download:** grab [`glss.qsp`](https://github.com/xBandaku/GLSS/releases/download/v0.4.3/glss.qsp) from [v0.4.3](https://github.com/xBandaku/GLSS/releases/tag/v0.4.3): every version is published on the [Releases page](https://github.com/xBandaku/GLSS/releases).

**Game version:** GLSS 0.4 and later need Girl Life 0.9.9.6. For Girl Life 0.9.9.2, use [GLSS 0.3.1](https://github.com/xBandaku/GLSS/releases/tag/v0.3.1).

Vanilla Girl Life expects Sveta at school every weekday from 8:00 to 14:00, one clicked-through lesson at a time: and skipping it means climbing an absence ladder of angry mother confrontations that ends in expulsion. Later, university adds its own repetitive lecture grind across two degree programs. GLSS gives you a way out of both, all toggleable in-game and **off by default**:

## Features

### School

#### One-click school day

A new action in the school hallway, in the morning and between classes (including the morning and lunch breaks): *"GLSS: Attend the whole school day automatically"* or *"GLSS: Attend the rest of the school day automatically"*. Sveta sits through every remaining lesson with the selected participation level and the clock jumps to the end of the school day (14:00). Closing a menu on that last screen brings her back to it. Attendance, homework, and grade gains are credited through the game's own grades system.

#### Ghost attendance

School simply happens without you. On every school day from 8:00, attendance and lesson credit are recorded automatically no matter where Sveta is. No absences accrue except on days she is suspended. School days skipped in a time jump also cause no absences, but earn no lesson credit. Her mother never confronts her, and truancy can no longer get her expelled. You can still go to school in person, including the late entrance between 8:00 and 8:59.

#### Auto-lunch (optional)

On automated school days, Sveta feeds herself: a bagged lunch from home if she has access to her parents' home, otherwise cafeteria food (50 ₽) if she can afford it, otherwise she goes without. Off by default so diets and budgets stay in your hands.

### University

#### One-click university day

A new action on the campus and lecture-hall screens: *"GLSS: Attend the rest of your university day automatically"*. Credits every remaining lecture and any due exam with the selected participation level and advances the clock to match. Covers both degree programs (nursing, teaching studies), semesters 1-4: no lecture content exists for later semesters in the current game build.

#### Ghost university attendance

University simply happens without you: each lecture and any due exam is credited automatically once it starts, no matter where Sveta is. Lectures that have not started yet can still be attended in person. Due exams are marked completed. Passing still requires a grade above 40 in every subject; automation does not guarantee passing or prevent expulsion for low grades.

#### Auto-attend electives (optional)

Only takes effect together with one of the two university options above. Electives (Computers, Art, Psychology, African/Asian Studies) carry no grade weight and have no exam in the real game, so this just collects the small skill-point reward the "listen attentively" choice grants.

### Participation and safeguards

- Listening is the default participation level. Options can select active participation or attendance only separately for school and university. Listening and active participation pay the normal listening willpower cost; insufficient willpower grants attendance only. These settings control grades and willpower, while experience, academic-trait progress and social rewards remain part of manual lessons. PE receives attendance only.
- The social life of each stage (friendships, gossip, cheerleading, classroom events at school; campus events and elective NPC content at university) only progresses when you attend in person.
- Special morning scenes (principal summons, grade postings, invitations) still play out normally when you show up: the one-click actions never bypass them.

Automated lunch is limited to one successful meal per day. Ghost lunch waits for a location or sleep hook between 12:00 and 14:00; manual meals are not tracked. If you later earn manual school lesson credit, GLSS removes its recorded automated contribution for that subject and refunds its participation cost at the next location or sleep hook. Homework keeps the automated credit. Existing credit from older mod versions cannot be corrected retroactively.

## Installing

1. Download `glss.qsp` from the [latest release](https://github.com/xBandaku/GLSS/releases/latest), or build it yourself (below).
2. Copy it into the `mod` folder of your Girl Life install: create the folder next to `glife.qsp` if it doesn't exist.
3. In game: **Settings → Mods → install new mod** → enter `glss`.
4. Click the mod's **Options** link and enable the features you want.

The school features only apply to the schoolgirl start, during term time, while enrolled and not expelled; the university features only apply while enrolled at the university. Settings and attendance records are stored in the save. It can be enabled or disabled mid-playthrough. Participation defaults to listening with normal willpower costs, including in existing saves.

## Building from source

See [REQUIREMENTS.md](REQUIREMENTS.md) for dependencies (Node.js 24 or later, Git and Bash) and setup. Building requires the pinned Girl Life 0.9.9.6 checkout at `reference/nightly` (not included in this repo); follow the setup commands there.

The mod source lives in [`glss/locations/`](glss/locations/) (standard Girl Life `.qsrc` mod locations, manifest in `glss/glss.qproj`).

On Linux, first make the upstream compiler executable with `chmod u+x reference/nightly/tools/qsp-cli`. Then, from the `glss` folder, run `Make_mod.bat` (Windows) or `bash Make_mod.sh` (Linux, and macOS untested). Either compiles the locations with the upstream `qsp-cli` into `glss.qsp`.

Regression tests run from the repository root after a one-time dependency install:

```sh
npm ci --prefix glss/tests --ignore-scripts
npm test --prefix glss/tests -- reference/nightly
```

The tests run against both the source and the compiled `glss/glss.qsp`.

See [`glss/README.md`](glss/README.md) for the changelog and design notes on how the mod hooks the game (dispatcher injection via `$curacts`, absence-counter mirroring, time jumps, once-per-day grade crediting).

## Credits

- [Girl Life: English Community Version](https://gitlab.com/kevinsmartstfg/girl-life) and its contributors: the base game, its mod framework, and all tooling used to build this mod.

## License

GLSS is licensed under the [MIT License](LICENSE).

## Note

Girl Life is an adult game intended for players 18 years of age or older. This repository contains no game content or assets: only mod source code.
