import {shortActionLabel} from './action_label.js';
import {actionPreview} from './lotm_day.js';

// Keep every line, including dialogue. A blank line or an explicit
// line break is authored pacing. Never guess a speaker or cut a quote.
export function sceneParagraphs(text) {
    return String(text).split(/\r?\n/).filter(line=>line.trim()).flatMap(line=>{
        if (line.length < 170 || /["“”]/.test(line)) return [line];
        // For a long narrative beat break after a complete sentence only.
        const sentences = line.split(/(?<=[.!?]) (?=[A-Z])/);
        const parts = [];
        for (const sentence of sentences) {
            const last = parts.at(-1);
            if (!last || (last.length>=85 && !/\b(Mr|Mrs|Ms|Dr|St|[A-Z])\.$/.test(last))) parts.push(sentence);
            else parts[parts.length-1] += ' '+sentence;
        }
        return parts;
    });
}

// Presentation of the admitted current task. No future stages, new quote or mutation.
export function lotmTaskSummary(view) {
    const arc = view.arc;
    if (!arc) return null;
    const next = arc.next;
    const running = next && view.jobs?.find(j => j.commandId === next.id);
    const action = next && view.objectActs?.find(a => a.id === next.id);
    const walk = !action && next && view.moves?.find(m => m.to === next.place);
    const target = action || walk;
    const reason = !running && target && !target.eligible ? [...new Set(target.reasons || [])].join(' ') : '';
    const flavour = action?.eligible && !running ? action.flavour || '' : '';
    return {
        alternatives: next&&!view.jobs?.length?(arc.alternatives||[]).flatMap(option=>{
            const walk=view.moves?.find(m=>m.id===option.walkId&&m.eligible);
            return walk?[{...option,walkLabel:walk.label}]:[];
        }):[],
        title: arc.title,
        state: running ? 'Work under way' : target && !target.eligible ? 'Not ready yet' : walk ? 'Walk first' : target ? 'Ready' : next ? 'Next task' : 'Situation complete',
        next: running ? `In progress: ${running.label}` : next ? `Next: ${next.label}` : 'This arc is complete.',
        terms: running ? `${running.left} min` : target ? shortActionLabel(target.label).chip : '',
        termsLabel: running ? 'Time left' : walk ? 'Walk first' : 'Before you begin',
        targetId: running ? null : target?.id || null,
        workId: running?.id || null,
        context: !running&&action ? actionPreview(action) : '',
        waitId: !running && action && !action.eligible && next?.readyAt ? view.waits?.find(w=>w.at===next.readyAt)?.id || null : null,
        link: running ? 'Show current work' : walk ? 'Show the walk to this task' : 'Show current action',
        reason,
        route: walk ? `Travel next: ${shortActionLabel(walk.label).text}` : '',
        // Local narrator texture, not character speech or a promise about the outcome.
        flavour,
        aftermath: arc.aftermath || '',
        conclusion: arc.done ? arc.conclusion || '' : '',
    };
}

export function renderLotmTaskSummary(view, {findControl, findWork, renderAction, renderWalk, reply, afterWalk}) {
    const model = lotmTaskSummary(view);
    if (!model) return null;
    const action = model.targetId && view.objectActs?.find(a=>a.id===model.targetId);
    const direct = action && renderAction ? renderAction(action, Infinity) : null;
    const walk = !action && model.targetId && renderWalk?.(model.targetId);
    const el = (tag, text) => {const n = document.createElement(tag); if (text) n.textContent = text; return n;};
    const section = el('section'); section.dataset.lotmArc = view.arc.id;
    section.className = 'ui-panel-section';
    section.setAttribute('aria-labelledby', 'lotm-current-task-title');
    if (view.arc.next) {section.dataset.nextCommand = view.arc.next.id; section.dataset.nextPlace = view.arc.next.place;}
    // An episode title can name the outcome before the player has seen it.
    const first = view.arc.completed === 0 && view.arc.next;
    const heading = el('h3', walk ? model.next : first ? view.at || 'Here' : model.title); heading.id = 'lotm-current-task-title'; heading.tabIndex = -1;
    const state = el('p', model.state); state.dataset.lotmTaskState = '';
    section.append(heading);
    if (!walk) {
        if (!view.arc.next) section.append(state);
        else if (!direct) section.append(state, el('p', model.next));
        else if (model.reason) section.append(state);
    }
    if (model.context) {
        const context = el('div');
        context.dataset.lotmTaskContext = '';
        for (const part of sceneParagraphs(model.context)) context.append(el('p',part));
        section.append(context);
    }
    if (model.flavour) {const aside = el('p'); aside.dataset.lotmTaskFlavour = ''; aside.append(el('i', model.flavour)); section.append(aside);}
    if (model.route && !walk) section.append(el('p', model.route));
    if (model.terms && !direct && !walk) {const terms = el('p', `${model.termsLabel}: ${model.terms}`); terms.dataset.lotmTaskTerms = ''; section.append(terms);}
    if (model.reason) {const line=el('p','Known blocker: '),reason=el('span',model.reason);reason.id='lotm-current-task-blocker';line.append(reason);section.append(line);}
    if (direct) {
        if(model.reason)(direct.querySelector('[data-lotm]')||direct).setAttribute('aria-describedby','lotm-current-task-blocker');
        const home=el('div'); home.className='lotm-task-action'; home.dataset.lotmTaskAction='';
        home.append(direct);
        if(reply)home.append(renderAction(reply,Infinity));
        section.append(home);
    }
    else if (walk) {
        if(model.reason)walk.setAttribute('aria-describedby','lotm-current-task-blocker');
        section.append(walk);
    } else if (model.targetId) {
        const link = el('button', model.link); link.type = 'button'; link.dataset.lotmTaskLink = model.targetId;
        link.title = 'Find the existing control. This does not spend anything or begin work.';
        link.onclick = () => findControl(model.targetId, {focusAction: true}); section.append(link);
    }
    for(const option of model.alternatives){
        const route=el('div');route.className='lotm-task-action';route.dataset.lotmTaskAlternative=option.walkId;
        const alternative=renderWalk?.(option.walkId);
        if(alternative){
            route.append(el('p',option.label),alternative);
            section.append(route);
            continue;
        }
        route.append(el('p',option.label),el('p',`${option.walkLabel}. Then choose “${option.actionLabel}” there.`));
        const link=el('button','Show walk to the market');link.type='button';
        link.dataset.lotmTaskLink=option.walkId;
        link.title='Find the existing walk control. This does not spend anything or begin walking.';
        link.onclick=()=>findControl(option.walkId,{focusAction:true});route.append(link);section.append(route);
    }
    if (model.workId) {
        const link = el('button', 'Show current work'); link.type = 'button'; link.dataset.lotmTaskWorkLink = model.workId;
        link.title = 'Inspect this work without stopping it or advancing time.';
        link.onclick = () => findWork(model.workId); section.append(link);
    }
    if (model.waitId) {
        const link = el('button', 'Show wait for this task'); link.type = 'button'; link.dataset.lotmTaskWaitLink = model.waitId;
        link.title = 'Find the already offered wait target. This does not advance time.';
        link.onclick = () => findControl(model.waitId, {focusAction: true}); section.append(link);
    }
    if(reply){
        const words=el('details');
        words.append(el('summary','What you can say'),el('p',actionPreview(reply)));
        section.append(words);
    }
    if (model.aftermath) {
        const result = el('div');
        result.dataset.lotmLastResult = '';
        result.append(el('strong', 'Last result'));
        for (const part of sceneParagraphs(model.aftermath)) result.append(el('p',part));
        // During a detour show both destinations before the full earlier
        // result. New dialogue still appears beside its reply.
        (walk&&afterWalk?afterWalk:section).append(result);
    }
    if (model.conclusion) section.append(el('p', model.conclusion));
    return section;
}
