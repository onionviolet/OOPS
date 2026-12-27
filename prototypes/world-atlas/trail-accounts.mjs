import {chapterName, chapterOf, el, paragraphOf, sourceLink} from './trail-dom.mjs';

// Four authored readings, never an inference from a shared name. The switch
// changes the reader's argument. It cannot change what happened in the book.
export function weigh(pair, left, right) {
    if (left && right) return pair.both;
    if (left) return pair.left;
    if (right) return pair.right;
    return 'Neither account is in play. Add one to see what it can tell you.';
}

export function compareAccounts(app, pair) {
    if (!pair) return '';
    const answer = el('p', {class:'case-answer', role:'status', text:pair.both});
    const boxes = pair.sources.map(() => el('input', {type:'checkbox', checked:true,
        onchange: () => {answer.textContent = weigh(pair, boxes[0].checked, boxes[1].checked);}}));
    return el('section', {class:'part accounts', id:'accounts'},
        el('h2', {text:pair.question}),
        el('p', {class:'quiet', text:'Set one account aside. What can the other tell you on its own?'}),
        el('fieldset', {}, el('legend', {text:'Accounts to use'}),
            pair.sources.map(({at, line}, i) => el('div', {class:'account'},
                el('label', {}, boxes[i], el('span', {text:line})),
                sourceLink(app, at, chapterName(app.data.parts, chapterOf(at)) + ', paragraph ' + paragraphOf(at))))),
        answer);
}
