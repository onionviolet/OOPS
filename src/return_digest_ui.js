// "While you were away" row (RPT6, LTU3). Home: pinned at the top of Reports, above the stream that
// keeps the raw lines. Plain DOM lists, so the row is its own text form.
import {formatCount, formatDuration} from './number_format.js';

// UR161: time away reads in human units; from a day up the exact minute count rides beside it.
const away = minutes => minutes >= 1440 ? `${formatDuration(minutes)} (${formatCount(minutes)} minutes)` : formatDuration(minutes);
const node = (doc, tag, text = '', cls = '') => {const n = doc.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n;};

export function createReturnDigestRow({doc = document, markRead, openPerson = null, spendBank = null}) {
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
    const works = node(doc, 'p', '', 'return-digest-livelihoods'), money = node(doc, 'p', '', 'return-digest-money');
    // What happened, what survived and the bank read first and scroll; the buttons sit below, always in view.
    const body = node(doc, 'div', '', 'return-digest-body'), actions = node(doc, 'div', '', 'return-digest-actions');
    body.append(heading, money, groups, works, bankLine, recoveryLine); actions.append(bankSummary, spend, bankStatus, button, status);
    root.append(body, actions);
    let signature = '';
    button.addEventListener('click', () => {
        try {markRead(); status.textContent = '';}
        catch (error) {status.textContent = error.message;}
    });
    spend.addEventListener('click', async () => {
        spend.disabled = true; bankStatus.textContent = '';
        try {await spendBank();}
        catch (error) {bankStatus.textContent = error.message;}
    });
    return {node: root, update(digest, {writable = true, bank = null, recovery = null} = {}) {
        const shown = !!digest?.visible, banked = !!bank && (bank.bankedMinutes > 0 || !!bank.lastReturn);
        root.hidden = !shown && !banked;
        if (root.hidden) {signature = ''; return;}
        const r = bank?.lastReturn;
        const canSpend = banked && bank.spendMinutes > 0;
        bankLine.hidden = !banked; bankSummary.hidden = !banked;
        spend.hidden = !canSpend;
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
                if (bank.lastSpend) bankStatus.textContent = bank.lastSpend;
            } else bankStatus.textContent = '';
        } else {bankLine.textContent = ''; bankSummary.textContent = ''; bankStatus.textContent = '';}
        button.hidden = !shown; status.hidden = !shown;
        if (!shown) {groups.replaceChildren(); works.textContent = ''; money.textContent = ''; heading.textContent = 'While you were away'; signature = ''; return;}
        button.disabled = !writable;
        button.title = writable ? 'Hide this until more time passes.' : 'Saving is unavailable, so this stays unread.';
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
            lines.append(...g.lines.map(l => node(doc, 'li', `${l.text} (${l.when})`)));
            const who = node(doc, openPerson && g.kind === 'person' ? 'button' : 'span', `${g.label} · ${g.lines.length}`, 'return-digest-who');
            if (who.tagName === 'BUTTON') {who.type = 'button'; who.title = `Open People: ${g.label}`; who.addEventListener('click', () => openPerson(g.personId));}
            item.append(who, lines);
            return item;
        }));
    }};
}
