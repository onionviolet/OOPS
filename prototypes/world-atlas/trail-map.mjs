import {chapterName, chapterOf, el, paragraphOf, pixel, sourceLink} from './trail-dom.mjs';

// The branches are reported alternatives, not coordinates or new travel rules.
export function routesAt(app, map, visit) {
    if (!map) return '';
    const key = app.data.book + '/' + map.turn;
    const diagram = el('div', {class:'fork', 'aria-live':'polite', 'aria-atomic':'true'});
    const controls = map.cases.map(({name}, i) => el('button', {type:'button', text:name, onclick:() => {
        history.replaceState({...history.state, fork:{key, index:i}}, '', location.href);
        draw(i);
    }}));
    function draw(index) {
        controls.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
        diagram.replaceChildren(el('strong', {class:'hub', text:pixel(map.hub)}),
            ...map.cases[index].paths.map(({at, result, line, uncertain}, i) => {
                const detail = chapterName(app.data.parts, chapterOf(at)) + ', paragraph ' + paragraphOf(at);
                const citation = sourceLink(app, at, 'Ch. ' + chapterOf(at) + ', ¶' + paragraphOf(at));
                citation.setAttribute('aria-label', map.stops[i] + ' · ' + detail);
                return el('div', {class:'route-end' + (uncertain ? ' unsure' : '')},
                    el('h3', {text:map.stops[i]}), el('strong', {text:result}), el('p', {text:line}), citation);
            }));
    }
    const saved = history.state?.fork;
    draw(saved?.key === key && controls[saved.index] ? saved.index : 0);
    return el('section', {class:'part route-comparison', id:'routes'},
        el('h2', {text:map.question}),
        el('div', {class:'route-pick', role:'group', 'aria-label':map.question}, controls),
        diagram, visit ? el('button', {type:'button', class:'textlink route-visit', text:'Follow the clue into OOPS', onclick:visit}) : '');
}
