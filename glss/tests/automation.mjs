import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) throw new Error('Usage: node automation.mjs <Girl Life checkout> [node_modules directory]');
// npm runs this script from glss/tests, so resolve a relative checkout path from where npm was invoked.
const game = path.resolve(process.env.INIT_CWD || process.cwd(), process.argv[2]);
const modules = path.resolve(process.argv[3] || path.join(here, 'node_modules'));
// Resolve through each package's exports map so a custom node_modules directory still works.
const packageDir = name => path.join(modules, ...name.split('/'));
const packageJson = name => JSON.parse(fs.readFileSync(path.join(packageDir(name), 'package.json'), 'utf8'));
const resolveExport = target => {
  while (target && typeof target === 'object') target = target.import ?? target.default ?? target.require;
  return target;
};
const importPackage = name => import(pathToFileURL(path.join(packageDir(name), resolveExport(packageJson(name).exports['.']))));
const { initQspEngine } = await importPackage('@qsp/wasm-engine');
const { readQsps, readQsp, writeQsp } = await importPackage('@qsp/converters');

// Grades, willpower, scheduling and manual Russian lessons run unchanged.
// Clock and peripheral scene services are isolated from the full game.
const fixtures = `# test_start
--- test_start ---
# time
if $ARGS[0] = 'get_time_string': $result = 'time' & exit
:carry
if minut >= 60: hour += 1 & minut -= 60 & jump 'carry'
if hour >= 24: hour -= 24 & daystart += 1 & jump 'carry'
--- time ---
# stat
gs 'time'
--- stat ---
# wrap
$result = $ARGS[1]
--- wrap ---
# exp_gain
--- exp_gain ---
# homes_properties
result = test_home
--- homes_properties ---
# money
if $ARGS[0] = 'can_afford': result = iif(test_cash >= ARGS[1], 1, 0)
if $ARGS[0] = 'pay': test_cash -= ARGS[1]
if $ARGS[0] = 'string_price': $result = '50 RUB'
--- money ---
# food
test_meals += 1
--- food ---
# uni_grounds
*clr & cla
if university['semester_week'] > 0: gs 'uni_lessons', 'schedule'
if university['exam_week'] > 0: gs 'uni_lessons', 'exam_schedule'
act 'Go to your room': gt 'uni_dorm'
--- uni_grounds ---
# school_lesson_events_2
act 'Leave the lesson': gt 'test_hallway'
--- school_lesson_events_2 ---
# school_day
*clr & cla
if $ARGS[0] = 'morning':
	act 'Go to first period': school_period = 0 & gt 'school_day', 'schedule'
	act 'Skip first period': school_period = 1 & gt 'school_day', 'skip'
end
if $ARGS[0] = 'summons': act 'Follow': gt 'test_hallway'
if $ARGS[0] = 'short_break':
	if school_period = 2: act 'Time for morning break': gt 'school_day', 'schedule'
	if school_period = 5: act 'Time for lunch break': gt 'school_day', 'schedule'
	if school_period = 3: act 'Go to next class': gt 'school_day', 'schedule'
end
--- school_day ---
# school_grounds
*clr & cla
$loc = 'school_grounds' & $loc_arg = $ARGS[0]
if $ARGS[0] = 'main' and hour = 8 and gschoolVars['last_attendance'] <> daystart: act '<b>Rush to class</b>': demerit += 10 & gt 'school_grounds', 'building'
if $ARGS[0] = 'building': act 'Continue': gt 'test_hallway'
--- school_grounds ---
# test_hallway
--- test_hallway ---
`;
// The game sorts its locations into subfolders, so find each file by name.
const gameFiles = new Map(fs.readdirSync(path.join(game, 'locations'), { recursive: true })
  .filter(f => f.endsWith('.qsrc')).map(f => [path.basename(f, '.qsrc'), path.join(game, 'locations', f)]));
const upstream = ['core_library', 'grades', 'willpower', 'uni_lessons', 'uni_programs', 'school_lessons_2'];
// A time jump: the game's real absence rule for every hour and its real end of a suspension for every day.
const gameCode = (name, pattern) => {
  const found = fs.readFileSync(gameFiles.get(name), 'utf8').match(pattern);
  assert.ok(found, `${name} no longer has ${pattern}`);
  return found[0];
};
const absence = gameCode('hourly_events', /^if hour >= 8 and hour < 14 and week < 6 .*\r?\n(?:\t.*\r?\n)+end/m);
const suspensionEnd = gameCode('cikl', /^if suspended\['day'\] = daystart:.*/m);
const jump = `# test_jump
:next_hour
hour += 1
${absence}
if hour >= 24:
	hour = 0 & daystart += 1 & week = week mod 7 + 1
	${suspensionEnd}
end
ARGS[0] -= 1
if ARGS[0] > 0: jump 'next_hour'
gs 'mod_glss_stat'
if $onnewloc ! '': gs $onnewloc
--- test_jump ---`;
const parts = [fixtures, jump, ...upstream.map(name => fs.readFileSync(gameFiles.get(name), 'utf8'))];
const modDir = path.resolve(here, '../locations');
const sourceLocations = fs.readdirSync(modDir).filter(f => f.endsWith('.qsrc')).sort()
  .map(f => fs.readFileSync(path.join(modDir, f), 'utf8')).join('\n');
const source = writeQsp(readQsps([...parts, sourceLocations].join('\n')));
const compiled = fs.readFileSync(path.resolve(here, '../glss.qsp'));

// QSP reads an unknown variable as 0 and never reports it, so a rename in the game would go unnoticed.
const gameSource = [...gameFiles.values()].map(f => fs.readFileSync(f, 'utf8')).join('\n').toLowerCase();
const gameWords = new Set(gameSource.match(/[a-z_]\w*/g));
const modCode = sourceLocations.toLowerCase().replace(/^(?:\s*!!|#|---).*$/gm, '');
const missing = new Set();
for (const [, name] of modCode.matchAll(/\b(?:gs|gt|func\()\s*'([^'<]+)'/g)) {
  if (!name.startsWith('mod_glss') && !gameFiles.has(name.replace('$', '_'))) missing.add(name);
}
for (const [entry, name] of modCode.matchAll(/\b([a-z]\w*)\['\w+'\]/g)) {
  if (name !== 'glss' && !gameSource.includes(entry)) missing.add(entry);
}
for (const [name] of modCode.replace(/'(?:[^']|'')*'/g, "''").matchAll(/\b[a-z_]\w*/g)) {
  if (!name.startsWith('glss') && !gameWords.has(name)) missing.add(name);
}
assert.deepEqual([...missing], [], 'Names the mod uses that the game does not have');

const binary = writeQsp([...readQsps(parts.join('\n')), ...readQsp(compiled.buffer.slice(compiled.byteOffset, compiled.byteOffset + compiled.length))]);
const wasm = fs.readFileSync(path.join(packageDir('@qsp/wasm-engine'), resolveExport(packageJson('@qsp/wasm-engine').exports['./qsp-engine.wasm'])));
const api = await initQspEngine(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.length));
let actions = [];
let errors = [];
api.on('actions_changed', value => { actions = value; });
api.on('error', error => { errors.push(`${error.description} at ${error.location}:${error.line}`); });
const exec = async code => { await api.execCode(code); assert.deepEqual(errors, [], code); };
// Engine 2+ returns unset values as undefined unless the name has a type prefix; #name yields 0.
const numericName = name => /^[$#%]/.test(name) ? name : `#${name}`;
const value = name => api.readVariable(numericName(name));
const keyed = (name, key) => api.readVariableByKey(numericName(name), key);
const gain = subject => keyed('class', `school_${subject}_weekly_grade_gain`);
const uniGain = subject => keyed('class', `uni_nursing_semester_1_${subject}_weekly_grade_gain`);
const click = async text => {
  const index = actions.findIndex(action => action.name.startsWith(text));
  assert.notEqual(index, -1, `Missing action: ${text}`);
  await api.selectAction(index);
  await api.execSelectedAction();
  assert.deepEqual(errors, []);
};
const setup = extra => exec(`killall & daystart = 100 & week = 1 & hour = 8 & pcs_stamina = 100 & pcs_stamina_max = 100 & pcs_sleep = 100 & pcs_food = 100 & pcs_water = 100 & pcs_mood = 100 & skill['intelligence'] = 50 & skill['charisma'] = 80 & pcs_willpower = 100 & pcs_willpower_max = 100 & skill['computer_skill'] = 15 & skill['singing'] = 20 & skill['instrumental_music'] = 35 & skill['art'] = 25 & skill['handiwork'] = 45 & skill['perception'] = 65 & $start_type['loc'] = 'sg' & university['student'] = 1 & university['enrolled_in_semester'] = 1 & university['semester_week'] = 3 & $university['enrolled_in'] = 'nursing' & ${extra || 'test_cash = 100'}`);
const tests = [];
const test = (name, body) => tests.push([name, body]);

test('school listening pays willpower, PE has attendance only, repeat is inert', async () => {
  await setup();
  await exec("gs 'mod_glss_functions', 'day_grades', 0");
  assert.equal(gain('math'), 20);
  assert.equal(gain('pe'), 10);
  assert.equal(value('pcs_willpower'), 70);
  await exec("gs 'mod_glss_functions', 'day_grades', 0");
  assert.equal(gain('math'), 20);
  assert.equal(value('pcs_willpower'), 70);
});
test('attendance-only and unaffordable listening give no bonus or cost', async () => {
  for (const setting of ["glss['school_participation'] = 2", 'pcs_willpower = 0']) {
    await setup(setting);
    const before = value('pcs_willpower');
    await exec("gs 'mod_glss_functions', 'day_grades', 0");
    assert.equal(gain('math'), 10);
    assert.equal(value('pcs_willpower'), before);
  }
});
test('academic traits halve or remove the real willpower cost', async () => {
  for (const [trait, expected] of [[2, 2], [3, 0]]) {
    await setup(`trait_vars['academic'] = ${trait}`);
    await exec("test_attention = func('mod_glss_functions', 'pay_attention')");
    assert.equal(value('test_attention'), 1);
    assert.equal(value('pcs_willpower'), 100 - expected);
  }
});
test('silent participation preserves the cost prepared by the current scene', async () => {
  await setup("glss['ghost_school'] = 1 & will_cost = 37");
  await exec("gs 'mod_glss'");
  assert.equal(value('will_cost'), 37);
  await exec("test_attention = func('mod_glss_functions', 'pay_attention')");
  assert.equal(value('will_cost'), 37);
});
test('active school bonuses use each subject skill or attribute', async () => {
  for (const [subject, kind, stat] of [['comp','skill',"skill['computer_skill']"], ['mus','skill',"max(skill['singing'], skill['instrumental_music'])"], ['art','skill',"skill['art']"], ['shop','skill',"skill['handiwork']"], ['lit','attributes',"skill['perception']"], ['rus','attributes',"skill['charisma']"], ['math','attributes',"skill['intelligence']"]]) {
    await setup("glss['school_participation'] = 1");
    await exec(`gs 'mod_glss_functions', 'school_activity', '${subject}'`);
    const actual = gain(subject);
    await exec(`gs 'grades', 'class_activity_attributes', 'expected', '${subject}', skill['intelligence'] & gs 'grades', 'class_activity_${kind}', 'expected', '${subject}', ${stat}`);
    assert.equal(actual, keyed('class', `expected_${subject}_weekly_grade_gain`), subject);
    assert.equal(value('pcs_willpower'), 94);
  }
});
test('manual lesson keeps its scenes and replaces automated credit once', async () => {
  await setup("glss['school_participation'] = 1 & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gs 'mod_glss'");
  assert.equal(gain('rus'), 33);
  const before = value('pcs_willpower');
  await exec("gt 'school_lessons_2', 'russian'");
  assert.equal(gain('rus'), 10);
  assert.equal(value('pcs_willpower'), before + 6);
  await click('Listen attentively');
  await click('Ask a question');
  await click('Wait for the end');
  await click('Leave the lesson');
  assert.equal(gain('rus'), 33);
  await exec("gs 'mod_glss'");
  assert.equal(gain('rus'), 33);
});
// The game's own class list, so the homework code runs on the real subjects.
const classes = fs.readFileSync(gameFiles.get('intro_functions'), 'utf8').match(/gs 'grades', 'createclass', 'school', .*/g).join(' & ');
test('same-day homework keeps the automated credit of every subject', async () => {
  const subjects = ['math', 'rus', 'lit', 'art', 'bio', 'eng', 'geo', 'sci', 'his', 'shop', 'comp', 'mus', 'pe'];
  const gains = () => subjects.map(gain);
  for (let week = 1; week <= 5; week++) {
    for (const homework of ["'yes', 1", "'no', 2"]) {
      await setup(`week = ${week}`);
      await exec(`${classes} & gs 'grades', 'homework', 'school', ${homework}`);
      const fromHomework = gains();
      assert.equal(fromHomework.filter(points => points > 0).length, 9);
      await setup(`week = ${week}`);
      await exec(`${classes} & gs 'mod_glss_functions', 'day_grades', 0`);
      const credited = gains();
      const willpower = value('pcs_willpower');
      await exec(`gs 'grades', 'homework', 'school', ${homework} & gs 'mod_glss'`);
      assert.deepEqual(gains(), credited.map((points, i) => points + fromHomework[i]), `week day ${week}, ${homework}`);
      assert.equal(value('pcs_willpower'), willpower);
    }
  }
});
test('a real lesson after homework still replaces only the automated credit', async () => {
  await setup();
  await exec(`${classes} & gs 'mod_glss_functions', 'day_grades', 0 & gs 'grades', 'homework', 'school', 'yes', 1 & gs 'mod_glss'`);
  const before = gain('math');
  await exec("gs 'grades', 'attend_class', 'school', 'math' & gs 'mod_glss' & gs 'mod_glss'");
  assert.equal(gain('math'), before - 20 + 10);
});
test('a lesson in another subject does not cancel automated credit', async () => {
  await setup();
  await exec("gs 'mod_glss_functions', 'day_grades', 0 & gs 'grades', 'attend_class', 'school', 'comp' & gs 'mod_glss_functions', 'reconcile_grades'");
  assert.equal(gain('math'), 20);
  assert.equal(gain('comp'), 10);
});
test('partial school day excludes finished periods', async () => {
  await setup();
  await exec("gs 'mod_glss_functions', 'day_grades', 4");
  assert.equal(gain('math'), 0);
  assert.equal(gain('eng'), 0);
  assert.equal(gain('art'), 20);
});
test('manual grade replacement preserves points earned before automation', async () => {
  await setup("class['school_math_weekly_grade_gain'] = 50");
  await exec("gs 'mod_glss_functions', 'day_grades', 0 & gs 'grades', 'attend_class', 'school', 'math' & gs 'mod_glss'");
  assert.equal(gain('math'), 60);
});
test('reconciliation works with toggles off and ignores a new day', async () => {
  await setup();
  await exec("gs 'mod_glss_functions', 'day_grades', 0 & gs 'grades', 'attend_class', 'school', 'math' & gs 'mod_glss'");
  assert.equal(gain('math'), 10);
  await exec("daystart += 1 & gs 'grades', 'attend_class', 'school', 'rus' & gs 'mod_glss'");
  assert.equal(gain('rus'), 30);
  await exec("gs 'mod_glss_functions', 'day_grades', 0");
  assert.equal(gain('math'), 30);
});
test('automated meal is charged once and resets the next day', async () => {
  await setup("glss['auto_lunch'] = 1 & test_cash = 100");
  await exec("gs 'mod_glss_functions', 'auto_lunch' & gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_cash'), 50);
  assert.equal(value('test_meals'), 1);
  assert.equal(value('glss_temp_lunch'), 3);
  await exec("daystart += 1 & gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_meals'), 2);
  assert.equal(value('test_cash'), 0);
});
test('free lunch and insufficient money', async () => {
  await setup("glss['auto_lunch'] = 1 & test_home = 1 & test_cash = 0");
  await exec("gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_meals'), 1);
  await setup("glss['auto_lunch'] = 1 & test_cash = 49");
  await exec("gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_meals'), 0);
  assert.equal(keyed('glss', 'lunch_day'), 0);
});
test('the first game day can receive an automated meal', async () => {
  await setup("daystart = 0 & glss['auto_lunch'] = 1 & test_home = 1");
  await exec("gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_meals'), 1);
});
test('ghost lunch waits for midday and cannot repeat through one-click lunch', async () => {
  await setup("glss['ghost_school'] = 1 & glss['auto_lunch'] = 1 & test_cash = 100");
  await exec("gs 'mod_glss'");
  assert.equal(value('test_meals'), 0);
  await exec("hour = 12 & gs 'mod_glss' & gs 'mod_glss_functions', 'auto_lunch'");
  assert.equal(value('test_meals'), 1);
  assert.equal(value('test_cash'), 50);
});
test('school one-click appears in the morning and break hallways only', async () => {
  const glssActions = () => actions.filter(a => a.name.startsWith('GLSS:')).map(a => a.name);
  for (const [screen, period, hour, expected] of [
    ['morning', 0, 7, ['GLSS: Attend the whole school day automatically']],
    ['short_break', 2, 9, ['GLSS: Attend the rest of the school day automatically']],
    ['short_break', 3, 10, ['GLSS: Attend the rest of the school day automatically']],
    ['short_break', 5, 12, ['GLSS: Attend the rest of the school day automatically']],
    ['short_break', 5, 14, []],
    ['summons', 0, 7, []],
  ]) {
    await setup(`hour = ${hour} & school_period = ${period} & glss['auto_school'] = 1 & $onnewloc = 'mod_glss'`);
    await exec(`gt 'school_day', '${screen}'`);
    assert.deepEqual(glssActions(), expected, `${screen} ${period} ${hour}`);
  }
});
test('one-click morning credits the whole day and ends at 14:00', async () => {
  await setup("hour = 7 & minut = 30 & glss['auto_school'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'school_day', 'morning'");
  await click('GLSS: Attend the whole');
  assert.equal(gain('math'), 20);
  assert.equal(gain('bio'), 20);
  assert.equal(gain('pe'), 10);
  assert.equal(value('pcs_willpower'), 70);
  assert.equal(value('hour'), 14);
  assert.equal(value('minut'), 0);
  assert.equal(value('school_period'), 0);
  assert.equal(value('test_meals'), 0);
  assert.ok(actions.some(a => a.name === 'Head out to the school grounds'));
});
test('closing a menu after the one-click day shows the same end-of-day screen', async () => {
  await setup("hour = 7 & minut = 30 & glss['auto_school'] = 1 & glss['auto_lunch'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'school_day', 'morning'");
  await click('GLSS: Attend the whole');
  const state = () => [value('hour'), value('minut'), value('school_period'), gain('math'), value('pcs_willpower'), value('test_cash'), value('test_meals'), actions.map(a => a.name)];
  const before = state();
  assert.deepEqual(before.at(-1), ['Head out to the school grounds']);
  await exec('gt $menu_loc, $menu_arg');
  assert.deepEqual(state(), before);
  await exec("gs 'mod_glss_onremove'");
  assert.equal(value('$menu_loc'), 'school_grounds', 'removing the mod leaves no return into it');
});
test('one-click from the lunch break skips finished periods and eats once', async () => {
  await setup("hour = 12 & school_period = 5 & glss['auto_school'] = 1 & glss['auto_lunch'] = 1 & test_cash = 100 & $onnewloc = 'mod_glss'");
  await exec("gt 'school_day', 'short_break'");
  await click('GLSS: Attend the rest');
  assert.equal(gain('math'), 0);
  assert.equal(gain('eng'), 0);
  assert.equal(gain('bio'), 20);
  assert.equal(value('test_meals'), 1);
  assert.equal(value('test_cash'), 50);
  assert.equal(value('hour'), 14);
});
test('school automation respects enrolment, suspension, holidays and weekends', async () => {
  for (const gate of ["suspended['on'] = 1", "gschoolVars['block'] = 1", 'school_break = 1', 'week = 6', "$start_type['loc'] = 'other'", "gschoolVars['school_diploma'] = 1"]) {
    await setup(`hour = 9 & ${gate} & glss['ghost_school'] = 1 & glss['auto_school'] = 1 & $onnewloc = 'mod_glss'`);
    await exec("gt 'school_day', 'morning'");
    assert.equal(actions.some(a => a.name.startsWith('GLSS:')), false, gate);
    assert.equal(keyed('gschoolVars', 'last_attendance'), 0, gate);
    assert.equal(gain('math'), 0, gate);
  }
  await setup("hour = 9 & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'test_hallway'");
  assert.equal(keyed('gschoolVars', 'last_attendance'), 100);
  assert.equal(keyed('gschoolVars', 'absence_count'), -1);
  assert.equal(gain('math'), 20);
});
test('ghost school keeps the late entrance on the school grounds', async () => {
  const rush = () => actions.filter(a => a.name === '<b>Rush to class</b>').length;
  // Ghost credit ran earlier in the hour, so the vanilla action is hidden and GLSS restores it.
  await setup("hour = 8 & PCloStyle2 = 4 & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'test_hallway'");
  assert.equal(keyed('gschoolVars', 'last_attendance'), 100);
  await exec("gt 'school_grounds', 'main'");
  assert.equal(rush(), 1);
  await click('<b>Rush to class</b>');
  assert.equal(value('demerit'), 10);
  assert.equal(keyed('gschoolVars', 'absence_count'), -1);
  // The grounds are the first screen after 8:00: the vanilla action is already there.
  await setup("hour = 8 & PCloStyle2 = 4 & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'school_grounds', 'main'");
  assert.equal(rush(), 1);
  // No school uniform, a different hour or another grounds screen: nothing is added.
  for (const [extra, screen] of [['PCloStyle2 = 0', 'main'], ['PCloStyle2 = 4 & hour = 9', 'main'], ['PCloStyle2 = 4', 'building']]) {
    await setup(`hour = 8 & ${extra} & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss'`);
    await exec("gt 'test_hallway'");
    await exec(`gt 'school_grounds', '${screen}'`);
    assert.equal(rush(), 0, `${extra} ${screen}`);
  }
});
// Day 100 is a Monday. Every case is one jump; the count starts at 5 to show that older absences stay.
const absences = async (extra, hours) => {
  await setup(`gschoolVars['absence_count'] = 5 & glss['ghost_school'] = 1 & $onnewloc = 'mod_glss' & ${extra}`);
  await exec("gt 'test_hallway'");
  await exec(`gs 'test_jump', ${hours}`);
  return keyed('gschoolVars', 'absence_count');
};
test('a time jump over school days adds no absences during ghost attendance', async () => {
  assert.equal(await absences('hour = 7', 96), 5, 'Monday 7:00 to Friday 7:00');
  assert.equal(await absences('hour = 7', 98), 5, 'landing after 8:00 credits that day too');
  assert.equal(await absences("hour = 20 & gschoolVars['last_absence'] = 100 & gschoolVars['absence_count'] = 6", 72), 5, 'Monday was counted and credited before the jump');
  assert.equal(await absences('hour = 7', 24 * 14), 5, 'two weeks');
  assert.equal(gain('math'), 0, 'skipped days earn no lesson credit');
  assert.equal(await absences("hour = 7 & glss['ghost_school'] = 0", 96), 9, 'ghost attendance off');
});
test('attendance before 8:00 and absences from before ghost attendance stay correct over a jump', async () => {
  assert.equal(await absences("hour = 7 & gschoolVars['last_attendance'] = 100 & gschoolVars['absence_count'] = 4", 96), 5);
  await absences("hour = 7 & glss['ghost_school'] = 0", 48);
  assert.equal(keyed('gschoolVars', 'absence_count'), 7);
  await exec("glss['ghost_school'] = 1 & gt 'test_hallway' & gs 'test_jump', 48");
  assert.equal(keyed('gschoolVars', 'absence_count'), 7);
});
test('suspended school days stay absences over a jump', async () => {
  assert.equal(await absences("hour = 7 & suspended['on'] = 1 & suspended['day'] = 107", 96), 9, 'still suspended');
  assert.equal(await absences("hour = 7 & suspended['on'] = 1 & suspended['day'] = 102", 96), 7, 'suspended on Monday and Tuesday');
  assert.equal(await absences("hour = 7 & suspended['on'] = 1 & suspended['day'] = 107", 24 * 10), 10, 'suspended for a week');
  assert.equal(await absences("hour = 7 & gschoolVars['block'] = 1", 48), 7, 'expelled');
});
test('the sleep hook runs the dispatcher', async () => {
  await setup("glss['ghost_school'] = 1");
  await exec("gs 'mod_glss_sleep', 'sleep', 'check_triggers'");
  assert.equal(keyed('gschoolVars', 'last_attendance'), 100);
});
test('Learning Theories 202 question credits its own subject with intelligence', async () => {
  await setup("week = 4 & university['enrolled_in_semester'] = 4 & $university['enrolled_in'] = 'teaching_studies' & glss['uni_participation'] = 1");
  await exec("gs 'mod_glss_uni_functions', 'credit_period', 'first'");
  assert.equal(keyed('class', 'uni_teaching_studies_semester_4_learning theories 202_weekly_grade_gain'), 30);
  assert.equal(keyed('class', 'uni_teaching_studies_semester_4_assessment 202_weekly_grade_gain'), 0);
});
test('core university modes and insufficient willpower', async () => {
  for (const [mode, will, expected, cost] of [[0,100,20,6], [1,100,33,6], [2,100,10,0], [1,0,10,0]]) {
    await setup(`glss['uni_participation'] = ${mode} & pcs_willpower = ${will}`);
    await exec("gs 'mod_glss_uni_functions', 'credit_period', 'first' & gs 'mod_glss_uni_functions', 'credit_period', 'first'");
    assert.equal(uniGain('patient care 101'), expected);
    assert.equal(value('pcs_willpower'), will - cost);
  }
});
test('ghost university credits each lecture once it starts and leaves later ones attendable', async () => {
  await setup("hour = 10 & glss['ghost_uni'] = 1 & $onnewloc = 'mod_glss'");
  await exec("gt 'test_hallway'");
  assert.equal(uniGain('patient care 101'), 20);
  assert.equal(uniGain('anatomy and physiology 101'), 0);
  await exec("gt 'uni_grounds'");
  assert.ok(actions.some(a => a.name.startsWith('Go to your Anatomy and Physiology 101')));
  await exec("hour = 11 & gt 'test_hallway'");
  assert.equal(uniGain('anatomy and physiology 101'), 20);
  assert.equal(uniGain('patient care 101'), 20);
  assert.equal(keyed('glss', 'ghost_uni_day'), 0);
  await exec("hour = 14 & gt 'test_hallway'");
  assert.equal(keyed('glss', 'ghost_uni_day'), 100);
  // A lecture the player already attended is never credited again.
  await setup("hour = 11 & glss['ghost_uni'] = 1 & uni_period['second'] = 100 & $onnewloc = 'mod_glss'");
  await exec("gt 'test_hallway'");
  assert.equal(uniGain('anatomy and physiology 101'), 0);
});
test('university day follows lecture time and late arrivals skip missed periods', async () => {
  for (const [hour, minute, first, end] of [[8,0,20,12], [10,15,0,12], [15,0,0,15]]) {
    await setup(`hour = ${hour} & minut = ${minute} & glss['auto_uni'] = 1 & $onnewloc = 'mod_glss'`);
    await exec("gt 'uni_grounds'");
    if (hour === 15) {
      assert.equal(actions.some(a => a.name.startsWith('GLSS:')), false);
    } else {
      await click('GLSS:');
      assert.equal(uniGain('patient care 101'), first);
      assert.equal(value('hour'), end);
      assert.equal(value('minut'), 30);
    }
  }
});
test('unrelated Go to your actions do not trigger university automation', async () => {
  await setup("glss['auto_uni'] = 1 & university['semester_week'] = 0 & $onnewloc = 'mod_glss'");
  await exec("gt 'uni_grounds' & act 'Go to your party': gt 'test_hallway'");
  await exec("gs 'mod_glss'");
  assert.equal(actions.some(a => a.name.startsWith('GLSS:')), false);
});
test('class destination detection handles legacy code case', async () => {
  await setup();
  await exec("cla & act 'A class': gt 'uni_lessons1', 'patient_care_101'");
  await exec("test_match = func('mod_glss_uni_functions', 'has_class_action')");
  assert.equal(value('test_match'), 1);
});
test('Wednesday, nursing semester four and exam days keep their timelines', async () => {
  for (const [state, hour, minute] of [
    ['week = 3',14,45],
    ["university['enrolled_in_semester'] = 4",12,30],
    ["week = 4 & university['semester_week'] = 0 & university['exam_week'] = 1",12,0],
  ]) {
    await setup(`${state} & glss['auto_uni'] = 1 & $onnewloc = 'mod_glss'`);
    await exec("gt 'uni_grounds'");
    await click('GLSS:');
    assert.equal(value('hour'), hour);
    assert.equal(value('minut'), minute);
  }
});
test('elective actions respect the toggle and semester', async () => {
  for (const enabled of [0,1]) {
    await setup(`hour = 12 & minut = 10 & glss['auto_uni'] = 1 & glss['uni_electives'] = ${enabled} & $university['elective_semester_1_1'] = 'Art 101' & $onnewloc = 'mod_glss'`);
    await exec("gt 'uni_grounds'");
    assert.equal(actions.some(a => a.name.startsWith('GLSS:')), Boolean(enabled));
    if (enabled) { await click('GLSS:'); assert.equal(value('hour'), 14); assert.equal(value('minut'), 45); }
  }
  await setup("university['semester_week'] = 0 & university['exam_week'] = 1 & $university['elective_semester_1_1'] = 'Art 101'");
  await exec("gs 'mod_glss_uni_electives_functions', 'credit_elective'");
  assert.equal(keyed('uni_period', 'third'), 0);
});
test('exam automation marks completion without changing a failing grade', async () => {
  await setup("week = 4 & university['semester_week'] = 0 & university['exam_week'] = 1 & class['uni_nursing_semester_1_patient care 101_grade'] = 30");
  await exec("gs 'mod_glss_uni_functions', 'credit_exam'");
  assert.equal(keyed('class', 'uni_nursing_semester_1_patient care 101_exam_done'), 1);
  assert.equal(keyed('class', 'uni_nursing_semester_1_patient care 101_grade'), 30);
});
test('completed exams still need a grade strictly above forty to pass', async () => {
  for (const [grade, passed] of [[40,0],[41,1]]) {
    await setup(`week = 1 & university['semester_week'] = 0 & university['exam_week'] = 2 & $class_list_institution[0] = 'uni_nursing_semester_1' & $class_list_name[0] = 'patient care 101' & class['uni_nursing_semester_1_patient care 101_grade'] = ${grade} & class['uni_nursing_semester_1_patient care 101_exam_done'] = 1`);
    await exec("gs 'uni_lessons', 'cikl'");
    assert.equal(keyed('university', 'semester_passed'), passed);
    assert.equal(keyed('university', 'expelled'), 1 - passed);
  }
});

for (const [label, content] of [['source', source], ['compiled', binary]]) {
  for (const [name, body] of tests) {
    errors = [];
    await api.openGame(content);
    assert.deepEqual(errors, []);
    await body();
    console.log(`${label}: ${name}`);
  }
}
console.log(`${tests.length * 2} regression cases passed`);
