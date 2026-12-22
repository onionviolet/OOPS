// "While you were away" row (RPT6, LTU3). Home: pinned at the top of Reports, above the stream that
// keeps the raw lines. Plain DOM lists, so the row is its own text form.
import {readPort} from './ui_ports.js';
import {formatCount, formatDuration} from './number_format.js';

// UR161: time away reads in human units; from a day up the exact minute count rides beside it.
const away = minutes => minutes >= 1440 ? `${formatDuration(minutes)} (${formatCount(minutes)} minutes)` : formatDuration(minutes);
const node = (doc, tag, text = '', cls = '') => {const n = doc.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n;};

// A passed chance states what happened; what could have been chosen waits behind a fold.
function missed(doc, line) {
    const found = /^(.*?)\s*\(you could have chosen: (.*)\)\.?$/.exec(line.text);
    if (!found) return node(doc, 'li', `${line.text} (${line.when})`);
    const item = node(doc, 'li', `${found[1]} (${line.when})`), more = node(doc, 'details');
    more.append(node(doc, 'summary', 'What you could have done'), node(doc, 'span', found[2]));
    item.append(more);
    return item;
}

export function createReturnDigestRow({doc = document, markRead, openPerson = null, spendBank = null, stopBank = null}) {
    const root = node(doc, 'section', '', 'return-digest');
    root.id = 'return_digest'; root.setAttribute('aria-label', 'While you were away'); root.hidden = true;
    const heading = node(doc, 'strong'), groups = node(doc, 'ul', '', 'return-digest-groups');
    const button = node(doc, 'button', 'Mark as read'), status = node(doc, 'p', '', 'return-digest-status');
    button.type = 'button';
    const bankLine = node(doc, 'p', '', 'return-digest-bank'), spend = node(doc, 'button', 'Play banked time'), bankStatus = node(doc, 'p', '', 'return-digest-status');
    const recoveryLine = node(doc, 'p', '', 'return-digest-recovery');
    // The bank total and any loss stay in view beside the buttons; the full explanation scrolls above.
    const bankSummary = node(doc, 'p', '', 'return-digest-bank-summary');
    spend.type = 'button'; spend.id = 'away_bank_spend';
    const spendAll = node(doc, 'button', 'Play it all'), spent = node(doc, 'ul', '', 'return-digest-spent');
    spendAll.type = 'button'; spendAll.id = 'away_bank_spend_all';
    const stop = node(doc, 'button', 'Stop here'); stop.type = 'button'; stop.id = 'away_bank_stop'; stop.hidden = true;
    stop.addEventListener('click', () => {stop.disabled = true; stopBank?.();});
    const works = node(doc, 'p', '', 'return-digest-livelihoods'), money = node(doc, 'p', '', 'return-digest-money');
    // What happened, what survived and the bank read first and scroll as one; the buttons sit below, always in view.
    const body = node(doc, 'div', '', 'return-digest-body'), actions = node(doc, 'div', '', 'return-digest-actions');
    const keys = node(doc, 'div', '', 'return-digest-keys'); // pinned at the foot while the rest scrolls in a short window
    keys.append(spend, spendAll, stop, bankStatus, button);
    const invitation = node(doc, 'div', '', 'return-digest-waiting');
    invitation.setAttribute('aria-live', 'polite');
    invitation.tabIndex = -1;
    body.append(heading, invitation, spent, money, groups, works, recoveryLine); actions.append(bankSummary, bankLine, status);
    root.append(body, actions, keys);
    let signature = '';
    let read = false;
    let lastOffer = '', offerKey, receipt = '', retry = '', playing = false;
    // The supplier owns eligibility and execution. Re-read it on click, even for an old mounted button.
    function showWaiting(offer, locked) {
        if (offerKey !== offer?.key) {
            offerKey = offer?.key;
            retry = '';
            if (offer) receipt = '';
        }
        const next = JSON.stringify([offer, locked, receipt, retry]);
        if (next === lastOffer) return;
        lastOffer = next;
        invitation.hidden = !offer && !receipt;
        const parts = [];
        if (receipt) parts.push(node(doc, 'div', receipt));
        if (offer) {
            parts.push(node(doc, 'strong', `${offer.who} · ${offer.where}`), node(doc, 'div', offer.reason));
            const options = node(doc, 'div', '', 'return-digest-options');
            for (const action of offer.actions) {
                const choice = node(doc, 'button', action.label);
                choice.type = 'button';
                choice.dataset.returnAction = action.id;
                choice.disabled = locked || action.disabled;
                choice.addEventListener('click', () => {
                    if (playing || choice.disabled || lastOffer !== next) return;
                    const live = readPort('returnWaiting');
                    if (live?.key !== offer.key || !live.actions.some(a => a.id === action.id && !a.disabled)) {
                        refresh();
                        return;
                    }
                    choice.disabled = true;
                    try {
                        receipt = live.act(action.id).messages.join(' ');
                        retry = '';
                    } catch (error) { retry = error.message; }
                    lastOffer = '';
                    refresh();
                    invitation.focus?.({preventScroll: true});
                });
                options.append(choice);
            }
            parts.push(options);
            if (offer.hint || retry) parts.push(node(doc, 'div', retry || offer.hint));
        }
        invitation.replaceChildren(...parts);
        if (!invitation.hidden && !locked) root.scrollTop = 0;
    }
    let refresh = () => {};
    button.addEventListener('click', () => {
        try {markRead(); status.textContent = ''; read = true; receipt = ''; refresh();} // the welcome ends with it
        catch (error) {status.textContent = error.message;}
    });
    const play = amount => async () => {
        playing = true; receipt = retry = ''; refresh();
        spend.disabled = spendAll.disabled = true; bankStatus.textContent = 'Playing banked time…';
        stop.disabled = false; stop.hidden = !stopBank;
        let failure = '';
        try {await spendBank(amount, (done, total) => {bankStatus.textContent = `Playing banked time… ${formatDuration(done)} of ${formatDuration(total)}`;});}
        catch (error) {failure = error.message;}
        finally {stop.hidden = true; playing = false; refresh(); if (failure) bankStatus.textContent = failure;}
    };
    spend.addEventListener('click', play());
    spendAll.addEventListener('click', play('all'));
    function update(digest, {writable = true, bank = null, recovery = null} = {}) {
        refresh = () => update(digest, {writable, bank, recovery});
        const shown = !!digest?.visible, banked = !!bank && (bank.bankedMinutes > 0 || !!bank.lastReturn || !!bank.lastSpend);
        // Someone who never left meets visitors in the place itself; this card is only for coming back.
        const offer = banked ? readPort('returnWaiting') : null;
        showWaiting(offer, playing || !!bank?.busy || !writable || bank?.writable === false);
        root.hidden = !shown && !banked && invitation.hidden;
        if (root.hidden) {signature = ''; return;}
        const r = bank?.lastReturn;
        const canSpend = banked && bank.spendMinutes > 0;
        bankLine.hidden = !banked;
        // The summary repeats the sentence beside it unless something was lost or more is banked than this absence.
        bankSummary.hidden = !banked || !!r && !r.dropped && formatDuration(bank.bankedMinutes) === formatDuration(r.minutes);
        const welcoming = !read && (r?.minutes ?? 0) >= 60; // back after an hour or more, until marked read
        root.dataset.unread = String(welcoming);
        spend.hidden = !canSpend;
        spendAll.hidden = !canSpend || bank.bankedMinutes <= bank.spendMinutes;
        const lines = bank?.lastSpendLines ?? [];
        spent.hidden = !banked || !lines.length;
        if (spent.dataset.lines !== lines.join('\n')) { spent.dataset.lines = lines.join('\n'); spent.replaceChildren(...lines.map(text => node(doc, 'li', text))); }
        recoveryLine.hidden = !banked || !recovery;
        if (banked && recovery) {
            const next = recovery.minutesLeft
                ? `Sleep another ${formatDuration(recovery.minutesLeft)} to fill it, or wake with what you have.`
                : 'Your sea is full. You can wake up and keep any time left in the bank.';
            recoveryLine.textContent = `Green-copper primeval essence: ${recovery.reserve}/${recovery.capacity}. ${next}`;
        } else recoveryLine.textContent = '';
        if (banked) {
            // The amount is beside the button; this line says what happened and what playing it will do, once.
            const did = canSpend ? ' Nothing moved here; playing it runs your routine until a choice.' : '';
            bankLine.textContent = r ? `In real time you were away for ${away(r.minutes)}.${r.dropped ? ` The bank holds ${formatDuration(bank.capacity)}, so ${formatDuration(r.dropped)} went unbanked.${bank.capacityGrowth ? ` ${bank.capacityGrowth}` : ''}` : ''}${did}` : did.trim();
            bankSummary.dataset.loss = r?.dropped ? 'true' : 'false';
            bankSummary.textContent = `Banked ${formatDuration(bank.bankedMinutes)}${r?.dropped ? ` · ${formatDuration(r.dropped)} unbanked` : ''}`;
            if (canSpend) {
                spend.textContent = `Play ${formatDuration(bank.spendMinutes)} of banked time`;
                spend.disabled = !spendBank || !writable || !bank.writable || bank.busy;
                spendAll.textContent = `Play it all (${formatDuration(bank.bankedMinutes)})`;
                spendAll.disabled = spend.disabled;
            }
            // The outcome stays readable after the last banked minute is played.
            if (!bank.busy) bankStatus.textContent = bank.lastSpend || '';
            else if (!bankStatus.textContent.startsWith('Playing')) bankStatus.textContent = 'Playing banked time…';
        } else {bankLine.textContent = ''; bankSummary.textContent = ''; bankStatus.textContent = '';}
        // The welcome ends with this button, so it stays while there is a welcome, news or not.
        button.hidden = status.hidden = !shown && !welcoming && !receipt;
        button.disabled = !writable;
        button.title = writable ? 'Hide this until more time passes.' : 'Saving is unavailable, so this stays unread.';
        if (!shown) {groups.replaceChildren(); works.textContent = ''; money.textContent = ''; heading.textContent = 'While you were away'; signature = ''; return;}
        const next = JSON.stringify([digest.spanText, digest.groups, digest.livelihoods, digest.money]);
        if (next === signature) return;
        signature = next;
        // These are things from play not yet marked read; the line under them is real time.
        // One short line: the event under it matters more on a small screen than the span.
        heading.textContent = 'While you were away';
        heading.title = `Unread from ${digest.spanText} of play`;
        const m = digest.money, mtext = m ? [...m.lines.map(l => l.text), ...m.exceptions.map(e => `${e.text}.`)].join(' ') : '';
        money.hidden = !mtext; money.textContent = mtext;
        works.hidden = !digest.livelihoods?.length;
        works.textContent = digest.livelihoods?.length ? `Your work: ${digest.livelihoods.join(' ')}` : '';
        groups.replaceChildren(...digest.groups.map(g => {
            const item = node(doc, 'li'); item.dataset.digestGroup = g.id;
            const lines = node(doc, 'ul');
            lines.append(...g.lines.map(l => missed(doc, l)));
            const who = node(doc, openPerson && g.kind === 'person' ? 'button' : 'span', `${g.label} · ${g.lines.length}`, 'return-digest-who');
            if (who.tagName === 'BUTTON') {who.type = 'button'; who.title = `Open People: ${g.label}`; who.addEventListener('click', () => openPerson(g.personId));}
            // One passed thing needs no heading and count above it.
            if (digest.groups.length === 1 && g.lines.length === 1 && g.kind !== 'person') who.hidden = true;
            item.append(who, lines);
            return item;
        }));
    }
    return {node: root, update};
}
