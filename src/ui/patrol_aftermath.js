import {kitElement} from './kit.js';
import {RI_LEAD_DAY, RI_DAY_DIALS} from '../ri_lead_day_facts.js';
import {formatDuration} from '../number_format.js';

const verdicts = {won: 'You held the wall', lost: 'The wolf brought you down', withdrawn: 'You withdrew from the wall', yielded: 'You yielded at the wall'};

export function aftermathCosts(aftermath) {
    return [
        aftermath.health && `${aftermath.health} health lost`,
        aftermath.stamina && `${aftermath.stamina} stamina lost`,
        aftermath.essence && `${aftermath.essence} parts of essence spent`,
        aftermath.petals && `${aftermath.petals} Moon Orchid petals used`,
    ].filter(Boolean);
}

const huntVerdicts = {won: 'The wolf fled.', lost: 'The wolf brought you down.', withdrawn: 'You backed away.', yielded: 'You yielded.'};
export function huntReport(aftermath, opponent) {
    const verdict = aftermath.killed ? 'You killed a lightning wolf.' : aftermath.result === 'won' && opponent ? opponent : huntVerdicts[aftermath.result];
    const costs = aftermathCosts(aftermath);
    return ['Wolf hunt', verdict, aftermath.gains || 'No spoils.', costs.length && `Cost: ${costs.join(', ')}.`].filter(Boolean).join(' · ');
}

export function showPatrolAftermath(actions, aftermath, {openDay, onDismiss}) {
    const make = (tag, text) => {
        const node = kitElement(tag, null, null, actions.ownerDocument);
        node.textContent = text;
        return node;
    };
    const button = (text, act) => {
        const node = make('button', text);
        node.type = 'button';
        node.addEventListener('click', act);
        return node;
    };
    const banner = make('section', '');
    banner.id = 'patrol_aftermath';
    banner.className = 'patrol-aftermath';
    banner.dataset.verdict = aftermath.result;
    banner.setAttribute('aria-labelledby', 'patrol_aftermath_title');
    const heading = make('h2', verdicts[aftermath.result] ?? 'The watch is over');
    heading.id = 'patrol_aftermath_title';
    heading.tabIndex = -1;
    const header = make('header', '');
    header.append(heading, button('Dismiss', () => {banner.remove(); onDismiss();}));
    const receipt = make('dl', '');
    const row = (name, text) => {
        const group = make('div', '');
        group.append(make('dt', name), make('dd', text));
        receipt.append(group);
    };
    row('Gained', aftermath.gains || 'No spoils from the fight.');
    row('Cost', aftermathCosts(aftermath).join(' · ') || 'No health, stamina, essence or petals lost.');
    const next = make('p', '');
    const nextLabel = make('strong', 'Next watch ');
    const status = make('span', '');
    next.append(nextLabel, status);
    const rest = button('Find wound treatment', () => openDay(`${RI_LEAD_DAY}.rest_wound`));
    const board = button('Find alliance board hand-in', () => openDay(`${RI_LEAD_DAY}.${aftermath.killed ? 'hand_in_eye' : 'hand_in_tally'}`));
    board.hidden = !aftermath.gains;
    const footer = make('footer', '');
    footer.append(rest, board);
    banner.append(header, receipt, next, footer);
    actions.before(banner);
    return {
        banner, heading,
        update(injured) {
            const text = injured ? `Your wound keeps you off patrol, even tomorrow. Bind it and rest for ${formatDuration(RI_DAY_DIALS.patrol.restMinutes)}.`
                : aftermath.injured ? 'Your wound is treated. You can take another watch when ready.'
                : 'You can take another watch when ready.';
            if (status.textContent !== text) status.textContent = text;
            rest.hidden = !injured;
        },
    };
}
