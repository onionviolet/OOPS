// "While you were away" row (RPT6, LTU3). Home: pinned at the top of Reports, above the stream that
// keeps the raw lines. Plain DOM lists, so the row is its own text form.
import {domainRegistry} from './domain_registry.js';
import {readPort} from './ui_ports.js';
import {formatDuration} from './number_format.js';

// UR161: time away reads in human units; from a day up the exact minute count rides beside it.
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
    const bankFold = node(doc, 'details', '', 'return-digest-bank-how'), bankHow = node(doc, 'p');
    const bankTitle = node(doc, 'summary', 'How banked time works');
    bankFold.append(bankTitle, bankHow);
    const recoveryLine = node(doc, 'p', '', 'return-digest-recovery');
    const bankSummary = node(doc, 'p', '', 'return-digest-bank-summary');
    spend.type = 'button'; spend.id = 'away_bank_spend';
    const spendAll = node(doc, 'button', 'Play it all'), spent = node(doc, 'ul', '', 'return-digest-spent');
    spendAll.type = 'button'; spendAll.id = 'away_bank_spend_all';
    const stop = node(doc, 'button', 'Stop here'); stop.type = 'button'; stop.id = 'away_bank_stop'; stop.hidden = true;
    stop.addEventListener('click', () => {stop.disabled = true; stopBank?.();});
    const works = node(doc, 'p', '', 'return-digest-livelihoods'), money = node(doc, 'p', '', 'return-digest-money');
    // What happened, what survived and the bank read as one scroll. The buttons follow what is waiting, above the older news.
    const body = node(doc, 'div', '', 'return-digest-body'), actions = node(doc, 'div', '', 'return-digest-actions');
    const keys = node(doc, 'div', '', 'return-digest-keys');
    keys.append(spend, spendAll, stop, bankStatus, button);
    const invitation = node(doc, 'div', '', 'return-digest-waiting');
    invitation.setAttribute('aria-live', 'polite');
    invitation.tabIndex = -1;
    const scenes = node(doc, 'div', '', 'return-digest-waiting');
    scenes.setAttribute('aria-live', 'polite');
    scenes.tabIndex = -1;
    // Two sides for a wide centre column: what waits for you, and who else is asking or what you missed.
    const mine = node(doc, 'div', '', 'return-digest-side'), others = node(doc, 'div', '', 'return-digest-side');
    // The centre panel moves "could use a hand" in here (reports_dock.js), between your own offer and the older news.
    const due = node(doc, 'div', '', 'return-digest-due');
    mine.append(heading, scenes, invitation, spent, recoveryLine); others.append(due, money, groups, works);
    body.append(mine, others); actions.append(bankSummary, bankLine, bankFold, status);
    root.append(body, actions, keys);
    // The centre panel is the scroller when the row sits in it.
    const toTop = () => {(root.closest?.('#return_panel') || root).scrollTop = 0;};
    let signature = '';
    let read = false, stepFolded = 'none';
    let lastOffer = '', offerKey, receipt = '', retry = '', playing = false;
    // The supplier owns eligibility and execution. Re-read it on click, even for an old mounted button.
    // `brief`: you are standing where they are and the middle asks the question, so this is one line that takes you there.
    function showWaiting(offer, locked, brief) {
        if (offerKey !== offer?.key) {
            offerKey = offer?.key;
            retry = '';
            if (offer) receipt = '';
        }
        const next = JSON.stringify([offer, locked, receipt, retry, brief]);
        if (next === lastOffer) return;
        lastOffer = next;
        invitation.hidden = !offer && !receipt;
        const parts = [];
        if (receipt) parts.push(node(doc, 'div', receipt));
        if (offer && brief) {
            const line = node(doc, 'div', `${offer.name} is at the ${offer.where}. `, 'return-digest-brief'), go = node(doc, 'button', `Talk with ${offer.name}`);
            go.type = 'button'; go.dataset.returnAction = 'talk'; go.disabled = locked || offer.blocked;
            go.addEventListener('click', () => readPort('talkTo', offer.person));
            line.append(go); parts.push(line);
            if (offer.blocked) parts.push(node(doc, 'div', offer.hint));
        } else if (offer) {
            parts.push(node(doc, 'strong', `${offer.who} · ${offer.where}`), node(doc, 'div', offer.reason));
            const options = node(doc, 'div', '', 'return-digest-options');
            if (offer.person) options.dataset.waitingPerson = offer.person;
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
        if (!invitation.hidden && !locked) toTop();
    }
    let sceneSignature = '', response = '', habitResponse = false;
    const routines = doc.getElementById?.('options_counted_on');
    routines?.addEventListener('change', () => {
        try { domainRegistry.command('awayOffers','enable')(routines.checked); }
        catch (error) { status.textContent = error.message; }
        refresh();
    });
    const terms = doc.getElementById?.('options_reads');
    terms?.addEventListener('change', () => {
        try { domainRegistry.command('awayOffers','reads')(terms.checked); }
        catch (error) { status.textContent = error.message; }
        refresh();
    });
    const cards = new Map();
    function showScenes(offers, locked) {
        const next = JSON.stringify([offers, locked, response]);
        if (sceneSignature === next) return;
        sceneSignature = next;
        const parts = [];
        if (response) parts.push(node(doc, 'div', response));
        for (const offer of offers) {
            const card = cards.get(offer.key) || node(doc, 'section');
            cards.set(offer.key, card);
            card.dataset.idea = offer.idea;
            const options = node(doc, 'div', '', 'return-digest-options');
            for (const action of offer.actions) {
                const choice = node(doc, 'button', action.label);
                choice.type = 'button';
                choice.dataset.returnAction = action.id;
                choice.disabled = locked || action.disabled;
                choice.addEventListener('click', () => {
                    if (playing || choice.disabled || sceneSignature !== next) return;
                    choice.disabled = true;
                    habitResponse = !!offer.habit;
                    try {
                        // The command quotes again against the current purse, day and exact inventory.
                        response = domainRegistry.command('awayOffers','act')(offer.key, action.id).messages.join(' ');
                    } catch (error) { response = error.message; }
                    sceneSignature = '';
                    refresh();
                    scenes.focus?.({preventScroll:true});
                });
                options.append(choice);
            }
            card.replaceChildren(node(doc, 'strong', offer.title), node(doc, 'div', offer.text), options);
            parts.push(card);
        }
        scenes.hidden = !parts.length;
        scenes.replaceChildren(...parts);
        if (!scenes.hidden && !locked) toTop();
    }
    let refresh = () => {};
    button.addEventListener('click', () => {
        try {markRead(); status.textContent = ''; read = true; receipt = response = ''; refresh();}
        catch (error) {status.textContent = error.message;}
    });
    // The welcome ends by itself once they act elsewhere. What they were just told stays on the row.
    const acted = () => {
        if (read || playing || root.dataset.unread !== 'true') return;
        read = true;
        try {markRead(); status.textContent = '';} catch (error) {status.textContent = error.message;}
        refresh();
    };
    root.addEventListener('return-acted', acted);
    const play = amount => async () => {
        playing = true; receipt = retry = response = ''; refresh();
        root.dataset.playing = 'true';
        spend.disabled = spendAll.disabled = true; bankStatus.textContent = 'Playing banked time…';
        stop.disabled = false; stop.hidden = !stopBank;
        let failure = '';
        try {await spendBank(amount, (done, total) => {bankStatus.textContent = `Playing banked time… ${formatDuration(done)} of ${formatDuration(total)}`;});}
        catch (error) {failure = error.message;}
        finally {stop.hidden = true; playing = false; root.dataset.playing = 'false'; refresh(); if (failure) bankStatus.textContent = failure;}
    };
    spend.addEventListener('click', play());
    spendAll.addEventListener('click', play('all'));
    function update(digest, {writable = true, bank = null, recovery = null} = {}) {
        refresh = () => update(digest, {writable, bank, recovery});
        const shown = !!digest?.visible, banked = !!bank && (bank.bankedMinutes > 0 || !!bank.lastReturn || !!bank.lastSpend);
        const enabled = domainRegistry.project('awayOffers','enabled');
        if (routines) {
            routines.checked = !!enabled;
            routines.disabled = playing || !!bank?.busy || !writable;
        }
        if (terms) {
            terms.checked = !!domainRegistry.project('awayOffers','reads');
            terms.disabled = playing || !!bank?.busy || !writable;
        }
        if (!enabled && habitResponse) { response = ''; habitResponse = false; }
        const offers = domainRegistry.project('awayOffers') ?? [];
        // A question left open for two days stops holding the rest back, here as it does for the next visitor.
        const pending = offers.some(o => o.holding);
        const locked = playing || !!bank?.busy || !writable || bank?.writable === false;
        showScenes(offers, locked);
        // Someone at the well shows while you stand there. From elsewhere they wait for a return.
        const waiting = pending ? null : readPort('returnWaiting');
        // Back after an hour or more: the whole card, until marked read or they act elsewhere.
        const welcoming = !read && (bank?.lastReturn?.minutes ?? 0) >= 60;
        showWaiting(banked || waiting?.here ? waiting : null, locked, !!waiting?.here && !!waiting.person && !welcoming);
        root.hidden = !shown && !banked && invitation.hidden && scenes.hidden;
        if (root.hidden) {signature = ''; return;}
        const r = bank?.lastReturn;
        const canSpend = banked && bank.spendMinutes > 0;
        bankLine.hidden = !banked || !r;
        bankFold.hidden = !banked || !canSpend && !(r?.dropped && bank.capacityGrowth);
        // The away line already gives the total, so the summary only speaks when there is no such line.
        const idle = canSpend && !!bank.nothingRunning;
        bankSummary.hidden = !banked || !!r || idle;
        root.dataset.unread = String(welcoming);
        spend.hidden = !canSpend;
        const more = canSpend && bank.bankedMinutes > bank.spendMinutes;
        spendAll.hidden = !more;
        // One button spends the time. With more banked than one step plays, the single step waits inside the fold.
        // With nothing running it would only pass, so both wait there and the fold's own line says so.
        const folded = idle ? 'both' : more ? 'step' : 'none';
        if (folded !== stepFolded) {
            stepFolded = folded;
            keys.replaceChildren(spend, spendAll, stop, bankStatus, button);
            if (folded !== 'none') bankFold.append(spend);
            if (folded === 'both') bankFold.append(spendAll);
        }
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
        // The hired hand works through closed time by itself (hired_hands.js), so its passage stands beside this line.
        const worked = !!digest?.groups?.some(g => g.id === 'plot');
        if (banked) {
            // What happened, in one line. The bank's rule waits behind the fold.
            bankLine.textContent = r ? `You were away ${formatDuration(r.minutes)}.${r.dropped ? ` The bank ${r.minutes - r.dropped < bank.capacity ? `already had some time in it and holds ${formatDuration(bank.capacity)}` : `is full at ${formatDuration(bank.capacity)}`}, so ${formatDuration(r.dropped)} did not fit.` : bank.bankedMinutes > 0 && !idle ? ` ${formatDuration(bank.bankedMinutes)} banked to play.` : ''}` : '';
            bankHow.textContent = [r?.dropped && bank.capacityGrowth || '',
                idle ? 'With nothing running, playing it would only pass the time.' : '',
                canSpend ? 'Playing banked time runs your routine and stops when there is a choice to make.' : ''].filter(Boolean).join(' ');
            bankTitle.textContent = idle ? `${formatDuration(bank.bankedMinutes)} banked. ${worked ? 'Your plot has had this time already, and nothing else is running.' : 'Nothing is running to use it.'}` : 'How banked time works';
            bankSummary.textContent = `Banked ${formatDuration(bank.bankedMinutes)}`;
            if (canSpend) {
                spend.textContent = more ? `Play just ${formatDuration(bank.spendMinutes)}` : `Play ${formatDuration(bank.spendMinutes)} of banked time`;
                spend.disabled = !spendBank || !writable || !bank.writable || bank.busy;
                spendAll.textContent = `Play it all (${formatDuration(bank.bankedMinutes)})`;
                spendAll.disabled = spend.disabled;
            }
            // The outcome stays readable after the last banked minute is played.
            if (!bank.busy) bankStatus.textContent = bank.lastSpend || '';
            else if (!bankStatus.textContent.startsWith('Playing')) bankStatus.textContent = 'Playing banked time…';
        } else {bankLine.textContent = bankHow.textContent = ''; bankSummary.textContent = ''; bankStatus.textContent = '';}
        // The welcome ends with this button, so it stays while there is a welcome, news or not.
        // While the welcome is up, acting is what marks it read.
        button.hidden = welcoming || !shown && !receipt && !response;
        status.hidden = !shown && !welcoming && !receipt && !response;
        button.disabled = !writable;
        button.title = writable ? 'Hide this until more time passes.' : 'Saving is unavailable, so this stays unread.';
        if (!shown) {groups.replaceChildren(); works.textContent = ''; money.textContent = ''; heading.textContent = !welcoming && offerKey ? 'Someone is waiting' : !welcoming && receipt ? 'Just now' : 'While you were away'; signature = ''; return;}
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
            // One short list: only a person is named above their lines.
            if (g.kind === 'person') {
                const who = node(doc, openPerson ? 'button' : 'span', g.label, 'return-digest-who');
                if (openPerson) {who.type = 'button'; who.title = `Open People: ${g.label}`; who.addEventListener('click', () => openPerson(g.personId));}
                item.append(who);
            }
            item.append(lines);
            return item;
        }));
    }
    return {node: root, update, acted};
}
