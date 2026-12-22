import {kitElement} from './kit.js';
import {keybindGroups, keyFor, saveKeybinds, resetKeybinds} from '../keybinds.js';

const element = (tag, text) => {
    const node = kitElement(tag);
    if (text) node.textContent = text;
    return node;
};
function action(label, run) {
    const button = element('button', label);
    button.type = 'button';
    button.addEventListener('click', run);
    return button;
}

let panel;
export function openKeybindPanel() {
    panel ??= makePanel();
    if (!panel.open) panel.showModal();
}

function makePanel() {
    const dialog = element('dialog');
    dialog.id = 'keybind_controls';
    dialog.addEventListener('keydown', event => event.stopPropagation());
    const title = element('h2', 'Controls');
    title.id = 'keybind_controls_title';
    dialog.setAttribute('aria-labelledby', title.id);
    const close = action('Done', () => dialog.close());
    close.autofocus = true;
    const header = element('header');
    header.append(title, close);
    const instructions = element('p', 'Select a key, then press its replacement. Fight keys follow the slots from left to right. Number shortcuts stay fixed. Changes save in this browser.'); // player-text: allow the setting is kept per browser, and that is the fact
    const status = element('p');
    status.setAttribute('role', 'status');
    const fields = [];
    const paint = () => {
        for (const {input, id, prefix} of fields) input.value = prefix + keyFor(id).toUpperCase();
    };
    const reset = (groups, message) => {
        const error = resetKeybinds(groups);
        paint();
        status.textContent = error ? error + ' Reset all controls to restore every default.' : message;
    };
    dialog.append(header, instructions, status);
    for (const group of keybindGroups) {
        const fieldset = element('fieldset');
        fieldset.dataset.keybindScope = group.scope;
        fieldset.append(element('legend', group.label));
        const grid = element('div');
        grid.className = 'keybind-grid';
        const prefix = group.scope === 'navigation' ? 'Alt+' : '';
        for (const {id, label} of group.slots) {
            const field = element('label', label);
            const input = element('input');
            input.readOnly = true;
            input.dataset.keybind = id;
            input.setAttribute('aria-label', group.scope === 'fight' ? group.label + ', ' + label.toLowerCase() : label + ' shortcut');
            fields.push({input, id, prefix});
            input.addEventListener('focus', () => { input.select(); });
            input.addEventListener('keydown', event => {
                if (event.key === 'Tab' || event.key === 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.key.length !== 1) return;
                const error = saveKeybinds({[id]: event.key});
                paint();
                input.select();
                status.textContent = error || input.getAttribute('aria-label') + ' set to ' + input.value + '.';
            });
            field.append(input);
            grid.append(field);
        }
        fieldset.append(grid, action('Reset ' + group.label.toLowerCase(), () => reset([group], group.label + ' defaults restored.')));
        dialog.append(fieldset);
    }
    dialog.append(action('Reset all controls', () => reset(undefined, 'All QWERTY defaults restored.')));
    document.body.append(dialog);
    paint();
    return dialog;
}
