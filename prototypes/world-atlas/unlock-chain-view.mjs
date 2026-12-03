import {element as el} from '/canvas.mjs';

const href = '#world/hp/unlocks';
const hall = '#world/hp/places/book.hp.lead.school_hall';
const prefix = 'book.hp.lead.library_work.';
function link(label, target) {
    const anchor = el('a', label);
    anchor.href = target;
    return anchor;
}
function stage(list, title, body) {
    const item = el('li');
    item.append(el('h3', title), el('p', body));
    list.append(item);
}
export function unlockChainView({main, data, focus}) {
    const sheet = el('article', null, 'sheet making-item-sheet');
    const acts = new Map((data.placeActivities?.hp ?? []).map(row => [row.id, row]));
    const ladder = acts.get(prefix + 'move_ladder');
    const cast = acts.get(prefix + 'levitate_book');
    const copy = acts.get(prefix + 'copy_chart');
    const homework = acts.get(prefix + 'write_astronomy');
    sheet.append(el('h2', 'What does Levitation open at Hogwarts?'));
    main.replaceChildren(sheet);
    if (!ladder || !cast || !copy || !homework) {
        sheet.append(el('p', 'The current Atlas has no complete library action record for this chain.'));
        return;
    }

    const magic = focus !== 'ladder';
    const nav = el('nav', null, 'making-item-connections');
    nav.setAttribute('aria-label', 'Chart-book routes');
    const routes = [link('With Levitation', href), link('With the ladder', href + '/ladder')];
    routes[magic ? 0 : 1].setAttribute('aria-current', 'page');
    nav.append(...routes);
    sheet.append(nav);

    const record = el('section', null, 'making-item-record');
    const steps = el('ol');
    stage(steps, 'Enter term at Hogwarts', 'Arrive and be Sorted. The chart-book actions are available at Hogwarts during term, under the native Great Hall location.');
    if (magic) {
        stage(steps, 'Learn the Levitation Charm', 'Attend Harry’s first Charms lesson and bring your wand or take a class wand. Each try costs 1 stamina and improves practice, including a fizzle.');
        stage(steps, 'Levitate the high-shelf chart-book', 'A successful cast brings it down so you can copy a worked example. Practice improves the chance. The cast has no separate mastery gate once the charm and wand are available.');
    } else {
        stage(steps, 'Move the library ladder', 'Bring the high-shelf chart-book down by hand in ' + ladder.minutes + ' minutes.');
    }
    stage(steps, 'Make your own Astronomy notes', 'Copy the chart and return the book in ' + copy.minutes + ' minutes. Keep the notes for assignments.');
    stage(steps, 'Use the reference on a waiting assignment', 'Astronomy still has to set the work. The notes unlock the ' + homework.minutes + '-minute version of the normal hour-long assignment and stay with you.');
    record.append(steps);
    sheet.append(record);

    const evidence = el('details', null, 'making-item-evidence');
    const proof = cast.playReceipt;
    evidence.append(el('summary', 'Gameplay evidence and scope'), link('Open the Great Hall’s exact action record', hall));
    if (proof) {
        evidence.append(el('p', proof.life + ' · ' + proof.action),
            el('p', 'Tested native bundle SHA-256 · ' + proof.build),
            el('p', 'The prepared school day replay exercised Charms and wand actions, both ways down from the shelf, the paid fizzle, and the real Astronomy assignment. The school admission shown above is a separate gate.'),
            link('Read the chart-book gameplay receipt', cast.verification.receiptHref),
            link('Compare the historical browser captures', '#workbench/play-evidence/harry-library'));
    } else {
        evidence.append(el('p', cast.playGap ?? 'A matching gameplay receipt is unavailable.'));
    }
    sheet.append(evidence);
}
