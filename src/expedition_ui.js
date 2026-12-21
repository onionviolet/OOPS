import {evaluateAction, inspectCapabilities} from "./expansion_engine.js";
import {setText, syncChildren} from "./dom_sync.js";
import {rendered, shownOrDeferred} from "./panel_reveal.js";
import {observerView} from "./observer_view.js";
import {crossingChoices, crossingOdds, showVillageCrossing} from "./ui/village_crossing.js";
import {registerWorkTarget} from "./ui/status_line.js";

// Rendering reads snapshots. Clicks submit IDs to the host; they never mutate state.
export function createExpeditionPanel({registry, read, command, cancel}) {
    const panel = document.createElement("details");
    panel.id = "expedition_panel";
    panel.className = "expedition_panel";
    const summary = document.createElement("summary");
    summary.textContent = "Routes & supplies";
    panel.append(summary);
    const body = document.createElement("div");
    panel.append(body);
    document.getElementById("location_actions_div").append(panel);
    const element = (tag, text, className) => {
        const node = document.createElement(tag); node.textContent = text;
        if(className) node.className = className;
        return node;
    };
    let signature, lastRender = null;
    let notice = "";
    const status = element("p", "", "expedition_notice");
    status.setAttribute("role", "status");
    // Stable controls preserve keyboard focus while the game's timer updates.
    const cards = new Map();
    const stateText = element("p", "", "expedition_state"); body.append(stateText, status);
    stateText.tabIndex=-1;
    function showResult(){
        if(!panel.open || !panel.isConnected)return;
        stateText.focus({preventScroll:true});
        summary.scrollIntoView({block:"start",behavior:"instant"});
    }
    const capabilityText = element("p", "", "expedition_preview");
    const preparation = element("details", "", "notebook_preparation");
    preparation.append(element("summary", "Preparation details"), capabilityText);
    const available=element("div","");
    const other=element("details","","notebook_preparation");
    const otherTitle=element("summary","");
    other.append(otherTitle);
    const cancelButton = element("button", "Cancel timed work · spent inputs are lost");
    cancelButton.type = "button";
    cancelButton.addEventListener("click", () => {
        const {state} = read();
        const job = currentWork(state);
        if(!job || job.cancellation!=="forfeit")return;
        try {cancel(job.id, state.sequence); notice = "";}
        catch(error) {notice = error.message;}
        render(true);showResult();
    });
    body.append(cancelButton,available,other,preparation);
    const currentWork=state=>{
        const {actorId}=observerView(state);
        return state.pending.find(job=>job.context.actorId===actorId && cards.has(job.actionId));
    };
    registerWorkTarget(()=>currentWork(read().state)?showVillageCrossing:null);
    for(const action of registry.actions.values()) {
        if(["technique", "chronicle", "village", "town", "optional_pack"].includes(action.group)) continue;
        const card = element("div", "", "expedition_card");
        const button = element("button", action.label);
        button.type = "button";
        button.dataset.expeditionAction = action.id;
        const description = element("p", action.description);
        const previewText = element("p", "", "expedition_preview");
        const requirements = element("p", "", "expedition_requirements");
        button.addEventListener("click", () => {
            const snapshot = read();
            try {command(action.id, snapshot.state.sequence); notice = "";}
            catch(error) {notice = error.message;}
            render(true);showResult();
        });
        description.id="route-terms-"+action.id;
        previewText.id="route-preview-"+action.id;
        button.setAttribute("aria-describedby",description.id+" "+previewText.id);
        card.append(button, description, previewText, requirements); other.append(card);
        cards.set(action.id, {card, button, previewText, requirements});
    }
    const history = element("ol", "", "expedition_history"); body.append(history);
    function render(force = false) {
        if(!panel.isConnected) document.getElementById("location_actions_div").append(panel);
        // While the Notebook page that holds it is not on screen, nothing reads it; showing the page renders it first.
        if(!shownOrDeferred(render, () => rendered(panel.parentElement))) return;
        const {state, context, error, enabled} = read();
        // Published expansion states are replaced, not edited: the state is keyed
        // by identity, sequence and clock (as framed facts are) instead of JSON.
        // A new state always renders; the context JSON is built only to skip a
        // repeat render of the same state.
        if(lastRender && lastRender.state === state && lastRender.sequence === state.sequence && lastRender.clock === state.clock) {
            const nextSignature = JSON.stringify([context.facts, context.external, context.gameplay, error, enabled, notice]);
            if(!force && signature === nextSignature) return;
            signature = nextSignature;
        } else {lastRender = {state, sequence: state.sequence, clock: state.clock}; signature = undefined;}
        const {actorId}=observerView(state),actor=state.actors[actorId];
        const world = state.worlds[actor.worldId];
        const work=currentWork(state);
        const jobs=work?[`${registry.actions.get(work.actionId).label}: ${work.due-state.clock} min remaining`]:[];
        const departures=Object.values(state.opportunities).filter(o=>o.definitionId==='frontier.departure' && o.context.actorId===actorId);
        const opportunities = departures.map(o => o.status === "scheduled"
            ? `Next departure in ${o.due - state.clock} min` : o.status === "available"
                ? `Departure available for ${o.expires - state.clock} min` : o.status === "expired" ? "Departure missed; survey rewards retained" : "Departure joined");
        const gear=[`Kits ${context.facts.kits || 0}`, `Ropes ${context.facts.rope || 0}`];
        if(!actor.facts.surveyed)gear.push(state.campaign.facts.anchor ? "Anchors known" : "Find anchors");
        if(world.facts.crossing)gear.push("Crossing "+world.facts.crossing);
        if(world.facts["guide.condition"])gear.push("Guide "+world.facts["guide.condition"]);
        setText(stateText, [...gear, ...jobs, ...opportunities].join(" · "));
        const recent=state.history.filter(r=>r.actorId===actorId && cards.has(r.actionId)).slice(-6).reverse();
        const describe=r=>[r.label,...(r.rolls||[]).map(roll=>roll.label)].join(" · ");
        const last=recent[0];
        const result=last?.actionId==="frontier.inspect" && last.rolls?.length && state.campaign.facts.anchor
            ? last.rolls.map(roll=>roll.label).join(" · ") : last && describe(last);
        setText(status,error || notice || (work?"Time passes during travel and sleep.":result || "Compare routes before you commit."));
        const capabilities = inspectCapabilities(state, registry, context);
        setText(capabilityText, "Capabilities: " + Object.values(capabilities).map(capability =>
            `${capability.label}: ${capability.value}` + (capability.contributions.length ?
                ` (${capability.contributions.map(source => `${source.label} · ${source.kind}`).join(", ")})` : " (no active source)")).join("; "));
        const cancellable = work?.cancellation === "forfeit";
        if(!cancellable && document.activeElement===cancelButton)stateText.focus({preventScroll:true});
        cancelButton.hidden = !cancellable;
        cancelButton.disabled = !!error;
        if(cancellable)setText(cancelButton,work.actionId==='frontier.secure'?'Cancel repair · lose the kit':
            work.actionId==='frontier.pack'?'Cancel packing · lose the fee':'Cancel timed work · spent inputs are lost');
        const first=crossingChoices({anchor:state.campaign.facts.anchor,surveyed:actor.facts.surveyed,
            kits:context.facts.kits,departure:departures.some(o=>o.status==='available')});
        const ready=new Set(work?[]:first);
        for(const [id,{card,button,previewText,requirements}] of cards) {
            const preview = evaluateAction(state, registry, id, context);
            card.hidden = !preview.visible;
            button.disabled = !enabled || !!error || !preview.eligible;
            if(!work && preview.eligible)ready.add(id);
            setText(previewText, `${preview.duration} min · ` + preview.outcomes.filter(o => o.chance > 0)
                .map(crossingOdds).join(" · ") +
                (preview.contributors.length ? ` · ${preview.contributors.join("; ")}` : "") +
                (id === "frontier.inspect" ? [] : preview.rolls).map(roll => ` · ${roll.label}: ` + roll.outcomes.filter(o => o.chance > 0)
                    .map(o => `${o.label} ${Math.round(o.chance * 100)}%`).join(" / ")).join(""));
            setText(requirements, preview.reasons.join(" "));
        }
        // Keep native buttons, keyboard order and open disclosures stable between ticks.
        let index=0,blocked=0;
        for(const id of ready){
            const card=cards.get(id)?.card;
            if(!card||card.hidden)continue;
            if(available.children[index]!==card)available.insertBefore(card,available.children[index]||null);
            index++;
        }
        for(const [id,{card}] of cards){
            if(ready.has(id)&&!card.hidden)continue;
            if(card.parentElement!==other)other.append(card);
            if(!card.hidden)blocked++;
        }
        other.hidden=blocked===0;
        setText(otherTitle,"Other routes & requirements · "+blocked);
        syncChildren(history,recent.slice(work||error||notice?0:1).map(receipt=>element("li",describe(receipt))));
    }
    render();
    return {render, panel};
}
