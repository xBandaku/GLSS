# GLSS: Girl Life School Skip

A mod for Girl Life (English Community Version) that makes the Pavlovsk school routine and the university routine optional. Independent features, all **off by default**, toggled in-game. For Girl Life 0.9.9.6.

## School

- **One-click school day**: a new hallway action, *"GLSS: Attend the rest of the school day automatically"*, sits Sveta through every remaining lesson with the selected participation level and jumps the clock to the end of the school day (14:00). Closing a menu on that last screen brings her back to it. Attendance, homework, and grade gains are all credited. Available in the morning hallway and between classes.
- **Ghost attendance**: school happens without you. On every school day from 8:00, attendance and lesson credit are recorded automatically no matter where Sveta is. No absences accrue (except on days Sveta is suspended), also not for school days skipped in one time jump, which earn no lesson credit. The mother confrontation ladder never fires, and truancy can no longer get you expelled.
- **Auto-lunch**: on automated days Sveta eats a bagged lunch from home when available, otherwise buys cafeteria food (50 ₽) when affordable, otherwise skips. Uses the game's silent `_stats` food handlers and the same money API as the real cafeteria. Off by default.

## University

- **One-click university day**: a new campus/lecture-hall action, *"GLSS: Attend the rest of your university day automatically"*, credits every remaining lecture and any due exam with the selected participation level and advances the clock to match. Covers both degree programs (nursing, teaching studies), semesters 1-4: no lecture content exists for later semesters in the current game build.
- **Ghost university attendance**: university happens without you. Each lecture and any due exam is credited automatically once it starts, wherever Sveta is. Lectures that have not started yet can still be attended in person. Due exams are marked completed. Passing still requires a grade above 40 in every subject; automation does not guarantee passing or prevent expulsion for low grades.
- **Auto-attend electives**: optional, only takes effect together with one of the two features above. Electives (Computers, Art, Psychology, African/Asian Studies) carry no grade weight and have no exam in the real game, so this just collects the minor skill-point reward the "listen attentively" choice grants.

## Design notes

- School and university have separate participation settings: listening (default), active participation, and attendance only. Listening and active participation pay the normal listening willpower cost once per lesson. If unaffordable, only attendance is credited. Active school bonuses use the real subject attributes or skills; PE receives attendance only. Experience, academic-trait progress and social rewards remain part of manual lessons. Electives retain their separate rewards and costs.
- School absence credit mirrors ordinary attendance. The game counts an absence for every school day inside one time jump, so `mod_glss_stat` compares the count with the one before the jump and takes back the days in between. University automation marks due exams completed, but every subject still needs a grade above 40 to pass.
- If a school lesson attended in person adds credit later that day, GLSS removes its own recorded grade contribution for that subject and refunds its participation cost at the next location or sleep hook. Homework raises the same weekly counter but keeps the automated credit; a real lesson is recognised by the day flag that the game's `attend_class` sets. Manual classroom scenes remain available. This cannot correct credit awarded by older versions before the tracking data existed.
- Automated lunch is limited to one successful meal per day. Ghost lunch waits for a location or sleep hook between 12:00 and 14:00. Manual meals are not tracked by this guard.
- One-click actions are only injected when the regular class/exam actions are on screen (checked via `$curacts`), so special morning scenes, campus random events, and interactive NPC hooks are never bypassed.
- Automated days deliberately skip the social layer of each life stage (`school_social_standing_1`, gossip, classroom events for school; campus events and elective NPC content for university): friendships and story arcs only progress when you attend in person.
- Grade/exam credit runs at most once per game day per period, guarding against double-dipping between features that could both fire the same day.

## Building

Requires the reference Girl Life checkout at `../reference/nightly` (for `tools/qsp-cli`).

- Windows: run `Make_mod.bat`
- Linux/macOS: run `bash Make_mod.sh` (macOS is untested)

Either produces `glss.qsp`.

## 0.4.3 changes

School days skipped in one time jump no longer count as absences while ghost attendance is on. Suspended days still do.

## 0.4.2 changes

Closing a menu after the one-click school day returns to the end-of-day screen. It used to return to the school hallway at 14:00.

## 0.4.1 changes

Homework done on the same day no longer removes the automated lesson credit of the subjects that have homework.

## 0.4 changes

GLSS now supports Girl Life 0.9.9.6, and no longer 0.9.9.2. The game renamed its school and university locations, skills, willpower, and school break variables, so on 0.9.9.6 the older mod never offered the one-click school day, usually credited attendance only, and ran on school holidays. Learning Theories 202 now credits its question bonus to its own subject, as the game does.

## 0.3.1 changes

Ghost school attendance pauses while Sveta is suspended. The one-click school day is also offered at the morning and lunch breaks. With ghost school attendance on, the 8:00-8:59 late entrance ("Rush to class") is still offered on the school grounds. Ghost university attendance credits each lecture once it starts, so later lectures can still be attended in person.

## 0.3 changes

Separate participation settings replace the previous fixed bonuses. Listening is the default, including in existing saves, and now costs willpower. School grade records let later manual lessons replace automated credit without blocking scenes. Automated lunch has a daily guard, with ghost lunch deferred to midday. University action checks inspect destinations, electives no longer run during exam weeks, and the descriptions explain that exam completion does not guarantee passing.

## Regression tests

Follow [the development requirements](../REQUIREMENTS.md) to install Node.js and the pinned reference, then run these commands from the repository root:

```text
npm ci --prefix glss/tests --ignore-scripts
node glss/tests/automation.mjs reference/nightly
```

The suite runs both source scripts and the compiled `glss.qsp` in QSP WASM. It uses the supplied checkout for real grading, homework, willpower, scheduling and Russian lesson code. Clock, money, meals and peripheral scene services are fixtures. It covers participation costs, manual/automated grade overlap, partial days, day rollover, lunch guards, late arrivals, electives and exams. It also checks that every location, variable and array key the mod uses exists in the game. It does not replace a full-game test.

## Installing

1. Copy `glss.qsp` (built above, or downloaded from the [Releases page](https://github.com/xBandaku/GLSS/releases)) into the `mod` folder of your Girl Life install (create the folder next to `glife.qsp` if it doesn't exist).
2. In game: Settings → Mods → install new mod → enter `glss`.
3. Click the mod's **Options** link to enable the features you want.

The school features only apply to the schoolgirl start, during term time, while enrolled and not expelled; the university features only apply while enrolled at the university.
