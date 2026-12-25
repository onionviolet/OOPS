import {formatDuration} from './number_format.js';
import {materialStamp} from './game_time.js';
import {datedLotName} from './harvest_pack.js';
import {bindSubjectGesture} from './recipe_connections.js';
// Crafting screen detail region (2026-10-13, Proto23-inspired list + detail).
// Presentation only: display.js builds the model from itemRecipeStatus() (the same
// availability the row, the filter and the native craft read) and owns every command.
// No craft mechanics, odds, save or transaction logic belongs here.

export const UNKNOWN_MATERIAL_LABEL = 'Unfamiliar material';
import {craftCue} from './craft_cues.js';
import {craftGlance, GLANCE_MARKS} from './ui/craft_glance.js';

const detailSubjects = new WeakMap();
let reasonIds = 0;

const mark = state => GLANCE_MARKS[state] || GLANCE_MARKS.info;

// The glance: one status line (the blocked reason lives here, once) and the facts weighed before Craft.
function renderGlance(model) {
    const glance = craftGlance(model);
    const wrap = el('section', 'craft_glance');
    wrap.setAttribute('data-craft-glance', '');
    wrap.setAttribute('aria-label', 'Before you craft');
    const status = el('p', 'craft_glance_status', '');
    status.dataset.state = glance.status.state;
    const paused=!model.available && model.goal && model.goal.attempted<model.goal.target;
    const missing=paused && model.requirements.find(req=>req.missing && !req.unknown);
    const stateText=missing?`Paused · ${missing.have}/${missing.need} in pack`:glance.status.text;
    status.append(el('span', 'craft_mark', mark(glance.status.state)), el('span', '', stateText));
    if(!model.available) {
        status.classList.add('craft_blocked_reason');
        status.setAttribute('data-craft-blocked-reason', '');
        status.tabIndex = -1;
    }
    if(Number.isFinite(model.attempts)) status.setAttribute('data-craft-attempts', '');
    const attrs = {result: 'data-craft-output', station: 'data-craft-station'};
    const grid = el('div', 'craft_glance_grid');
    for(const row of glance.rows) {
        const cell = el('div', 'craft_glance_row');
        cell.dataset.glance = row.key;
        if(row.state) cell.dataset.state = row.state;
        if(attrs[row.key]) cell.setAttribute(attrs[row.key], '');
        cell.append(el('span', 'craft_detail_label', row.label));
        if(row.chips) {
            const chips = el('span', 'craft_glance_chips');
            for(const c of row.chips) {
                const chip = el('span', 'craft_chip');
                chip.dataset.state = c.state;
                chip.append(el('span', 'craft_mark', mark(c.state)), el('span', '', `${c.text} · ${c.note}`));
                chips.append(chip);
            }
            if(!row.chips.length) chips.append(el('span', '', row.value));
            cell.append(chips);
        } else {
            const value = el('span', 'craft_detail_value', row.number ?? row.value);
            if(row.key === 'chance') {
                value.setAttribute('data-craft-chance', '');
                cell.classList.add('craft_detail_odds');
                cell.append(value);
                if(row.word) cell.append(el('span', 'craft_chance_word', `· ${row.word}`));
                if(model.chance_parts?.length) cell.title = model.chance_parts.join('\n');
            } else cell.append(value);
        }
        // Keep the risk and the XP at the top for a ready item. A blocked
        // recipe still starts with the reason it cannot be made.
        if(model.available && model.practice && (row.key==='practice'||row.key==='chance'))wrap.append(cell);
        else grid.append(cell);
    }
    wrap.append(status,grid);
    // DU1: why the chance is what it is, in parts the player can move (skill, station, charms).
    if(model.chance_parts?.length) {
        const why = el('details', 'craft_chance_why');
        why.setAttribute('data-craft-chance-why', '');
        why.append(el('summary', '', `Why ${model.chance}%?`), ...model.chance_parts.map(t => el('p', '', t)));
        wrap.append(why);
    }
    return wrap;
}

// PS100: each short input says have/need and where to get it, from what this character has met (enemies beaten that drop it;
// the recipes that make it are under "Known producers and uses"). An input never seen says so rather than naming it.
function renderSources(model, handlers = {}) {
    const short = (model.requirements || []).filter(r => r.missing);
    if(!short.length) return null;
    const wrap = el('section', 'craft_sources');
    wrap.setAttribute('data-craft-sources', '');
    wrap.setAttribute('aria-label', 'Where to get what is short');
    wrap.append(el('p', 'craft_detail_label', 'Where to get it'));
    for(const req of short) {
        const row = el('p', 'craft_source_row');
        row.dataset.craftState = 'near';
        // An input the character has seen opens in the inspector (held: its item details; not held: Find with its name), UI cohesion's link.
        const name = el(req.inspect ? 'button' : 'span', 'craft_source_name', `${req.label} ${req.have}/${req.need}`);
        if(req.inspect) { name.type = 'button'; name.dataset.inspectItem = req.inspect.id; name.dataset.inspectName = req.inspect.name; name.title = `Look up ${req.inspect.name}`; }
        row.append(name);
        if(!req.unknown && req.source) {
            const visit=el(req.source.available?'button':'span','craft_source_make',
                req.source.available?'Return to '+req.source.name:req.source.name+' · '+req.source.location);
            if(req.source.available){
                visit.type='button';visit.dataset.craftSource=req.inspect?.id||'';
                visit.addEventListener('click',()=>handlers.onSource?.(req));
            }
            row.append(visit);
        }
        const from = req.unknown ? 'Not found yet; it turns up as you explore and fight.'
            : req.from?.length ? `Dropped by ${req.from.join(', ')}.`
            : 'No source met yet; try a trader, the wilds or a recipe below.';
        if(!req.unknown && req.harvests?.length){
            row.tabIndex=-1;
            row.dataset.craftRecovery='';
            for(const {name,species,count} of req.harvests){
                const n=Math.ceil((req.need-req.have)/count);
                const how=`Process ${n} carcass${n===1?'':'es'} for ${name} ×${count} each.`;
                row.append(el('span','craft_source_from',how+' '+species.join(' or ')+'.'));
            }
        }
        if(req.unknown||(!req.source&&!req.harvests?.length)||req.from?.length)row.append(el('span', 'craft_source_from', from));
        // PS144: a known recipe that makes this input opens straight from the row; the recipe's Back returns here.
        // PS167: an "Any <type>" input finds its maker by the output's material type.
        const maker = !req.unknown && model.related?.find(r => r.via === 'Produces an input' && (req.inspect ? r.outputId === req.inspect.id : req.makesType && r.outputMaterialType === req.makesType));
        if(maker) {
            const make = el('button', 'craft_source_make', `Make it: ${maker.title}`);
            make.type = 'button';
            make.setAttribute('data-craft-related', maker.recipe_id);
            make.addEventListener('click', () => handlers.onRelated?.(maker.target || maker.recipe_id));
            row.append(make);
        }
        wrap.append(row);
    }
    return wrap;
}
function el(tag, className, text) {
    const node = document.createElement(tag);
    if(className) node.className = className;
    if(text != null) node.textContent = text;
    return node;
}

// A native disclosure at the foot of a short pane can open entirely
// below its edge. Reveal it inside this pane, without moving the board.
function revealInPane(section,pane) {
    const summary=section.querySelector('summary');
    section.addEventListener('toggle',()=>{
        if(document.activeElement!==summary)return;
        if(section.open){
            pane.scrollTop+=summary.getBoundingClientRect().top-pane.getBoundingClientRect().top;
        }else if(pane.classList.contains('craft_detail_actions')){
            pane.scrollTop=0;
        }
    });
}

function fact(label, value, attr) {
    const row = el('div', 'craft_detail_fact');
    row.setAttribute(attr, '');
    row.append(el('span', 'craft_detail_label', label), el('span', 'craft_detail_value', value));
    return row;
}

/**
 * Renders the detail for one items recipe.
 * @param {HTMLElement} root the [data-craft-detail] region
 * @param {Object|null} model null shows the empty prompt
 * @param {Object} handlers {onCommit(amount), onBlocked(), onRelated(recipe_id), onBack()}
 */
export function renderCraftingDetail(root, model, handlers) {
    // The empty prompt has no live quote or handlers. Keep its node through
    // routine refreshes instead of replacing the same content every tick.
    if(!model && root.dataset.state === 'empty' && root.childElementCount === 1 &&
        root.firstElementChild.classList.contains('craft_detail_empty')) return;
    const sameSubject = detailSubjects.get(root) === model?.title;
    const scroll = sameSubject ? root.querySelector('.craft_detail_body')?.scrollTop || 0 : 0;
    const open = selector => sameSubject && !!root.querySelector(selector)?.open;
    const goalOpen = open('.craft_goal details'), stockOpen = open('.craft_detail_stock'), aboutOpen = open('.craft_detail_about'), resultOpen = open('.craft_detail_more');
    const previousReceipt = root.querySelector('[data-craft-receipt]');
    const sameReceipt = sameSubject && !!model?.spentLots && previousReceipt?.spentLots === model.spentLots;
    detailSubjects.set(root, model?.title);
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    // Re-renders keep focus on the equivalent control (button, requirement row or reason).
    const kind = focused && ['data-craft-commit', 'data-craft-amount', 'data-craft-req', 'data-craft-blocked-reason', 'data-craft-related', 'data-craft-back','data-craft-continue','data-craft-cancel-goal','data-craft-goal-summary','data-craft-source','data-craft-stock-summary','data-craft-spent-summary','data-craft-recovery'].find(a => focused.hasAttribute(a));
    const focusIndex = kind ? [...root.querySelectorAll(`[${kind}]`)].indexOf(focused) : -1;
    root.replaceChildren();
    root.dataset.state = model ? (model.available ? 'ready' : 'blocked') : 'empty';
    if(!model) {
        root.append(el('p', 'craft_detail_empty', 'Select a recipe to see what it uses and makes.'));
        return;
    }

    const body = el('div', 'craft_detail_body');
    if(model.back) {
        // R12: one local return after following a related recipe on this station.
        const back = el('button', 'craft_detail_back', `← Back to ${model.back}`);
        back.type = 'button';
        back.setAttribute('data-craft-back', '');
        back.addEventListener('click', () => handlers.onBack?.());
        body.append(back);
    }
    const title = el('h3', 'craft_detail_title', model.title);
    title.setAttribute('data-craft-title', '');
    if(model.delivery){
        const heading=el('div','craft_order_heading');
        const {have,need}=model.delivery;
        const order=el('span','craft_order_stock',(have>=need?'Town farms ':'Farm order ')+have+'/'+need);
        order.dataset.craftOrder='';
        order.title=have+' in your pack. Bring all '+need+' to Hesper at Town farms at once.';
        heading.append(title,order);
        body.append(heading);
    }else body.append(title);

    if(model.description && !model.practice)body.append(el('p', 'craft_detail_description', model.description));
    if(model.effects?.length) {
        const effects = el('section', 'craft_detail_effects');
        effects.setAttribute('data-craft-effects', '');
        effects.setAttribute('aria-label', 'Known effects when used');
        for(const effect of model.effects) {
            const row = el('div', 'craft_effect');
            row.dataset.effectKind = effect.kind;
            if(effect.details_html) row.innerHTML = effect.details_html;
            else {
                row.append(el('span', 'craft_effect_name', effect.name), el('span', 'craft_effect_duration', effect.duration));
                if(effect.description) row.append(el('span', '', effect.description));
            }
            effects.append(row);
        }
        body.append(effects);
    }

    body.append(renderGlance(model));
    const sources = renderSources(model, handlers);
    if(sources) body.append(sources);
    if(model.description && model.practice)body.append(el('p','craft_detail_description',model.description));
    const uses = el('details', 'craft_detail_section craft_detail_stock');
    uses.open = stockOpen || model.requirements.some(req => req.held_back);
    const stockSummary=el('summary', '', 'Input stock');
    stockSummary.dataset.craftStockSummary='';
    uses.append(stockSummary);
    revealInPane(uses,body);
    for(const req of model.requirements) {
        const row = el('div', 'craft_req');
        row.setAttribute('data-craft-req', '');
        const owned=req.owned??req.have;
        const counts=req.stockKnown
            ? [`${owned} carried`, `${req.need} per attempt`, req.blocked||owned!==req.have ? `${req.usable} usable in this group` : '',
                req.blocked ? `${req.blocked} blocked in this group` : ''].filter(Boolean).join(' · ')
            : `${owned} carried · ${req.need} selected`;
        row.setAttribute('aria-label', req.label+' · '+counts+(req.held_back?' · selected material group blocked':''));
        row.tabIndex = -1;
        if(req.missing) row.setAttribute('data-missing', '');
        if(req.unknown) row.setAttribute('data-unknown', '');
        row.append(el('span', 'craft_req_name', req.label), el('span', 'craft_req_count', counts));
        if(req.missing) row.append(el('span', 'craft_req_short', `missing ${req.need - req.have}`));
        else if(req.held_back) row.append(el('span', 'craft_req_short', 'selected material group blocked; release its commitments or finish the current activity'));
        if(!req.unknown && req.stock>req.have)row.append(el('small','','Material stop is on. Recheck before using the next group.'));
        // PS165: an "Any coal" row names what will stand in for it on the row itself, in the order it is used ("Coal 12 · Charcoal 3").
        if(!req.unknown && req.variants?.length) {
            const order = req.variants.map(v=>`${lotName(v,true)} ${v.count}`).join(' · ');
            row.title = `Consumption order: ${order}`;
            if(req.variants.length > 1 || req.variants.some(v=>lotName(v,true)!==req.label && (v.quality!=null || v.batch!=null)))
                row.append(el('span', 'craft_req_variants', order));
        }
        uses.append(row);
    }
    body.append(uses);
    const about = el('details', 'craft_detail_about');
    about.open = aboutOpen;
    about.append(el('summary', '', 'About this recipe'));
    about.append(fact('XP', model.xp, 'data-craft-xp'));
    if(!model.singleAttempt)about.append(el('p','', 'Focus a quantity to see the most it can spend. Skill limits can stop a batch early. Previewing reserves nothing.'));
    if(model.policy) about.append(el('p', 'craft_detail_policy', model.policy));
    body.append(about);
    if(model.commitTerms) body.append(el('p', 'craft_detail_policy', model.commitTerms));
    if(model.related?.length) {
        const related = el('div', 'craft_detail_section craft_detail_related');
        related.setAttribute('data-craft-related-list', '');
        related.append(el('div', 'craft_detail_label', 'Known producers and uses'));
        for(const r of model.related) {
            const link = el('button', 'craft_related');
            link.type = 'button';
            link.setAttribute('data-craft-related', r.recipe_id);
            if(!r.available) link.dataset.unavailable = '';
            link.append(el('span', 'craft_related_name', r.title), el('span', 'craft_related_via', r.via));
            link.setAttribute('aria-label', `Show recipe ${r.title}, ${r.via}${r.available ? '' : ', not craftable now'}`);
            link.addEventListener('click', () => handlers.onRelated?.(r.target || r.recipe_id));
            related.append(link);
        }
        body.append(related);
    }
    if(model.result_details) {
        // Filled only while open, so closed details add no hidden text to the window.
        const more = el('details', 'craft_detail_more');
        more.append(el('summary', '', 'Result details'));
        const inner = el('div', 'craft_detail_result');
        more.append(inner);
        more.addEventListener('toggle', () => {
            inner.innerHTML = more.open ? model.result_details : '';
            if(more.open && model.cue) inner.append(el('p', 'craft_cue', model.cue));
        });
        more.open = resultOpen;
        if(resultOpen) inner.innerHTML = model.result_details;
        body.append(more);
    }
    root.append(body);

    const actions = el('div', 'craft_detail_actions');
    const buttons = el('div', 'craft_detail_buttons');
    // Show the first spend and what limits All before any hover. A later
    // grade is still carried when the current material group runs out.
    const preview=el('p','craft_batch_proposal');
    preview.id=`craft_batch_${++reasonIds}`;
    preview.hidden = !!model.singleAttempt || !model.available;
    const show = (requested,continuing=false) => {
        preview.textContent=craftBatchProposal({requirements:model.requirements,available:model.attempts??0,requested,continuing});
    };
    const showFirst=()=>show(1);
    const amounts = new Map();
    const quote = (button,amount) => {
        if(preview.hidden)return;
        const update=()=>show(amount,button.hasAttribute('data-craft-continue'));
        amounts.set(button,update);
        button.setAttribute('aria-describedby',preview.id);
        button.addEventListener('mouseenter',update);
        button.addEventListener('focus',update);
        button.addEventListener('mouseleave',()=> (amounts.get(document.activeElement)||showFirst)());
        button.addEventListener('blur',showFirst);
    };
    if(!preview.hidden)showFirst();
    actions.append(preview);
    const keep=preview.hidden?'':keepWords(model.requirements,model.attempts??0,model.keep);
    if(keep)actions.append(el('p','craft_batch_proposal craft_keep',keep));
    // Outcome and time on the label (UR102, UR10): "Craft 1 · instant", "Start brazier hold · 6 min".
    const commit = el('button', 'craft_commit', `${model.commitLabel || 'Craft 1'}${model.when ? ` · ${model.when}` : ''}`);
    commit.type = 'button';
    commit.setAttribute('data-craft-commit', '');
    buttons.append(commit);
    for(const [amount, label] of (model.singleAttempt ? [] : [[5, '5'], [10, '10'], [Infinity, 'All']])) {
        const tries = Math.max(1, Math.min(amount, model.attempts ?? 1));
        // Five asked for with stock for two makes two now and keeps the rest as a goal, so the time is for the two.
        const now = model.minutes && model.available && Number.isFinite(amount) && amount > tries ? ` (${tries} now)` : '';
        const b = el('button', 'craft_amount', model.minutes ? `${label}${now} · ${formatDuration(model.minutes * tries)}` : label);
        b.type = 'button';
        b.dataset.craftAmount = String(amount);
        b.setAttribute('aria-label', `Craft ${label === 'All' ? 'all you can' : label}${now}${model.minutes ? `, ${formatDuration(model.minutes * tries)}` : ''}`);
        buttons.append(b);
        quote(b,amount);
    }
    quote(commit,1);
    for(const b of buttons.children) {
        if(!model.available) b.setAttribute('aria-disabled', 'true');
        bindSubjectGesture(b, ()=>model.subject || model.title, () => {
            if(!model.available) { handlers.onBlocked(root); return; }
            handlers.onCommit(b.dataset.craftAmount ? Number(b.dataset.craftAmount) : 1);
            // A partially filled goal takes one Tab to continue. Avoid
            // starting a second five by pressing Enter on the old quantity.
            if(b.dataset.craftAmount && root.querySelector('[data-craft-continue]'))
                root.querySelector('[data-craft-goal-summary]')?.focus({preventScroll:true});
        });
    }
    actions.append(buttons);
    // A blocked commit says why beside the button, not only in the glance above (UIV1, UIC111).
    if(!model.available) {
        const why = el('p', 'craft_commit_reason ui-action-reason', model.blocked_reason || "Can't craft right now.");
        why.id = `craft_commit_reason_${++reasonIds}`;
        why.setAttribute('data-craft-commit-reason', '');
        for(const b of buttons.children) b.setAttribute('aria-describedby', why.id);
        actions.append(why);
    }
    if(model.goal){
        const g=model.goal,remaining=g.target-g.attempted,goal=el('section','craft_goal');goal.dataset.craftGoal='';
        const progress=`${g.attempted} of ${g.target} attempt${g.target===1?'':'s'}`;
        const details=el('details'), summary=el('summary');
        summary.setAttribute('aria-label',progress+' · '+g.made+' made');
        const made=' · '+g.made+' made';
        summary.append(el('span','craft_goal_long',progress+made),el('span','craft_goal_short',g.attempted+'/'+g.target+(remaining?'':made)));
        summary.dataset.craftGoalSummary='';
        details.open=goalOpen;
        const status=remaining?'You can resume until you load a save. Nothing is reserved.':'Goal finished.';
        details.append(summary,el('p','',`${g.successful} succeeded · ${g.made} made. ${status}`));
        revealInPane(details,actions);
        goal.append(details);
        if(remaining){
            const limit=Math.min(remaining,model.attempts??remaining);
            const resume=el('button','',limit?'Continue ×'+limit:'Continue');
            resume.type='button';resume.dataset.craftContinue='';quote(resume,remaining);
            resume.disabled=!model.available;
            resume.title=model.blocked_reason||`Recheck and try up to ${limit} now. ${remaining} remaining in this goal.`;
            resume.setAttribute('aria-label',resume.textContent+' · '+resume.title);
            if(resume.disabled)resume.setAttribute('aria-describedby',commit.getAttribute('aria-describedby'));
            resume.onclick=()=>handlers.onContinue?.();
            goal.append(resume);
        }
        const cancel=el('button','',remaining?'Cancel':'Clear');
        cancel.type='button';cancel.dataset.craftCancelGoal='';
        cancel.setAttribute('aria-label',remaining?'Cancel remaining goal':'Clear goal');
        cancel.onclick=()=>handlers.onCancelGoal?.();
        goal.append(cancel);actions.append(goal);
    }
    const receipt = model.spentLots ? lotReceipt(model) : el('p', 'craft_receipt', model.receipt || '');
    if(sameReceipt)receipt.open=!!previousReceipt.open;
    if(model.spentLots)revealInPane(receipt,actions);
    receipt.setAttribute('data-craft-receipt', '');
    if(model.made!=null)receipt.dataset.made=String(model.made>0);
    receipt.setAttribute('aria-live', 'polite');
    receipt.hidden = !model.receipt;
    actions.append(receipt);
    const again=nextTry(model);
    if(again)actions.append(el('p','craft_receipt craft_next_try',again));
    root.append(actions);
    body.scrollTop = scroll;

    if(kind){
        // A completed goal replaces Continue. Focus its result, so another
        // Enter cannot start paying for a new goal by accident.
        const landed=kind==='data-craft-continue' && (!model.available||model.goal?.attempted===model.goal?.target);
        const target=landed ? root.querySelector('[data-craft-goal-summary]') : root.querySelectorAll(`[${kind}]`)[focusIndex];
        const fallback=kind==='data-craft-cancel-goal' ? receipt.querySelector('summary')||stockSummary : commit;
        (target||fallback).focus({preventScroll:!!target});
    }
}

/** After a miss that used up the materials: where more comes from (only what you've met) and what raises the odds. */
export function nextTry(model) {
    const short=(model.requirements||[]).filter(r=>r.missing);
    if(!model.receipt||model.made!==0||model.available||!short.length||short.some(r=>r.unknown))return '';
    const need=short.map(r=>{
        const from=[...new Set([...(r.harvests||[]).flatMap(h=>h.species),...(r.from||[])])].slice(0,3);
        return `${r.need-r.have} more ${r.label}${from.length?' from '+from.join(' or '):''}`;
    }).join(' and ');
    const odds=/^This recipe: (\d+%) at (.+), rising to (\d+%) by (.+)\.$/.exec(model.chance_parts?.[0]||'');
    return `To try again, get ${need}.`+(odds?` The odds go from ${odds[1]} at ${odds[2]} to ${odds[3]} by ${odds[4]}, and a miss still teaches you some.`:'');
}

// A bar that starts again at the next level made "+27.5 XP" look wrong beside 7.5, so a new level is said with the XP.
const xpWords=(xp,level)=>xp>0?`+${Math.round(xp*100)/100} XP${level?`, now level ${level}`:''}`:'';
function lotReceipt(model) {
    const {used,xp,new_level,attempted,successful}=model.spentLots;
    const receipt=el('details','craft_receipt');
    receipt.spentLots=model.spentLots;
    const result=model.made ? 'Made '+model.made : 'Failed';
    const quantity=used.reduce((n,row)=>n+row.count,0);
    const spent=used.every(row=>row.id===used[0].id)?quantity+' spent':used.length+' lots used';
    const label=[result,attempted>1?successful+'/'+attempted+' succeeded':'',spent,
        xpWords(xp,new_level)].filter(Boolean).join(' · ');
    const summary=el('summary','',label);
    summary.dataset.craftSpentSummary='';
    summary.setAttribute('aria-label',label+' · Show '+used.length+' spent lots');
    const list=el('ol','craft_spent_lots');
    for(const row of used)list.append(el('li','',lotName(row,true)+' ×'+row.count));
    receipt.append(summary,list);
    return receipt;
}

// Focus the first missing requirement (or the reason when nothing is missing). Changes nothing.
export function focusFirstBlocker(root) {
    const firstSource=root.querySelector('.craft_source_row');
    const target=firstSource?.hasAttribute('data-craft-recovery')?firstSource:
        root.querySelector('[data-craft-req][data-missing]') || root.querySelector('[data-craft-blocked-reason]');
    const disclosure = target?.closest('details');
    if(disclosure) disclosure.open = true;
    target?.focus();
    if(target===firstSource && target?.getBoundingClientRect){
        const pane=target.closest('.craft_detail_body');
        pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top;
    }
}

/**
 * Receipt from measured inventory and XP deltas, so it states what actually happened.
 * @param {Object} r {made, result_name, used: [{name, count}], xp, new_level: set only when this craft raised the skill}
 */
export function craftReceiptText({made, result_name, used, xp, new_level, skill_id, skill_level, attempted, successful}) {
    if(!made && !used.length)return 'Nothing was crafted. Your materials are unchanged.';
    const tally=Number.isFinite(attempted)&&attempted>1&&Number.isFinite(successful)
        ? `${successful}/${attempted} succeeded` : '';
    const result=made ? `Made ${made} ${result_name}` : tally ? '' : 'Failed';
    const xpText=xpWords(xp,new_level);
    const outcome=[result,tally,xpText].filter(Boolean).join(' · ')+'.';
    const spent=used.length ? 'Spent '+used.map(u=>`${u.count} ${lotName(u)}`).join(', ')+'.' : '';
    return [outcome,spent,made && craftCue(skill_id, skill_level, {made})].filter(Boolean).join(' ');
}

function lotName(v,full=false) {
    const grade = Number.isFinite(v.quality) && !v.name.includes(v.quality+'%') ? ' '+v.quality+'%' : '';
    const name = datedLotName(v.name, v.batch), stamp = materialStamp(v.batch);
    const batch = full && stamp && !name.includes(stamp) ? ' · '+stamp : '';
    return name.replace(/(\d+)% quality\)/,'$1%)') + grade + batch;
}

// The native allocator consumes these rows in order, stopping partway
// through the last stack. Never name an input the character hasn't seen.
function projectedSpend(req,limit) {
    const quantity=Math.max(0,Math.floor(req.need*limit));
    const plain={text:`${quantity} ${req.label}`};
    if(req.unknown||!req.variants?.length)return plain;
    let remaining=quantity;
    const portions=[];
    for(const v of req.variants) {
        const units=Math.min(remaining,v.count);
        if(units>0)portions.push(`${units} ${lotName(v)}`);
        remaining-=units;
        if(remaining<=0)break;
    }
    if(remaining>0)return plain;
    return {quantity,lots:portions.length,text:portions.length>3
        ? `${plain.text} from ${portions.length} lots (see Input stock)` : portions.join(' + ')};
}

/** Says when All would use up what your own home needs; '' the rest of the time. keep: {item, count, home}. */
export function keepWords(requirements,available,keep) {
    const req=keep&&requirements?.find(r=>r.inspect?.id===keep.item);
    if(!req)return '';
    const have=Math.max(req.stock||0,req.have||0),left=have-req.need*available;
    return left>=keep.count?'':`${keep.home} needs ${keep.count} of these to repair its side room. All would leave ${left||'none'}.`;
}

export function craftBatchProposal({requirements, available, requested, continuing=false}) {
    const request=Number.isFinite(requested)?Math.max(0,Math.floor(requested)):Infinity;
    const limit=Math.max(0,Math.floor(Math.min(Number.isFinite(available)?available:0,request)));
    if(!limit)return 'No attempts are available. This preview reserves nothing.';
    // A single known kind can fill a type slot from many distinct lots.
    // Count only those actually reached by this quantity, including a partial last lot.
    const spend=requirements.map(req=>projectedSpend(req,limit));
    const req=requirements[0];
    if(spend.length===1 && req.common && spend[0].lots>3 && req.stock>=spend[0].quantity){
        const {lots,quantity}=spend[0];
        const goal=request===Infinity?'All ×'+limit:request>limit&&!continuing?'Goal '+request+' · '+limit+' now':limit+(limit===1?' try':' tries');
        return `${goal} · ${req.common} ×${quantity} from ${lots} lots · ${req.stock} → ${req.stock-quantity}`;
    }
    const heading=continuing?`Continue ×${limit}`:request===1?'Next':request===Infinity?`All · up to ${limit}`:
        `Goal ${request} · up to ${limit} attempt${limit===1?'':'s'}`;
    const uses=spend.map(row=>row.text).join(', ');
    const stop=request===1||request>=available?batchBoundary(requirements,available,request===1):'';
    return [`${heading} · ${uses}`,stop].filter(Boolean).join('. ');
}

// PS145: count the limiting group separately from the whole bag. A
// remainder too small for another attempt still belongs to the player.
export function batchBoundary(requirements,limit,includeLimit=true) {
    const by=new Map();
    for(const req of requirements||[]) {
        if(!(req.need>0))continue;
        const have=req.stockKnown?req.usable:req.have;
        const row=by.get(req.label)||{need:0,have:Number(have)||0,stock:req.unknown?null:req.stock};
        row.need+=req.need;
        by.set(req.label,row);
    }
    for(const [label,{need,have,stock}] of by) {
        if(Math.floor(have/need)!==limit)continue;
        const left=Math.max(stock||0,have)-need*limit;
        const end=left ? `${left} ${label} left` : `no ${label} left`;
        return includeLimit ? `All ×${limit} · ${end}` : end;
    }
    return '';
}
