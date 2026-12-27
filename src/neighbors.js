// The Village neighbors' lives. The world is derived from three saved facts: the
// day this life started watching, the choices the player made and the day each
// was made. Nothing ticks: a month away, one jump or a thousand single steps give
// the same village. Pure; the host applies the returned native changes.
import {moneyText} from './reveal_chain.js';
import {natural} from './basics.js';
import {counted} from './ui/cost_chips.js';
import {NEIGHBORS, CHAPTERS, RUNNER_PARCEL, REGARD_BANDS, FRIEND_REGARD} from './neighbors_content.js';

export const TAIL_REST = 5;      // days of ordinary life between the later, smaller troubles
export const HELP_REPUTATION = 1;
// A save first seen this late has not been watching since day 1; its village starts today.
const FRESH_DAYS = 3;
const EVENING_STARTS = 18 * 60;
const EVENING_WORDS = 'Starts in the evening, from 18:00.';
const PEOPLE = new Map(NEIGHBORS.map(p => [p.id, p]));
const ORDER = [...PEOPLE.keys(), 'runner'];
const own = (table, key) => Object.hasOwn(table, key) ? table[key] : undefined;

export function startNeighbors(day) {
    const since = day <= FRESH_DAYS ? 1 : day;
    return {schema: 1, since, told: day, acts: [], work: null, lessons: {}};
}

export function normalizeNeighbors(raw) {
    const bad = what => new Error(`Invalid saved Village neighbors: ${what}.`);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.schema !== 1) throw bad('container');
    if (!natural(raw.since) || raw.since < 1 || !natural(raw.told)) throw bad('days');
    if (!Array.isArray(raw.acts)) throw bad('choices');
    const acts = raw.acts.map(a => {
        if (!a || !natural(a.d) || typeof a.t !== 'string' || typeof a.c !== 'string') throw bad('choice');
        if (a.t === 'favor') {
            if (!PEOPLE.has(a.c) || !natural(a.gain)) throw bad('favor');
            return {d:a.d, t:a.t, c:a.c, gain:a.gain};
        }
        return {d: a.d, t: a.t, c: a.c};
    });
    const w = raw.work;
    if (w != null && (typeof w.t !== 'string' || typeof w.c !== 'string' || !(Number.isFinite(w.minutes) && w.minutes >= 0))) throw bad('work');
    const lessons = {};
    for (const [who, day] of Object.entries(raw.lessons || {})) {
        if (!PEOPLE.has(who) || !natural(day)) throw bad('lesson');
        lessons[who] = day;
    }
    return {schema: 1, since: raw.since, told: raw.told, acts, work: w ? {t: w.t, c: w.c, minutes: w.minutes} : null, lessons};
}

// ---- derivation ----------------------------------------------------------------

// A dated favor outside a chapter changes regard from that day onward only.
export function recordNeighborFavor(raw, day, {who, amount}) {
    const state = normalizeNeighbors(raw ?? startNeighbors(day));
    state.acts.push({d:day, t:'favor', c:who, gain:amount});
    return state;
}

function simulate(since, acts, day) {
    const regard = {}, until = {}, open = {}, pending = {}, tails = {}, news = [];
    let parcelClaimed = false, runnerSeen = false;
    for (const p of NEIGHBORS) pending[p.id] = {id: p.first, opens: since + p.start};
    const byDay = new Map();
    for (const a of acts) { if (!byDay.has(a.d)) byDay.set(a.d, []); byDay.get(a.d).push(a); }

    const flagOn = (name, d) => until[name] !== undefined && until[name] >= d;
    const holds = (test, d) => !test ||
        (test.flag !== undefined ? flagOn(test.flag, d) : true) &&
        (test.not !== undefined ? !flagOn(test.not, d) : true) &&
        (test.regard ? (regard[test.regard[0]] || 0) >= test.regard[1] : true);

    function settle(who, chapter, outcome, {d, mine, text}) {
        news.push({day: d, who, text, mine, chapter: chapter.id});
        if (outcome.gain) regard[who] = (regard[who] || 0) + outcome.gain;
        for (const [other, n] of Object.entries(outcome.also || {})) if (n) regard[other] = (regard[other] || 0) + n;
        for (const [name, length] of Object.entries(outcome.flags || {})) until[name] = Math.max(until[name] ?? 0, d + length - 1);
        delete open[who];
        if (who === 'runner') return;
        if (outcome.next) pending[who] = {id: outcome.next, opens: d + 1};
        else {
            const tail = PEOPLE.get(who).tail, n = tails[who] || 0;
            tails[who] = n + 1;
            pending[who] = {id: tail[n % tail.length], opens: d + TAIL_REST};
        }
    }

    for (let d = since; d <= day; d++) {
        for (const who of ORDER) {
            const next = pending[who];
            if (next && next.opens <= d) {
                open[who] = {id: next.id, opened: d, deadline: d + CHAPTERS[next.id].days - 1};
                delete pending[who];
                if (CHAPTERS[next.id].arrives) news.push({day: d, who, text: CHAPTERS[next.id].arrives, mine: false, chapter: next.id, arrives: true});
            }
        }
        for (const act of byDay.get(d) || []) {
            if (act.t === 'favor') {
                regard[act.c] = (regard[act.c] || 0) + act.gain;
                continue;
            }
            if (act.t === 'runner') {
                const id = `runner.${act.c}`;
                // One runner per life: later visitors are ordinary ones, so nothing repeats or piles up.
                if (!runnerSeen && own(CHAPTERS, id)) { open.runner = {id, opened: d, deadline: d + CHAPTERS[id].days - 1}; runnerSeen = true; }
                continue;
            }
            if (act.t === 'parcel') { parcelClaimed = true; delete until.runnerParcel; continue; }
            const chapter = own(CHAPTERS, act.t);
            if (!chapter || open[chapter.who]?.id !== act.t) continue; // content changed or the moment passed
            const option = chapter.help.find(o => o.id === act.c);
            if (option) settle(chapter.who, {...chapter, id: act.t}, option, {d, mine: true, text: option.you});
        }
        if (d === day) break; // today is still open: help counts until the day turns
        for (const who of ORDER) {
            const now = open[who];
            if (!now || now.deadline > d) continue;
            const chapter = CHAPTERS[now.id];
            const rule = chapter.alone.find(r => holds(r.if, d));
            settle(who, {...chapter, id: now.id}, rule, {d: d + 1, mine: false, text: rule.news});
        }
    }
    const flags = {};
    for (const name of Object.keys(until)) if (flagOn(name, day)) flags[name] = true;
    for (const who of Object.keys(open)) open[who] = {...open[who], left: open[who].deadline - day + 1};
    return {day, regard, flags, open, pending, news, parcel: !!flags.runnerParcel && !parcelClaimed};
}

let memo = null;
export function neighborWorld(state, day) {
    const key = `${state.since}|${day}|${JSON.stringify(state.acts)}`;
    if (memo?.key !== key) memo = {key, world: simulate(state.since, state.acts, Math.max(state.since, day))};
    return memo.world;
}

export const regardWords = (value, plural = false) => REGARD_BANDS.reduce((band, next) => value >= next[0] ? next : band)[plural ? 2 : 1];

// ---- what the player can do ----------------------------------------------------

/** Which carried stacks a gift takes: the least valuable first, so nobody hands over a fine pelt by accident. */
export function giftLots(lots, count) {
    const taken = [];
    for (const lot of [...lots].sort((a, b) => a.value - b.value || (a.key < b.key ? -1 : 1))) {
        if (count <= 0) break;
        const n = Math.min(lot.count, count);
        if (n > 0) { taken.push({key: lot.key, count: n, value: lot.value}); count -= n; }
    }
    return count > 0 ? null : taken;
}

const nothing = () => ({money: 0, items: [], skillXp: {}, reputation: {}});
const addXp = (native, table) => { for (const [skill, n] of Object.entries(table || {})) native.skillXp[skill] = (native.skillXp[skill] || 0) + n; };

/** What a chapter offers in this village: nothing retired, and nothing that rests on something that never happened. */
const offered = (chapter, world) => chapter.help.filter(o => !o.retired && (!o.if || world.flags[o.if.flag]));

/** Hours given to a neighbor are not hours at the bench. Gifts, coins and lessons take none, so they stay open. */
export const HANDS_MAKING = 'Finish or stop what you are making first.';

/** Why an option cannot be taken now, in the player's words; '' when it can. */
export function whyNot(option, state, world, c) {
    if (c.location !== 'Village') return 'Go to the Village to help with this.';
    if (option.evening && natural(c.calendarMinute)) {
        const minute = c.calendarMinute % 1440;
        if (minute < EVENING_STARTS) return EVENING_WORDS;
        // On the trouble's last day, work that runs past midnight would be lost.
        if (world.open[c.who]?.left <= 1 && minute + option.work > 1440) return 'Too late to start tonight.';
    }
    if (option.regard !== undefined && (world.regard[c.who] || 0) < option.regard) return 'They do not know you well enough yet.';
    if (option.skill && !((c.level?.(option.skill[0]) ?? 0) >= option.skill[1])) return `Needs ${option.skill[0]} ${option.skill[1]}.`;
    if (option.coins && !(c.money >= option.coins)) return `Costs ${moneyText(option.coins)}; you have ${moneyText(c.money || 0)}.`;
    for (const [id, n] of option.items || []) {
        const have = c.have?.(id) ?? 0;
        if (have < n) return `Costs ${counted(n, id)}; you have ${have}.`;
    }
    if (option.work && state.work) return 'You are already lending a hand elsewhere.';
    if (option.work && c.making) return HANDS_MAKING;
    return '';
}

/** Said on every button here while the hands are busy with other work: reading stays open, doing waits. */
export const HANDS_BUSY = 'Finish or stop your current work first.';

export function neighborAction(raw, c, id) {
    const state = structuredClone(raw), native = nothing(), messages = [];
    const done = () => ({ok: true, state, native, messages});
    const fail = message => ({ok: false, state: raw, native: nothing(), messages: [message]});
    const world = neighborWorld(state, c.day);
    const [verb, target, choice] = String(id).split(':');
    if (c.idle === false) return fail(HANDS_BUSY);
    if (verb === 'stop') {
        if (!state.work) return fail('You are not lending a hand just now.');
        state.work = null;
        messages.push('You set the job down. Starting it again begins from the top.');
        return done();
    }
    if (c.location !== 'Village') return fail('Go to the Village to do that.');
    if (verb === 'claim') {
        if (!world.parcel) return fail('Hesk is not holding anything for you.');
        state.acts.push({d: c.day, t: 'parcel', c: 'claim'});
        for (const [item_id, count] of RUNNER_PARCEL) native.items.push({item_id, count});
        messages.push('Hesk hands over Corrie’s parcel: two golmoon leaves and a heel of bread.');
        return done();
    }
    if (verb === 'lesson') {
        const person = PEOPLE.get(target);
        if (!person || (world.regard[target] || 0) < FRIEND_REGARD) return fail('That is something a friend gets.');
        if (state.lessons[target] === c.day) return fail('You have had today’s lesson. Come back tomorrow.');
        state.lessons[target] = c.day;
        addXp(native, {[person.lesson.skill]: person.lesson.xp});
        messages.push(person.lesson.line);
        return done();
    }
    if (verb !== 'help') return fail('Nobody asked for that.');
    const chapter = own(CHAPTERS, target), option = chapter && offered(chapter, world).find(o => o.id === choice);
    if (!option || world.open[chapter.who]?.id !== target) return fail('That moment has passed.');
    const why = whyNot(option, state, world, {...c, who: chapter.who});
    if (why) return fail(why);
    for (const [item_id, count] of option.items || []) native.items.push({item_id, count, spend: true});
    native.money -= option.coins || 0;
    if (option.work) {
        state.work = {t: target, c: choice, minutes: 0};
        messages.push(option.begin || 'You roll up your sleeves. Stay in the Village while the work gets done.');
        return done();
    }
    state.acts.push({d: c.day, t: target, c: choice});
    addXp(native, option.xp);
    native.reputation.Village = HELP_REPUTATION;
    messages.push(option.you);
    return done();
}

/** The calendar day `ago` minutes before this frame. */
const dayBefore = (c, ago) => natural(c.calendarMinute)
    ? c.day - (Math.floor(c.calendarMinute / 1440) - Math.floor((c.calendarMinute - ago) / 1440)) : c.day;
/** What the return list tells: nothing the player did, and not the parcel, which has a card with the same words. */
export const awayNews = world => world.news.filter(n => !n.mine && n.chapter !== 'runner.fed');

/** The newest thing a deed of the player's own came to, today or yesterday: {key, text}, or null. Older ones stay under their person. */
export function latestDeed(state, day) {
    const news = neighborWorld(state, day).news.filter(n => n.mine).at(-1);
    return news && day - news.day <= 1 ? {key: `${news.day}|${news.who}|${news.chapter}`, text: news.text} : null;
}

// The log says who and what; the digest and the Village folk group tell how it went.
function headline(news) {
    if (news.arrives) return news.text;
    if (news.who === 'runner') return 'word has come back about Corrie, the supply runner.';
    const title = CHAPTERS[news.chapter].title;
    return `${PEOPLE.get(news.who).name} managed without you: ${title[0].toLowerCase()}${title.slice(1)}.`;
}

/** Time passing: work done in person, and news the player is in the Village to hear. */
export function neighborAdvance(raw, c, delta) {
    const state = structuredClone(raw), native = nothing(), messages = [];
    const inVillage = c.location === 'Village' && c.alive === true;
    if (state.work) {
        const chapter = own(CHAPTERS, state.work.t), option = chapter?.help.find(o => o.id === state.work.c);
        const working = delta > 0 && inVillage && c.idle === true && !c.making;
        // A long step can finish the job days before it ends: date it to when the work was done.
        const spare = working && option ? state.work.minutes + delta - option.work : -1;
        const day = spare >= 0 ? dayBefore(c, spare) : c.day;
        if (!option || neighborWorld(state, day).open[chapter.who]?.id !== state.work.t) {
            state.work = null;
            messages.push('The job you were helping with went ahead without you.');
        } else if (working) {
            state.work.minutes = Math.min(option.work, state.work.minutes + delta);
            if (state.work.minutes >= option.work) {
                state.acts.push({d: day, t: state.work.t, c: state.work.c});
                state.work = null;
                addXp(native, option.xp);
                native.reputation.Village = HELP_REPUTATION;
                messages.push(option.you);
            }
        }
    }
    if (inVillage && c.day > state.told) {
        const heard = neighborWorld(state, c.day).news.filter(n => !n.mine && n.day > state.told && n.day <= c.day);
        // A long absence is summed up by the return digest; the log keeps the latest few.
        for (const n of heard.slice(-3)) messages.push(`Village news: ${headline(n)}`);
        state.told = c.day;
    }
    return {state, native, messages};
}

// ---- the player's view ----------------------------------------------------------

const span = minutes => minutes >= 60 ? `${Math.round(minutes / 6) / 10} h` : `${Math.ceil(minutes)} min`;
const leftWords = left => left <= 1 ? 'today' : left === 2 ? 'today or tomorrow' : `${left} days`;
// Wend's lesson opens crafting and gathering. A life that was crafting before the lesson was needed still has the second to learn.
const lessonOf = c => c.crafts ? 'gather' : 'craft and gather';
function costWords(o, c) {
    const parts = [];
    if (o.work) parts.push(`${span(o.work)} of work`);
    if (o.coins) parts.push(moneyText(o.coins));
    for (const [id, n] of o.items || []) {
        parts.push(counted(n, id));
        const lots = c.lots?.(id), gift = lots && giftLots(lots, n);
        if (gift) parts.push(`worth ${moneyText(gift.reduce((sum, l) => sum + l.count * l.value, 0))}${lots.length > 1 ? ', the least valuable you carry' : ''}`);
    }
    if (o.note) parts.push(o.note);
    if (o.teaches && !c.taught) parts.push(`Wend will then teach you to ${lessonOf(c)}`);
    if (o.skill) parts.push(`needs ${o.skill[0]} ${o.skill[1]}`);
    return parts.join(' · ');
}

// The cost already stands on the line above, so the reason only says what you hold.
const sayOnce = (cost, reason) => {
    if (reason.toLowerCase() === `${cost}.`.toLowerCase()) return '';
    const price = reason.match(/^Costs (.*); you /)?.[1];
    return price && cost.split(' · ').includes(price) ? reason.replace(`Costs ${price}; you`, 'You') : reason;
};

/** What an item's own page says while Wend has a use for it and something to teach in return; '' the rest of the time. */
export function lessonOffer(state, c, id) {
    if (c.taught) return '';
    const world = neighborWorld(state, c.day), now = world.open.wend?.id, next = world.pending.wend?.id;
    const wanted = chapter => chapter && CHAPTERS[chapter].help.find(o => o.teaches && !o.retired && o.items?.some(([item]) => item === id));
    const later = now && CHAPTERS[now].help.map(o => wanted(o.next)).find(Boolean);
    const option = wanted(now) || wanted(next) || later;
    if (!option || now && !later && state.work?.t === now) return '';
    const n = option.items.find(([item]) => item === id)[1], these = n === 1 ? 'one of these' : `${n} of these`;
    const start = wanted(now) ? 'Wend could use' : wanted(next) ? 'From tomorrow, Wend could use' : `First help Wend with ${CHAPTERS[now].title.replace(/^The /, 'the ')}. Then he could use`;
    return `${start} ${these} ${option.use}. You won’t get ${n === 1 ? 'it' : 'them'} back, but he’ll teach you to ${lessonOf(c)}. In the Village, look under Village folk.`;
}

export function neighborView(state, c) {
    const world = neighborWorld(state, c.day);
    const people = NEIGHBORS.map(p => {
        const now = world.open[p.id], chapter = now && CHAPTERS[now.id], regard = world.regard[p.id] || 0;
        const working = state.work && chapter && state.work.t === now.id ? chapter.help.find(o => o.id === state.work.c) : null;
        return {
            id: p.id, name: p.name, role: p.role, regard, words: regardWords(regard, p.plural),
            trouble: chapter ? {
                id: now.id, title: chapter.title, doing: chapter.doing, left: now.left, leftWords: leftWords(now.left),
                working: working ? {label: working.label, minutes: state.work.minutes, need: working.work, words: `${span(working.work - state.work.minutes)} to go`} : null,
                options: offered(chapter, world).filter(o => o.regard === undefined || regard >= o.regard).map(o => {
                    const reason = whyNot(o, state, world, {...c, who: p.id});
                    return {id: `help:${now.id}:${o.id}`, label: o.label, cost: costWords(o, c), disabled: !!reason || !!working, reason: sayOnce(costWords(o, c), reason)};
                }),
            } : null,
            lesson: regard >= FRIEND_REGARD ? {
                id: `lesson:${p.id}`, label: `${p.lesson.label} (${p.lesson.skill})`,
                disabled: state.lessons[p.id] === c.day || c.location !== 'Village',
                reason: state.lessons[p.id] === c.day ? 'Taken today.' : c.location !== 'Village' ? 'In the Village.' : '',
            } : null,
            // His next job is already fixed for the morning after you help, so it can be said tonight.
            tomorrow: !chapter && world.pending[p.id]?.opens === c.day + 1 && state.acts.some(a => own(CHAPTERS, a.t)?.who === p.id),
            history: world.news.filter(n => n.who === p.id).slice(-3).reverse().map(n => ({day: n.day, ago: c.day - n.day, text: n.text, mine: n.mine})),
        };
    });
    const runner = world.news.filter(n => n.who === 'runner').at(-1);
    return {
        people,
        needing: people.filter(p => p.trouble && !p.trouble.working).length,
        working: people.find(p => p.trouble?.working)?.trouble.working ?? null,
        parcel: world.parcel ? {id: 'claim:parcel', label: 'Collect what Corrie left with Hesk', disabled: c.location !== 'Village', reason: c.location !== 'Village' ? 'In the Village.' : ''} : null,
        runner: runner && c.day - runner.day <= 3 ? runner.text : '',
    };
}

// What to be told of first: work that ends today, then work that wins Wend's lesson, then whatever ends soonest.
const teachesNow = id => !!id && CHAPTERS[id].help.some(o => o.teaches && !o.retired);
/** Work that wins Wend's lesson opens the day after his first job, so a life still waiting for it is told when it comes. */
function lessonAhead(state, c) {
    if (c.taught) return '';
    const world = neighborWorld(state, c.day), now = world.open.wend?.id, next = world.pending.wend;
    if (now) return !teachesNow(now) && CHAPTERS[now].help.some(o => teachesNow(o.next)) ? `Help him again tomorrow, and he’ll teach you to ${lessonOf(c)}.` : '';
    return next?.opens === c.day + 1 && teachesNow(next.id) ? `Help Wend tomorrow, and he’ll teach you to ${lessonOf(c)}.` : '';
}
const urgency = (p, taught) => p.trouble.left <= 1 ? 0 : !taught && teachesNow(p.trouble.id) ? 1 : 2;

/** The village's own next step for a life that has lent a hand; null before that. One of
 *  {working}, {job} that can be started now, {later} that opens this evening, or who has more {tomorrow} (nobody, on a quiet day). */
export function villageStep(state, c) {
    if (!state || !state.work && !state.acts.some(a => own(CHAPTERS, a.t))) return null;
    // Being at the bench changes what can start now, not who needs a hand.
    const view = neighborView(state, {...c, location: 'Village', making: false});
    const who = p => ({who: p.id, name: p.name, title: p.trouble.title, left: p.trouble.left});
    const busy = view.people.find(p => p.trouble?.working);
    if (busy) return {working: {...who(busy), label: busy.trouble.working.label, words: busy.trouble.working.words}};
    const ahead = lessonAhead(state, c);
    const open = view.people.filter(p => p.trouble).sort((a, b) => urgency(a, c.taught) - urgency(b, c.taught) || a.trouble.left - b.trouble.left);
    const job = open.find(p => p.trouble.options.some(o => !o.disabled));
    if (job) return {job: {...who(job), teaches: !c.taught && teachesNow(job.trouble.id)}, lesson: job.id === 'wend' || !view.people.some(p => p.id === 'wend' && p.trouble) ? ahead : ''};
    const later = open.find(p => p.trouble.options.some(o => EVENING_WORDS === o.reason));
    if (later) return {later: who(later), lesson: ahead};
    return {lesson: ahead, tomorrow: view.people.filter(p => p.tomorrow).map(p => ({who: p.id, name: p.name}))};
}

/** The same step in one sentence, for the card, and for Hesk when he is asked (he says "me" and "I"). */
export function villageWords(step, c, speaker = '') {
    const {working, job, later, tomorrow} = step, start = name => name[0].toUpperCase() + name.slice(1), title = t => t[0].toLowerCase() + t.slice(1);
    if (working) return `${working.label}: ${working.words}.`;
    if (job) return job.teaches ? `Help Wend, and he’ll teach you to ${lessonOf(c)}.` : `Lend ${job.who === speaker ? 'me' : job.name} a hand: ${title(job.title)}.`;
    if (later) return `${later.who === speaker ? 'I' : start(later.name)} could use a hand this evening: ${title(later.title)}.`;
    if (!tomorrow.length) return 'Nobody in the Village needs a hand today.';
    const names = [...tomorrow.filter(p => p.who !== speaker).map(p => p.name), ...(tomorrow.some(p => p.who === speaker) ? ['I'] : [])];
    return `${start(names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])} will have more for you tomorrow.`;
}

/** Has the player done something for Wend that makes him offer his lesson? Read from what is already saved, so older lives count too. */
export const helpWonLesson = state => !!state?.acts.some(a => own(CHAPTERS, a.t)?.help.find(o => o.id === a.c)?.teaches);

/** What the neighbors changed about ordinary Village life today. */
export function neighborFlags(state, day) {
    if (!state || !natural(day)) return {};
    const {flags} = neighborWorld(state, day);
    return {freshFlour: !!flags.freshFlour, harlHurt: !!flags.harlHurt, feast: !!flags.feast, wellShut: !!flags.wellShut};
}

export const recordRunner = (state, day, fed) => state.acts.some(a => a.t === 'runner') ? state
    : {...state, acts: [...state.acts, {d: day, t: 'runner', c: fed ? 'fed' : 'sent'}]};
