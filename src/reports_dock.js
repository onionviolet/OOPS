import {registerDomain} from './domain_registry.js';
import {todayDigest} from './today_strip.js';
import {minutesText, plural} from './reference_kit.js';
import {sayReason,clearReasonWithin} from './locked_control.js';
import {readPort, whenPortsReady} from './ui_ports.js';
import {neighborsDue, neighborsNeeding, openNeighbors, deedOutcome} from './neighbors_ui.js';

// COV11 / UR11: the Reports column is 500 px wide and held three lines for the first hour. Until the log
// has LOG_TAKES_OVER lines it also shows what to do next and what the day offers, then the log has the column
// to itself. It reads the Next step card and the Today reader; it owns no state and writes no report (RPT8).
export const LOG_TAKES_OVER = 8;
export const EMPTY_NOTE_UNTIL = 2;

// M2: the last lines of the log travel with the save, so a sitting opens on where the last one left off and not on
// an empty column. Plain text only, kept per world so one life never shows another's lines. A save without the
// slice loads as before (no earlier lines); nothing reads these lines but this column.
export const TAIL_LINES = 24;
export const tailOf = (lines, world) => { const kept = lines.map(l => String(l || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(-TAIL_LINES); return kept.length ? {world, lines: kept} : undefined; };
export const tailFor = (slice, world) => (slice && slice.world === world && Array.isArray(slice.lines) ? slice.lines.filter(l => typeof l === 'string').map(undoubled).slice(-TAIL_LINES) : []);
let restored = null, showEarlier = () => {};
// What the player has marked as read of their own deeds' outcomes. It travels with the tail, so it stays read.
let heard = '';
export const withHeard = (tail, key, world) => key ? {...(tail ?? {world, lines: []}), heard: key} : tail;
/** The outcome of the player's own last deed, while it is unread and no fight or welcome has the column. */
export const deedShown = ({deed, heard: key, fight, back}) => deed && deed.key !== key && !fight && !back ? deed.text : '';
const worldNow = () => {
    const world = readPort('expansion')?.actors?.player?.worldId;
    if(world) return world === 'base.frontier' ? 'native' : world;
    return typeof document === 'undefined' ? 'native' : document.documentElement.dataset.world || 'native';
};
// What the player read: the line as shown, without its buttons or the spoken-aloud copy.
// UIC189: a line keeps a full and a compact copy of its words; a page saved without layout (headless, a hidden tab) has no
// innerText and read both, so the tail held every line twice. The full copy is read when the line has one.
// A line's own words: its original span, or its text without buttons and without a "Next:" part (PS55, ui/next_steps.js).
// Blow-by-blow lines are not worth returning to: the tail keeps what was won, found, heard and lost.
const strikeText = /(?: hits you for | misses you\b| was hit(?: \[CRIT\])? for | evaded an attack|^You (?:hit|miss|crit|counterattacked|parried|blocked)\b|^Armor reduces )/;
export const isStrikeLine = (text, row) => row?.classList?.contains('message_combat') ? row.dataset.logKind !== 'hero_defeat' : strikeText.test(String(text || ''));
const readLine = n => { const next = n.querySelector?.('.report-next'); const whole = (n.innerText ?? n.textContent).replace(next ? (next.innerText || next.textContent) : '\u0000', ''); return [...n.querySelectorAll('button')].filter(b => !next?.contains(b)).reduce((text, b) => text.replace(b.innerText || b.textContent, ''), whole); };
// The tail is written on every save, many times a second while banked time plays, and innerText lays the page out
// to answer. A line is read once and again only if its text changes.
const lineCache = new WeakMap();
const visibleLine = n => {
    const own = n.querySelector?.('.log-original');
    if (own) return own.textContent;
    const raw = n.textContent, seen = lineCache.get(n);
    if (seen?.raw === raw) return seen.text;
    const text = readLine(n);
    lineCache.set(n, {raw, text});
    return text;
};
// A tail saved before that fix holds "XX" for X; it is shown, and saved again, once.
export const undoubled = line => { const t = String(line), h = t.length / 2; return t.length > 1 && Number.isInteger(h) && t.slice(0, h) === t.slice(h) ? t.slice(0, h) : t; };
// A place or day divider ("[ Home · 01/04/999 ]") is written afresh by every sitting, so it is not part of the tail:
// saving, reloading and saving again with nothing done leaves the save the same.
export const isDivider = text => /^\[ .* \]$/.test(String(text || '').replace(/\s+/g, ' ').trim());
const saveTail = () => {
    const stream = typeof document === 'undefined' ? null : document.getElementById('message_box_div');
    if(!stream) return undefined;
    // Local save and export acknowledge a completed write. Keep that feedback
    // visible here without evicting an event from the next save's history.
    const lines = [...stream.children].filter(n => !n.classList.contains('report-earlier-head') &&
            !n.hasAttribute('data-report-session-only') && n.dataset.logKind !== 'save_confirmation')
        .map(n => ({n, text: visibleLine(n)})).filter(({n, text}) => !isDivider(text) && !isStrikeLine(text, n)).map(({text}) => text);
    return withHeard(tailOf(lines, worldNow()), heard, worldNow());
};
function captureTail(envelope) {
    const tail = saveTail();
    if(tail) envelope.reports_dock = tail;
    else delete envelope.reports_dock;
}

// Stage a successful action's receipt with its gameplay state. The caller publishes the live
// log row after the write; a reload sees the staged copy through the ordinary Reports tail.
export function stageReportLine(plan, line) {
    const tail = saveTail();
    plan.nativePatch = {...plan.nativePatch, reports_dock: withHeard(tailOf([...(tail?.lines ?? []), line], worldNow()), heard, worldNow())};
}

// Pure: the rows the card shows, or none once the log has enough lines of its own.
// UIC146: where the place header already shows the date and hour, the card keeps only the day's note.
// "Wend, Old Hesk and 2 others": names before numbers.
export const whoNeeds = people => {
    const names = people.map((p, i) => i ? p.name.replace(/^The /, 'the ') : p.name), shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names;
    return `${shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0]} could use a hand.`;
};

// Below 1001px the page is one stack and its columns are not drawn. A return then heads the page itself, and afterwards the
// next step stays in its own card under the top strip, because Reports is several screens further down.
export function dockPlace({parity, back, fight, columns, notice}) {
    const stacked = columns && parity !== 'r3', away = !!back && !fight && columns && !notice;
    return {stacked, away, nextInDock: !stacked || away};
}

export function dockRows({logLines, next, today, headerHasClock = false, fight = null, leave = '', due = [], back = false, needing = []}) {
    // A step about this very fight stays: a place cleared over several visits has to show it is getting somewhere.
    if (fight) return [{kind: 'fight', text: fight}, ...(next?.here ? [{kind: 'progress', label: 'Next step', text: next.line, ...(leave ? {} : {hint: next.how})}] : []), ...(leave ? [{kind: 'leave', text: leave}] : [])];
    // The next step stays here once the log fills: sending it back under the top strip pushed every panel down (UR144).
    const rows = [];
    if (next) rows.push({kind: 'next', label: 'Next step', text: next.line, hint: next.how});
    // What will not wait stays beside the next step, log full or not.
    if (due.length) rows.push({kind: 'due', label: 'Ends today', text: due.map(d => `${d.name}, ${d.title[0].toLowerCase()}${d.title.slice(1)}`).join('; '), who: due[0].id});
    // Coming back reads people first, then the thing to do; the day's clock waits.
    if (back) {
        if (due.length) rows.unshift(rows.pop());
        else if (needing.length) rows.unshift({kind: 'due', text: whoNeeds(needing), who: needing[0].id});
        return rows;
    }
    if (logLines >= LOG_TAKES_OVER) return rows;
    if (today) {
        if (!headerHasClock) rows.push({kind: 'clock', label: 'Now', text: `${today.clock}${today.place ? ` at ${today.place}` : ''}${today.note ? ` · ${today.note}` : ''}`});
        else if (today.note) rows.push({kind: 'clock', label: 'Today', text: today.note});
        if (today.open.length) rows.push({kind: 'open', label: 'Open here', text: today.open.slice(0, 4).join(', ')});
        for (const row of (today.later || []).slice(0, 4)) rows.push({kind: 'later', label: row.name, text: row.detail});
        if (today.running.count) rows.push({kind: 'running', label: 'Running', text: `${plural(today.running.count, 'commitment')}${today.running.nextIn != null ? `, the next ends in ${minutesText(today.running.nextIn)}` : ''}`});
    }
    return rows;
}

function mount() {
    const log = document.getElementById('message_log_div'), stream = document.getElementById('message_box_div');
    if (!log || !stream || document.getElementById('reports_dock')) return;
    const card = document.createElement('section');
    card.id = 'reports_dock'; card.setAttribute('aria-label', 'Right now'); card.hidden = true;
    log.insertBefore(card, stream);
    // What the player's own deed came to is read before anything else here, and its line in the log below stays.
    const deed = document.createElement('section'), deedHead = document.createElement('strong'), deedText = document.createElement('p'), deedRead = document.createElement('button');
    deed.id = 'reports_deed'; deed.setAttribute('aria-labelledby', 'reports_deed_head'); deed.hidden = true;
    deedHead.id = 'reports_deed_head'; deedHead.textContent = 'What came of it'; deedHead.tabIndex = -1;
    deedRead.type = 'button'; deedRead.textContent = 'Mark as read'; deedRead.setAttribute('aria-label', 'Mark as read: what came of it');
    deed.append(deedHead, deedText, deedRead);
    log.insertBefore(deed, log.firstChild);
    let deedKey = '';
    deedRead.onclick = () => { heard = deedKey; render(); if (!log.hasAttribute('tabindex')) log.tabIndex = -1; log.focus({preventScroll: true}); };
    // M2: a log starts each sitting empty. Until it has a few lines of its own, one line under it says what it is for.
    const empty = document.createElement('p');
    empty.id = 'reports_empty'; empty.className = 'ui-empty-note';
    empty.textContent = 'Nothing has happened yet this sitting. What you do, find, win, lose and hear is written here as it happens, newest at the bottom.';
    log.insertBefore(empty, stream);
    // The log is its own section under the digest: a head row names it, so the first line is never cut against the digest's buttons
    // (density audit 2026-12-06 / decision sheet 2026-12-05, built on the recommended default). It shows once the log holds a line.
    const logHead = document.createElement('div');
    logHead.id = 'reports_log_head'; logHead.className = 'reports-log-head'; logHead.textContent = 'Earlier reports'; logHead.hidden = true;
    log.insertBefore(logHead, stream);
    showEarlier = () => {
        for (const old of stream.querySelectorAll('.report-earlier')) old.remove();
        const lines = tailFor(restored, worldNow());
        if (!lines.length) return;
        const head = document.createElement('div'); head.className = 'report-earlier report-earlier-head'; head.textContent = 'Earlier';
        stream.prepend(head, ...lines.map(text => { const line = document.createElement('div'); line.className = 'report-earlier'; line.textContent = text; return line; }));
        stream.scrollTop = stream.scrollHeight;
    };
    showEarlier();
    // On reload, the saved tail loads before the live world port is bound.
    whenPortsReady(showEarlier);
    // The unread return's own box at the head of the centre column; mounted only while the welcome is up.
    const returnPanel = document.createElement('div'); returnPanel.id = 'return_panel';
    let signature = '', watched = null;
    const render = () => {
        const nextCard = document.getElementById('next_step');
        // Two timers in a row left a finished step up for two seconds. The card's own change repaints it here.
        if (nextCard && nextCard !== watched) {
            watched = nextCard;
            new MutationObserver(render).observe(nextCard, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-here', 'data-read-in']});
        }
        const world = document.documentElement.dataset.world || 'native', village = world === 'native';
        // While a return is unread this card leads the column as the welcome; afterwards it follows the digest as "Right now".
        const since = document.getElementById('return_digest');
        const back = !!since && !since.hidden && since.dataset.unread === 'true';
        const fight = document.getElementById('main_content')?.dataset.fightReport;
        // An unread return heads the centre column as one short list: the next step, what waits, then the time to spend.
        // The set-aside notice, a fight, or a layout without that column leaves it in Reports.
        const centre = document.querySelector('#main_content [data-region="actions"]');
        const {stacked, away, nextInDock} = dockPlace({parity: document.getElementById('main_content')?.dataset.parity, back, fight, columns: !!centre, notice: !!document.getElementById('return_card')});
        const own = village && deedOutcome(), words = deedShown({deed: own, heard, fight, back: back && !away});
        deedKey = own ? own.key : '';
        if (deed.hidden === !!words) deed.hidden = !words;
        if (words && deedText.textContent !== words) deedText.textContent = words;
        const head = stacked ? centre.closest('.workspace-board') : centre;
        let panel = returnPanel.isConnected ? returnPanel : null;
        const held = document.activeElement;
        if (away && (since.parentElement !== returnPanel || (stacked ? returnPanel.nextElementSibling !== head : returnPanel.parentElement !== head))) {
            panel = returnPanel;
            panel.append(card, since); if (stacked) head.before(panel); else head.prepend(panel);
            if (held && panel.contains(held)) held.focus({preventScroll: true});
        } else if (!away && panel) {
            log.insertBefore(since, logHead); since.after(card); panel.remove();
            if (held && (since.contains(held) || card.contains(held))) held.focus({preventScroll: true});
        }
        // The panel keeps the text size the player chose for Reports.
        if (panel?.isConnected) { const size = getComputedStyle(log).fontSize; if (panel.style.fontSize !== size) panel.style.fontSize = size; }
        if (!away && since && back && since.previousElementSibling !== card) since.before(card);
        else if (since && !back && since.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_PRECEDING) since.after(card);
        // OPN8: after a crossing the old world's step shows nothing until the card's own timer catches up.
        const next = nextCard?.dataset.readIn === world && !nextCard.hidden ? {line: nextCard.querySelector('span')?.textContent || '', how: nextCard.querySelector('small')?.textContent || '', here: nextCard.dataset.here === 'true'} : null;
        let today = null; try { today = todayDigest(); } catch { today = null; }
        const fresh = stream.querySelectorAll(':scope > :not(.report-earlier)').length;
        empty.hidden = stream.children.length > EMPTY_NOTE_UNTIL;
        if (logHead.nextElementSibling !== stream) stream.before(logHead); // the digest section may be placed after the head: the head stays against the log
        logHead.hidden = !stream.querySelector(':scope > .message_common, :scope > .report-earlier:not(.report-earlier-head)');
        const needing = village && back ? neighborsNeeding() : [];
        const rows = dockRows({logLines: fresh, fight, leave: document.getElementById('main_content')?.dataset.fightLeave || '', next: nextInDock ? next : null, today, due: village ? neighborsDue() : [], back, needing, headerHasClock: !!document.querySelector('#game_status .scene-calendar')?.offsetParent || village && !!document.querySelector('#village_scene .scene-calendar')?.offsetParent});
        // The banner under the top strip moves here while a next step exists, so the frame below it never shifts.
        if (nextCard) nextCard.style.display = fight || rows.some(r => r.kind === 'next') ? 'none' : '';
        const hasNavigation = !!fight && !!stream.querySelector('[data-report-session-only]');
        if (!fight) delete log.dataset.fightNavigation;
        else if (!log.dataset.fightNavigation) log.dataset.fightNavigation = 'quiet';
        const heading = fight ? 'Combat' : back ? needing.length ? 'Welcome home' : 'Welcome back' : 'Right now';
        // One framed card at a time: the set-aside notice is read first, then the welcome follows "Got it".
        if (!fight && document.getElementById('return_card')) rows.length = 0;
        const key = JSON.stringify([heading, rows, hasNavigation, away]);
        if (key === signature) return;
        clearReasonWithin(card);
        signature = key; card.hidden = !rows.length; card.replaceChildren();
        const slot = since?.querySelector('.return-digest-due');
        slot?.replaceChildren();
        if (!rows.length) return;
        card.classList.toggle('is-welcome', back && !fight); card.setAttribute('aria-label', heading);
        if (!away) { const title = document.createElement('strong'); title.textContent = heading; card.append(title); }
        for (const row of rows) {
            const line = document.createElement('p'); line.dataset.dockRow = row.kind;
            const home = away && row.kind === 'due' && slot ? slot : card;
            if (home === slot) { const asking = document.createElement('strong'); asking.textContent = 'Asking for you'; slot.append(asking); }
            if (row.label) {
                const label = document.createElement('b'); label.textContent = away && row.kind === 'next' ? 'Next' : `${row.label}: `; line.append(label);
            }
            if (row.kind === 'next') { const words = document.createElement('span'); words.className = 'return-next-line'; words.textContent = row.text; line.append(words); }
            else line.append(row.text);
            if (row.hint) { const hint = document.createElement('small'); hint.textContent = row.hint; line.append(document.createElement('br'), hint); }
            home.append(line);
            if (row.kind === 'due') {
                const see = document.createElement('button'); see.type = 'button'; see.textContent = 'See what they need';
                see.onclick = () => { openNeighbors(row.who); welcomeOver(); };
                home.append(see);
            }
            if (row.kind === 'leave') {
                // The fight card owns the way out; this presses the same button.
                const out = document.querySelector('[data-fight-option="leave"]:not(:disabled)');
                if (out) { const go = document.createElement('button'); go.type = 'button'; go.textContent = 'Withdraw'; go.onclick = () => document.querySelector('[data-fight-option="leave"]:not(:disabled)')?.click(); card.append(go); }
            }
            if (row.kind === 'next') {
                const show = document.createElement('button'); show.type = 'button'; show.textContent = 'Show me';
                show.setAttribute('aria-label', `Show me: ${row.text}`);
                show.onclick = () => { nextCard?.querySelector('button')?.click(); const said = document.getElementById('ui_locked_reason'); if (said?.textContent) sayReason(show, said.textContent); welcomeOver(); };
                card.append(show);
            }
        }
        if (hasNavigation) {
            const toggle = document.createElement('button');
            toggle.type = 'button'; toggle.textContent = 'Show navigation notices';
            toggle.setAttribute('aria-pressed', String(log.dataset.fightNavigation === 'all'));
            toggle.onclick = () => {
                const show = log.dataset.fightNavigation !== 'all';
                log.dataset.fightNavigation = show ? 'all' : 'quiet';
                toggle.setAttribute('aria-pressed', String(show));
            };
            card.append(toggle);
        }
    };
    // Doing something in the centre or Here column ends the welcome (RPT6). Folds and the panel's own buttons do not.
    const welcomeOver = () => setTimeout(() => { document.getElementById('return_digest')?.dispatchEvent(new Event('return-acted')); render(); });
    document.addEventListener('click', event => {
        const at = event.target;
        if (!document.getElementById('return_panel') || !at?.closest || at.closest('#return_panel, summary')) return;
        // Only a press on something that acts: a blank spot or the place picture is not one.
        if (at.closest('button, a, input, select, [role="button"], .location_choices, .location_choice_dropdown, .activity_div') &&
            at.closest('#main_content [data-region="actions"], #main_content #current_focus')) welcomeOver();
    });
    render();
    setInterval(render, 1000);
    // AT25: a timer alone left the Now line stale after a 1440-minute step (timers are throttled in a hidden or
    // headless page). Any change to the log, or the page coming back into view, repaints at once.
    new MutationObserver(render).observe(stream, {childList: true});
    const root = document.getElementById('main_content');
    if (root) new MutationObserver(render).observe(root, {attributes: true, attributeFilter: ['data-fight-report', 'data-fight-leave']});
    // Save slices load before the workspace stamps the restored world's id.
    new MutationObserver(showEarlier).observe(document.documentElement, {attributes: true, attributeFilter: ['data-world']});
    document.addEventListener('visibilitychange', render);
}

registerDomain({id: 'reports_dock', deps: [], initialState: () => null, save: saveTail, commands: {captureTail}, load: slice => { restored = slice || null; heard = typeof slice?.heard === 'string' ? slice.heard : ''; showEarlier(); }, panels: [() => { mount(); }]});
