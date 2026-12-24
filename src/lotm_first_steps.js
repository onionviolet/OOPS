// What a new Tingen clerk can do first. Reads the workroom's own view (book_world_lotm_host.js) and stores nothing, so
// each step names a control that exists, and a rule that shuts the control moves the guide on with it.
import {formatDuration} from './number_format.js';
import {verbOf} from './ui/action_verbs.js';

// What each first dose is for, in the words of its own path. A path without a line is named by its command.
const DOSES = [
    [/accept_allocation$/, 'the Seer dose teaches you to read signs for clients'],
    [/accept_allocation_cc$/, 'the Corpse Collector dose sets you to work among the dead'],
];
const short = label => label.split(' · ')[0].split(' (')[0].replace(/ and read the terms$/, '').trim();
const price = label => label.split(' · ').slice(1).join(' · ').replace(/ \([^)]*\)/g, '');
const doseName = label => /([A-Z]\w+ )+dose/.exec(label.replace(/^(Hold|Drink|Take) /, ''))?.[0] || 'dose';
const inTown = v => !!v?.enrolled && !v.resident && Array.isArray(v.actions);
const WHERE = 'In the Tingen workroom, ';

function restStep(v, lead) {
    const {reserve, capacity} = v.energy, sleep = v.actions.find(a => a.id === 'book.lotm.sleep');
    const how = `Spirituality ${reserve} of ${capacity}. ${lead} Sleep takes ${formatDuration(sleep?.duration || 120)} and brings it back.`;
    if (sleep?.eligible) return {id: 'sleep', control: sleep.id, line: 'Sleep at your lodging.', how};
    const walk = v.moves.find(m => m.id === 'lotm.move.lodging' && m.eligible);
    return walk ? {id: 'sleep', control: walk.id, line: 'Sleep at your lodging.', how: `${how} It is a ${walk.minutes} min walk.`} : null;
}

function actingStep(v) {
    const acts = (v.actingGuidance || []).filter(a => !a.completed);
    if (!acts.length) return null;
    const acting = v.path.crossings.find(c => c.id === 'acting'), tally = `This settles the potion: ${acting.have} of ${acting.need} done.`;
    const now = acts.find(a => a.visible && a.eligible);
    if (now) return {id: 'act', control: now.id, line: `${short(now.label)}.`, how: `${tally} ${[now.duration ? formatDuration(now.duration) : '', price(now.label).replace(/,? ?\d+ min$/, '')].filter(Boolean).join(', ')}.`.replace(/ \.$/, '')};
    if (v.energy && (v.energy.reserve < 1 || v.energy.strain >= v.energy.limit)) {
        const rest = restStep(v, v.energy.reserve < 1 ? 'Each reading needs 1.' : 'You are too strained to go on.');
        if (rest) return rest;
    }
    for (const a of acts.filter(a => !a.here)) {
        const walk = v.moves.find(m => m.id === a.moveId && m.eligible);
        if (walk) return {id: 'act', control: walk.id, line: `Go back to ${walk.to}.`, how: `${short(a.label)} there. ${tally}`};
    }
    const shut = acts.find(a => a.visible);
    return shut ? {id: 'act', control: shut.id, line: `${short(shut.label)}.`, how: shut.reasons.join(' ')} : null;
}

/** The one thing to do next, or null: {id, line, how, control}. `control` is the panel's own data-lotm id. */
export function lotmNextStep(v) {
    if (!inTown(v)) return null;
    const open = re => v.actions.find(a => a.eligible && re.test(a.id));
    if (v.sleeping) return {id: 'busy', line: 'You are asleep.', how: 'You wake when it is done.'};
    // Somebody at the cold room door can't wait for the work to finish, and the choices sit far down the page.
    const door = v.merit?.bram;
    if (door) return {id: 'door', control: door.choices[0].id, line: 'Bram Coyle is at the cold room door.', how: 'You can let him in, clean his lamp or leave him to it. He goes home when the day ends.'};
    const job = v.jobs?.[0];
    if (job) return {id: 'busy', line: `${short(job.label)}.`, how: `Under way. ${formatDuration(job.left)} left.`};
    const report = open(/\.report_in/);
    if (report) return {id: 'report', control: report.id, line: `${short(report.label)}.`, how: `${WHERE}choose "${short(report.label)}". You hear the terms: a potion that changes you, or a clerk's paid work.`};
    const sign = open(/\.sign_contract$/);
    if (sign) return {id: 'sign', control: sign.id, line: `${short(sign.label).split(':')[0]}.`, how: `${short(sign.label).split(': ')[1]}. It brings no potion.`};
    const drink = open(/\.ingest/);
    if (drink) return {id: 'drink', control: drink.id, line: `Drink the ${doseName(drink.label)}${/\.ingest$/.test(drink.id) ? ', or decline it' : ''}.`, how: 'Drinking can\'t be undone. It disturbs your senses at first, and your supervisor sees you through.' + (/\.ingest$/.test(drink.id) ? ' Declining costs nothing.' : '')};
    // The panel offers a dose only where it can be drunk, so elsewhere the path says one is held.
    const held = v.path?.crossings.find(c => c.type === 'ingest' && c.met), back = v.moves.find(m => m.id === 'lotm.move.workroom' && m.eligible);
    if (held && back) return {id: 'drink', control: back.id, line: `Go back to the workroom and drink the ${doseName(held.label)}.`,
        how: `It is a ${back.minutes} min walk. Your supervisor has to be there. Drinking can't be undone.`};
    const lesson = open(/\.lesson$/);
    if (lesson) return {id: 'lesson', control: lesson.id, line: 'Take the control lesson.', how: `${formatDuration(lesson.duration)}, 1 spirituality. It teaches you to use the sight, and then clients can come to you.`};
    const acting = actingStep(v);
    if (acting) return acting;
    const declined = (v.records || []).some(r => r.id === 'book.lotm.declined');
    const offers = v.actions.filter(a => a.eligible && /\.accept_allocation/.test(a.id));
    if (offers.length && !declined) {
        const words = offers.map(a => DOSES.find(([re]) => re.test(a.id))?.[1] || short(a.label).toLowerCase());
        const said = words.join('; '), paid = 'or decline and live by paid clerk\'s work';
        return {id: 'choose', control: offers[0].id, line: 'Choose: take a potion, or stay an ordinary clerk.',
            how: `${said[0].toUpperCase()}${said.slice(1)}; ${paid}. You get one path for life. Accepting a dose doesn't commit you until you drink it.`};
    }
    const later = open(/\.(request_assessment|request_prescreen|request_exam)/);
    if (later) return {id: 'assess', control: later.id, line: `${short(later.label)}.`, how: 'The potion has settled. This is the way to the next one.'};
    const errand = open(/\.errand_/);
    if (errand && declined) return {id: 'work', control: errand.id, line: `${short(errand.label)}.`, how: `${price(errand.label)}.${offers.length ? ' If you change your mind, the dose is still on offer.' : ''}`};
    // The second potion settles by its own acts. The guide takes them in turn, so six of them aren't one act six times.
    const roles = !declined && v.path?.position >= 2 ? v.actions.filter(a => a.eligible && /\.act_clown/.test(a.id)) : [], tally = v.path?.crossings.find(c => c.type === 'digest');
    const role = roles[(tally?.have || 0) % (roles.length || 1)];
    if (role) return {id: 'act', control: role.id, line: `${short(role.label).split(':')[0]}.`, how: `${formatDuration(role.duration)}. Playing the clown settles the second potion, as readings settled the first${tally ? `: ${tally.have} of ${tally.need} done` : ''}.`};
    return v.goal ? magicianStep(v, errand) : v.beyonder || declined ? openDay(v, errand) : null;
}

const coins = n => n.toLocaleString('en-US');
/** A Clown's days: what the next dose still costs, what is in hand, and the best thing open right now. */
function magicianStep(v, errand) {
    const g = v.goal, on = id => v.actions.find(a => a.id === id && a.eligible), at = (id, control, line, how) => ({id, control, line, how});
    const docks = v.moves.find(m => m.id === 'lotm.move.docks' && m.eligible), home = v.moves.find(m => m.id === 'lotm.move.workroom' && m.eligible);
    const people = v.clients?.rows || [], open = c => c.actions.find(a => a.eligible), job = (v.merit?.missions || []).find(m => m.action?.eligible);
    const deciding = people.find(c => c.saw && open(c));
    if (deciding) return at('client', open(deciding).id, `Decide what to tell ${deciding.name}.`, `You saw: ${deciding.saw}`);
    const drink = on('book.lotm.drink_magician');
    if (drink) return at('drink', drink.id, 'Drink the Magician dose.', 'Drinking can\'t be undone.');
    if (g.brewing && g.ready) return home ? at('brew', home.id, 'Go back to the workroom and bottle the Magician dose.', `It is a ${home.minutes} min walk.`) : at('brew', 'book.lotm.bf_collect_fool_7', 'Bottle the Magician dose.', 'It has settled.');
    const offer = g.forMerit.find(p => g.merit >= p.merit && v.merit?.store.some(r => r.action?.id === p.buy && r.action.eligible));
    if (offer) return at('store', offer.buy, `Buy ${/^the /.test(offer.name) ? offer.name : offer.name.toLowerCase()} with your merit.`, `It costs ${offer.merit} of your ${g.merit} merit at the church store.`);
    const making = g.brewing || g.dose;
    if (!making && g.recipe && !g.forMerit.length && !g.forMoney.length) return home ? at('brew', home.id, 'Go back to the workroom and brew the Magician dose.', `It is a ${home.minutes} min walk.`) : at('brew', 'book.lotm.bf_start_fool_7', 'Brew the Magician dose.', 'You have the formula and everything that goes in it.');
    // The broker's shelf is known by now, so nobody walks there for something he hasn't got.
    const shelf = g.forMoney.filter(p => p.stock > 0), gone = g.forMoney.filter(p => !p.stock).map(p => p.name.toLowerCase());
    const total = shelf.reduce((n, p) => n + p.pence, 0), buying = !making && !g.forMerit.length && shelf.length > 0 && g.money >= total;
    if (buying && g.broker) return at('buy', `book.lotm.bf_ing_${shelf[0].slug}`, `Buy ${shelf[0].name.toLowerCase()} from the broker.`, `${coins(shelf[0].pence)} pence. ${shelf.length > 1 ? `Then ${shelf.slice(1).map(p => p.name.toLowerCase()).join(', ')}: ${coins(total)} pence in all.` : 'It\'s the last thing the dose needs from him.'} You have ${coins(g.money)}.`);
    if (buying && docks) return at('buy', docks.id, 'Walk to the docks and buy what the Magician dose still needs.', `${shelf.map(p => p.name).join(', ')}: ${coins(total)} pence at the broker's. You have ${coins(g.money)}.`);
    // Still saving. Merit first by what it costs, then pence, then what today still offers.
    const merit = g.forMerit[0], line = g.dose ? 'You hold the Magician dose. The day is yours until you drink it.' : g.brewing ? 'The Magician dose is settling. The day is yours.' : merit ? `Save for the Magician dose: ${merit.name} next.` : 'Save for the rest of the Magician dose.';
    const need = making ? '' : [merit && `${merit.name[0].toUpperCase()}${merit.name.slice(1)} costs ${merit.merit} merit, and you have ${g.merit}.`, g.forMoney.length && `${merit ? 'What the store can\'t sell you' : 'What\'s left'} costs ${coins(g.pence)} pence from the broker at the docks, and you have ${coins(g.money)}.`, gone.length && `The broker has no ${gone.join(' or ')} to sell.`].filter(Boolean).join(' ');
    const waiting = people.find(open), tired = people.length && !waiting && v.energy?.reserve < 1;
    const today = [waiting && {id: open(waiting).id, words: `${people.filter(open).map(c => c.name).join(' and ')} ${people.filter(open).length > 1 ? 'are' : 'is'} at your desk`},
        job && {id: job.action.id, words: `${short(job.action.label).replace(/^[A-Z]/, x => x.toLowerCase())} for ${job.pay} merit`},
        errand && {id: errand.id, words: `an errand for ${price(errand.label).split(',')[0]}`}].filter(Boolean);
    if (tired) { const rest = restStep(v, `${people[0].name} is waiting, and a reading needs 1.`); if (rest) return {...rest, how: `${need} ${rest.how}`.trim()}; }
    if (!today.length && home) today.push({id: home.id, words: `the workroom is ${formatDuration(home.minutes)} away`});
    return {id: 'save', ...(today.length ? {control: today[0].id} : {}), line, how: [need, today.length ? `Today: ${today.map(t => t.words).join('; ')}.` : 'Nothing more pays today.'].filter(Boolean).join(' ')};
}

// No set step is left, so say so and name one thing worth doing.
function openDay(v, errand) {
    // Money first: the church store sells nothing for this life's own path, so merit is only a fallback and says what it buys.
    const job = !errand && (v.merit?.missions || []).find(m => m.action?.eligible);
    const paid = errand ? {id: errand.id, label: short(errand.label), pay: `${price(errand.label)}.`}
        : job ? {id: job.action.id, label: short(job.action.label), pay: `${formatDuration(job.minutes)}, earns ${job.pay} merit. Merit buys a few goods of another path from the church store.`} : null;
    const walks = v.moves.filter(m => m.eligible).map(m => `${m.to} is ${formatDuration(m.minutes)} away`);
    if (!paid && !walks.length) return null;
    // A path that goes on names its next potion and what is still missing, so there is something to work toward.
    const path = !v.path?.capped && v.beyonder ? v.path : null, need = path?.next && path.crossings.find(c => !c.met);
    return {id: 'open', ...(paid ? {control: paid.id} : {}), line: need ? `Work toward the ${need.type === 'ingest' ? doseName(need.label) : 'next dose'}, or take the day as it comes.` : 'No set goal from here. The day is yours.',
        how: [need && (need.type === 'ingest' ? 'The last potion has settled. The next dose has to be brewed: Brewing bench in the workroom shows what goes in it.' : `Still to do: ${need.label.toLowerCase()}, ${need.have} of ${need.need}.`), paid && `Paid work: ${paid.label}. ${paid.pay}`, walks.length && `${walks.join('; ')}.`].filter(Boolean).join(' ')};
}

/** Ready rows (ready_rows.js) for the page the life opens on. Each row opens its control; none of them acts by itself. */
export function lotmFirstRows(v, {open} = {}) {
    if (!inTown(v)) return [];
    const row = (a, detail, verb) => {
        const gap = a.reasons?.[0] || '', near = !a.eligible && a.reasons?.length === 1 && /insufficient|too low/i.test(gap);
        return {id: a.id, label: short(a.label), verb: verb || verbOf(a), state: a.eligible ? 'ready' : near ? 'near' : 'rest', ...(gap ? {gap} : {}), detail, open: () => open?.(a.id)};
    };
    // Before the report nothing else opens, so the page says what the report is for.
    const waiting = v.actions.some(a => a.eligible && /\.report_in/.test(a.id));
    const rows = v.actions.map(a => row(a, price(a.label) || (a.duration ? formatDuration(a.duration) : 'At once'), /\.errand_/.test(a.id) ? 'work' : null));
    for (const m of v.merit?.missions || []) if (m.action?.visible) {
        const job = row(m.action, `${formatDuration(m.minutes)} · earns ${m.pay} merit`, 'work');
        rows.push(waiting ? {...job, state: 'near', gap: 'Report in first.'} : job);
    }
    // One row a person, whatever the question. The answers themselves only make sense at the desk.
    for (const c of v.clients?.rows || []) {
        const a = c.actions.find(x => x.eligible) || c.actions[0];
        rows.push({...row(a, c.back ? 'Came back about a reading' : c.saw ? 'Waiting for your answer' : 'Here for a reading', 'talk'), label: `See ${c.name}`});
    }
    if (waiting) for (const m of v.moves) rows.push({id: m.id, label: short(m.label), verb: 'travel', state: 'near', gap: 'Report in first.', detail: formatDuration(m.minutes), open: () => open?.(m.id)});
    // The guided step, then the life's own choices, then paid work, then the bench.
    const first = lotmNextStep(v)?.control, rank = r => r.id === first ? 0 : /\.(accept_|decline|ingest|lesson|act_)/.test(r.id) ? 1 : r.verb === 'work' ? 2 : 3;
    return rows.sort((a, b) => rank(a) - rank(b));
}
