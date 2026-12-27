import {chapterName, chapterOf, el, paragraphOf} from './trail-dom.mjs';

const button = (text, onclick, cls = 'textlink') => el('button', {type:'button', class:cls, text, onclick});
const address = (app, trial) => {
    const {book, through} = app.state;
    const {event, sign, idea} = trial;
    return new URLSearchParams({book, through, event, sign, idea}).toString();
};
// A comparison belongs to this tab and reading, never to the book or a save.
function comparisons(key) {
    const rows = history.state?.trial;
    return rows?.key === key ? rows.runs : [];
}

function openLife(app, trial, key, restore) {
    let frame, source, controller, recorded = false;
    const status = el('p', {role:'status'}), again = button('Try another choice', start);
    const label = chapterName(app.data.parts, chapterOf(trial.sign));
    const back = button('‹ Back to clue', close), bar = el('div', {class:'trial-bar'}, back, status, again);
    const dialog = el('dialog', {class:'trial-life', 'aria-label':'Throwaway OOPS life'}, bar);
    const before = {...history.state};
    history.pushState({...before, playing:true}, '', location.href);
    function close() { if (history.state?.playing) history.back(); else finish(); }
    function finish() {
        controller?.abort();
        window.removeEventListener('message', receive);
        dialog.close();
        dialog.remove();
        document.body.classList.remove('playing-trial');
        restore();
    }
    function receive(event) {
        if (!frame || event.source !== frame.contentWindow || event.origin !== source || event.data?.idea !== trial.idea) return;
        const {type, label:choice, reply, action, effect} = event.data;
        if (type === 'ready') status.textContent = 'Throwaway life · ' + trial.place + ' · ' + trial.title;
        if (type === 'missing') status.textContent = 'This choice didn’t open. Retry or go back to the clue.';
        if (type !== 'played' || recorded || ![choice, reply, action].every(x => typeof x === 'string' && x.length && x.length < 2000)) return;
        recorded = true;
        const runs = comparisons(key).filter(r => r.action !== action).slice(-1);
        runs.push({action, label:choice, reply, effect:typeof effect === 'string' ? effect.slice(0, 500) : ''});
        history.replaceState({...history.state, trial:{key, runs}}, '', location.href);
        before.trial = {key, runs};
        status.textContent = runs.length === 2 ? 'Compare both choices at the clue.' : 'Choice recorded. Try a different one from the same start.';
        if (runs.length === 2) back.textContent = '‹ Compare at clue';
    }
    async function start() {
        controller?.abort();
        const request = controller = new AbortController();
        frame?.remove();
        frame = null;
        recorded = false;
        status.textContent = 'Opening a fresh life from ' + label.toLowerCase() + '…';
        again.disabled = true;
        try {
            const response = await fetch('/trail-play?' + key, {signal:request.signal});
            if (!response.ok) throw Error();
            const url = new URL((await response.json()).url);
            if (request.signal.aborted) return;
            if (url.protocol !== 'http:' || !/^atlas-[0-9a-f]+\.localhost$/.test(url.hostname)) throw Error();
            source = url.origin;
            frame = el('iframe', {title:'Throwaway OOPS life', src:url.href, referrerpolicy:'no-referrer'});
            dialog.append(frame);
        } catch {
            if (!request.signal.aborted) status.textContent = 'The book or start has changed. Reopen this reading to check it.';
        } finally { if (!request.signal.aborted) again.disabled = false; }
    }
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    window.addEventListener('message', receive);
    window.addEventListener('popstate', () => {
        if (before.trial) history.replaceState({...history.state, trial:before.trial}, '', location.href);
        finish();
    }, {once:true, capture:true});
    document.body.append(dialog);
    document.body.classList.add('playing-trial');
    dialog.showModal();
    start();
}

export function tryAtClue(app, row) {
    const trial = app.data.trials?.find(t => t.event === app.state.event && t.sign === row.id);
    if (!trial) return '';
    const key = address(app, trial);
    const results = el('div', {class:'trial-results', 'aria-live':'polite'});
    const show = () => {
        const runs = comparisons(key);
        play.textContent = runs.length ? 'Try another choice' : 'Play in a throwaway life';
        results.replaceChildren();
        if (!runs.length) return;
        const different = runs.length === 2 && runs[0].effect !== runs[1].effect;
        results.append(el('h4', {text:runs.length === 2 ? 'Two choices, same start' : 'Your choice in OOPS'}),
            ...runs.map(r => {
                const split = r.label.indexOf('. ') + 1;
                return el('div', {class:'trial-result'},
                    el('strong', {text:split ? r.label.slice(0, split) : r.label}),
                    el('p', {text:different ? r.effect?.replace('Posted by you: ' + r.label.slice(0, split) + ' ', '') || r.reply : r.reply}),
                    split ? el('details', {}, el('summary', {text:'Terms and reply'}),
                        el('p', {text:r.label.slice(split).trim()}), different ? el('p', {text:r.reply}) : '') : '');
            }));
    };
    const play = button('', () => {
        if (app.state.sign !== row.id) app.selectSign(row.id);
        openLife(app, trial, key, () => {
            show();
            play.focus({preventScroll:true});
            (matchMedia('(min-width:861px)').matches ? play.closest('.moment') : box).scrollIntoView({block:'start'});
        });
    }, 'trial-go');
    const box = el('section', {class:'try-here'}, el('h3', {text:'In OOPS · ' + trial.place + ' · ' + trial.title}),
        el('p', {class:'quiet trial-source', text:'From ' + chapterName(app.data.parts, chapterOf(row.id)).toLowerCase() + ', paragraph ' + paragraphOf(row.id)}),
        el('p', {text:trial.rule}), el('p', {class:'trial-question', text:trial.question}), results, play);
    show();
    return box;
}
