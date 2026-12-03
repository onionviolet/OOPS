// PLAY defaults to Village. Fresh players can preview a qualified alternative
// here, and local authoring probes retain their original controls.
// This module renders choices only. The caller confirms and saves the life.

function mountLifeChoices(play, lives) {
    if (!lives.length || !play) return null;
    const details = document.createElement('details');
    details.id = 'launch_life_choice';
    const summary = document.createElement('summary');
    summary.textContent = 'Choose a different life';
    const label = document.createElement('label');
    label.textContent = 'Starting life';
    const select = document.createElement('select');
    for (const life of [{id: '', label: 'Village'}, ...lives]) {
        const option = document.createElement('option');
        option.value = life.id;
        option.textContent = life.label;
        select.append(option);
    }
    label.append(select);
    const answers = document.createElement('dl');
    const error = document.createElement('p');
    error.className = 'launch-life-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const selected = () => lives.find(life => life.id === select.value);
    select.addEventListener('change', () => {
        answers.replaceChildren();
        error.hidden = true;
        const life = selected();
        summary.textContent = life?.label ?? 'Choose a different life';
        for (const [title, text] of life?.answers ?? []) {
            const term = document.createElement('dt');
            const description = document.createElement('dd');
            term.textContent = title;
            description.textContent = text;
            answers.append(term, description);
        }
    });
    details.append(summary, label, answers, error);
    play.after(details);
    return {selected, showError: message => {
        details.open = true;
        error.textContent = message;
        error.hidden = false;
    }, remove: () => details.remove()};
}

export function mountNewGameBeginning({screen, panel, lives = []}) {
    if (!screen) return null;
    const section = document.createElement('section');
    section.id = 'new_game_beginning'; section.className = 'new-game-beginning';
    section.setAttribute('aria-label', 'Beginning');
    // 2026-10-20: keep the launch screen to PLAY; start-menu UI is deferred.
    // Retain existing command values and the local authoring probe without a public picker.
    section.hidden = !(typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname)
        && new URLSearchParams(location.search).get('start_probe') === '1');
    const title = document.createElement('h2'); title.textContent = 'Beginning';
    const note = document.createElement('p'); note.className = 'new-game-beginning-note';
    note.textContent = 'You start as Hero. Rename yourself any time in the You panel header.';
    section.append(title, note);
    // The existing choice node moves with its id, options and description, so its readers keep working.
    const choice = panel?.querySelector('.cheat_start_choice');
    if (choice) section.append(choice);
    const host = document.createElement('div'); host.className = 'new-game-beginning-extras';
    section.append(host);
    const play = screen.querySelector('#loading_screen_play_button');
    if (play) play.after(section); else screen.append(section);
    const lifeChoice = mountLifeChoices(play, section.hidden ? lives : []);
    return {
        section, host, lifeChoice,
        cheatChoice: () => section.querySelector('[data-cheat-start]')?.value || 'none',
        // The start screen closes on PLAY; the section leaves with it.
        remove: () => { section.remove(); lifeChoice?.remove(); },
    };
}
