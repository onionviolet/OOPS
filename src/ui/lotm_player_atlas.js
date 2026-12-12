import {node} from '../reference_kit.js';
import {FLAT_SLEEP, FLAT_WAKE} from '../lotm_player_atlas.js';

// Navigation and command admission remain separate. The game rechecks each
// command on click. Nothing on this surface queries the author's Atlas.
export function mountPlayerAtlas({meters, run, move, act, cancel, tidyReasons}) {
    const atlas = node('details');
    atlas.dataset.playerAtlas = '';
    const summary = node('summary');
    atlas.append(summary);
    meters.after(atlas);
    const open = () => {
        atlas.open = true;
        summary.focus();
        summary.scrollIntoView({block:'nearest'});
    };
    let recovery = false;
    return (v, notebook) => {
        atlas.hidden = !v.atlas;
        atlas.replaceChildren(summary);
        // Put the known bed and walk within reach when the story releases
        // control. Respect a player's collapse through subsequent clock ticks.
        const needsRest = !!v.atlas && !v.atlas.local && !v.arc?.next &&
            v.meters?.some(m=>m.id==='lotm.rest' && m.stage==='exhausted');
        if (needsRest && !recovery) atlas.open = true;
        recovery = needsRest;
        if (!v.atlas) return;
        summary.textContent = 'World Atlas · ' + v.at;
        const jump = node('button', 'Open World Atlas');
        jump.type = 'button';
        jump.onclick = open;
        notebook.append(jump);
        const {notes, home, cogitation} = v.atlas;
        const offer = (parent, label, command, reason = '') => {
            const b = node('button', label);
            b.type = 'button';
            b.disabled = !!reason;
            b.onclick = () => run(command, '');
            const line = node('div');
            line.append(b);
            parent.append(line);
            if (reason) parent.append(node('p', reason));
        };
        const reason = a => a.eligible ? '' : tidyReasons(a.reasons) || 'Finish your current work first.';
        if (notes.length) {
            // Tent records can contain an old instruction even after payment.
            // Lead with the actual current status and retain the original in history.
            if (!v.atlas.local) atlas.append(node('p', notes[0].text));
            const previous = v.atlas.local ? notes : notes.slice(1);
            if (previous.length) {
                const history = node('details');
                history.append(node('summary', 'Earlier notes'));
                for (const note of previous) history.append(node('p', note.text));
                atlas.append(history);
            }
        }
        if (v.atlas.local) {
            atlas.append(node('p', v.tentIncident.status));
            const w = v.atlas.window;
            if (w) {
                const fit = w.ordinary ? 'Either leaves time for the round.' : w.introduced ?
                    'Only the introduction leaves time for the round.' : 'The round would finish too late.';
                atlas.append(node('p', 'The introduction saves ' + w.saving + ' min. ' + w.minutesLeft +
                    ' min until closing, including the ' + w.workMinutes + ' min flyer round. ' + fit));
            }
            for (const a of v.atlas.offers) offer(atlas, a.label, () => act(a.id), reason(a));
            return;
        }
        const care = v.bodyCare.find(a => a.id === (v.sleeping ? FLAT_WAKE : FLAT_SLEEP));
        if (v.jobs.length) {
            for (const job of v.jobs) {
                atlas.append(node('p', job.label + ' · ' + job.left + ' min left'));
                if (job.cancellable && job.commandId !== FLAT_SLEEP)
                    offer(atlas, 'Stop ' + job.label, () => cancel(job.id));
            }
        }
        const needed = v.meters.find(m => m.id === 'lotm.rest')?.sleepMinutes;
        if (needed) atlas.append(node('p', 'Sleep to fully recover · ' + Math.floor(needed/60) + ' h ' + needed%60 + ' min'));
        if (care) offer(atlas, care.label, () => act(care.id), reason(care));
        const walks = [...v.moves].sort((a,b) => Number(b.to === home) - Number(a.to === home) || a.minutes - b.minutes);
        if (walks.length && !v.sleeping) {
            const list = node('details');
            list.append(node('summary', 'Other walks (' + (walks.length - 1) + ')'));
            walks.forEach((m,i) => offer(i ? list : atlas, m.label.split(' · ').slice(0,2).join(' · '), () => move(m.id), reason(m)));
            if (walks.length > 1) atlas.append(list);
        }
        if (cogitation && !v.sleeping) {
            atlas.append(node('p', 'Spirituality ' + cogitation.reserve + '/' + cogitation.capacity + ' · Cogitation restores one point.'));
            if (cogitation.reserve < cogitation.capacity) offer(atlas, cogitation.label, () => act(cogitation.id), reason(cogitation));
        }
    };
}
