import {kitElement} from './ui/kit.js';
import {registerDomain} from './domain_registry.js';
import {depart, receive, starters, ticket, validateVisits} from './fronts_visit.js';

let visits, host;
registerDomain({
    id:'fronts_visits', initialState:() => undefined, save:() => visits,
    validate:validateVisits, load:value => { visits = value; },
    commands:{configure:ports => { host = ports; }},
    panels:[() => {
        const open = document.getElementById('fronts_open');
        if (open) open.onclick = () => show(document.getElementById('fronts_table'));
    }]
});

function show(table) {
    const state = visits;
    table.replaceChildren();
    function add(tag, text) {
        const node = kitElement(tag);
        if (text) node.textContent = text;
        table.append(node);
        return node;
    }
    function action(label, run) {
        const button = add('button',label);
        button.type = 'button';
        button.className = 'ui-native-control';
        button.onclick = () => {
            try { run(); }
            catch (error) { feedback.textContent = error.message; }
        };
    }
    function commit(next) {
        if (state !== visits) return show(table);
        visits = next;
        try {
            if (!host.save()) throw Error('Saving is paused. Resume saving before changing the visit.');
        } catch (error) {
            visits = state;
            throw error;
        }
        show(table);
    }
    add('h2','Three Fronts');
    const feedback = add('p');
    feedback.setAttribute('role','status');
    if (state) {
        add('strong',state.deck + ' · 12 cards');
        add('p',starters[state.deck].join(' · '));
    }
    if (state?.pending) {
        add('p','Open Play Mode on desktop or the New Game menu on Android. Choose Three Fronts → Visiting deck. Paste this ticket to play or resume.');
        const code = add('textarea');
        code.readOnly = true;
        code.setAttribute('aria-label','Visit ticket');
        code.value = ticket(state);
        action('Copy ticket', async () => {
            code.select();
            try { await navigator.clipboard.writeText(code.value); feedback.textContent = 'Ticket copied.'; }
            catch { feedback.textContent = 'Copy the selected ticket with your keyboard.'; }
        });
        add('p','On desktop, open Return result first. Choose Copy result in Forge and paste it here.');
        const result = add('textarea');
        result.setAttribute('aria-label','Match result');
        result.maxLength = 4096;
        action('Record result', () => commit(receive(state,result.value)));
        action('Cancel visit', () => {
            if (window.confirm('Discard this ticket? Its result will no longer count. Your cards stay here.')) {
                commit({...state,pending:null});
            }
        });
    } else {
        add('p','Play a free exhibition against Slow Tide in Forge on desktop or Android. Your cards stay here. No prizes change hands.');
        const label = add('label','Visitor name ');
        const name = kitElement('input');
        name.value = host.name();
        label.append(name);
        if (state) action('Visit Forge', () => commit(depart(state,state.deck,name.value.trim())));
        else {
            add('p','Choose a permanent starter for this character. Ferry Drift moves between fronts. Tinker Swarm fills them with small crews.');
            for (const deck of Object.keys(starters)) action(deck, () => commit(depart(state,deck,name.value.trim())));
        }
    }
    if (state?.history.length) {
        add('h3','Matches against Slow Tide');
        for (const game of [...state.history].reverse()) {
            add('p',game.name + ' · ' + game.result + ' · Fronts ' + game.fronts.join(' to ') + ' · Might ' + game.might.join(' to '));
        }
    }
    action('Close', () => table.close());
    if (!table.open) table.showModal();
}
