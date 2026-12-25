// Two players stayed up for the herb bed on the wrong night. Hesk and a search now name the night.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fieldView, lunarWindow} from '../src/absorb_p23/field_familiarity/index.js';
import {localLifeAction, localLifeView, normalizeLocalLife} from '../src/absorb_c2/local_life.js';

const at = (day, hour = 0, minute = 0) => ({year: 999, month: 4, day, hour, minute, day_count: day});
const bed = (calendar, raw) => fieldView(raw, {worldId: 'base.frontier', location: 'Village', alive: true, idle: true, knownSite: true, clock: 0, calendar});
const village = (calendar, herbBed) => ({worldId: 'base.frontier', location: 'Village', alive: true, idle: true, day: calendar.day_count, clock: calendar.hour * 60, calendarMinute: calendar.hour * 60, money: 0, perception: 0, herbBed});

test('Old Hesk says the bed opens at the new moon, in his own words', () => {
    const line = readFileSync(new URL('../src/data/dialogues.js', import.meta.url), 'utf8').match(/"p23 moon bed": new Textline\((.*)\)/)[1];
    assert.match(line, /Ask about the moonlit herb bed/, 'the bed keeps its name');
    assert.match(line, /new moon/i);
    assert.match(line, /midnight/);
    assert.match(line, /four/, 'and when it is too late');
});

test('on a wrong night the bed gives the wait the game already works out', () => {
    const night = at(2, 2, 4), w = lunarWindow(night);
    assert.equal(w.open, false);
    assert.match(bed(night).summary, /^The herb bed opens in 12 days 21 h.*, at the new moon, from midnight to 04:00\.$/);
    const open = at(w.next.day_count);
    assert.equal(lunarWindow(open).open, true);
    assert.match(bed(open).summary, /open until 04:00/);
});

test('looking around says so too, once Hesk has told you of the bed', () => {
    const night = at(2, 2, 4), words = bed(night).summary, fresh = normalizeLocalLife(undefined);
    const told = localLifeAction(fresh, village(night, {open: false, words}), 'look');
    assert.ok(told.messages.join(' ').includes(words));
    assert.ok(!/herb bed/i.test(localLifeAction(fresh, village(night, null), 'look').messages.join(' ')), 'and says nothing of a bed you have not heard of');
    const done = structuredClone(fresh); done.searches.Village.found = true;
    assert.equal(localLifeView(done, village(night, {open: false, words})).summary, `Nothing left to find here. ${words}`);
    assert.equal(localLifeView(done, village(night, null)).summary, 'Nothing left to find here.');
});

test('on the right night, looking around points to where the bed is searched', () => {
    const night = at(lunarWindow(at(2)).next.day_count, 1), words = bed(night).summary;
    const text = localLifeAction(undefined, village(night, {open: true, words}), 'look').messages.join(' ');
    assert.match(text, /open until 04:00\. Search it under Village practice\./);
});
