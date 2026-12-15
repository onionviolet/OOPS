import {storyRecap} from './lore_history_view.js';
import {kitChip} from './ui/kit.js';
import {formatDuration} from './number_format.js';
import {quoteJourney, journeyTitle} from './journey_quote.js';
import {LAYOUT_SPEC} from './layout_spec.js';

// Opening the owner of work already underway is navigation, not another assignment.
export function canOpenCurrentWorkStation(station,state,{location,nativeBusy=false,commands}={}){
    if(nativeBusy||station?.module!=='lotm'||state.simulation?.people.player?.location!==location)return false;
    if(state.pending?.some(j=>j.context.actorId==='player')||state.simulation.sessions?.player)return false;
    const jobs=(state.simulation.jobs||[]).filter(j=>j.actorId==='player'||j.participants?.includes('player'));
    return jobs.length>0&&jobs.every(j=>{const d=commands?.get(j.commandId);return j.actorId==='player'&&(j.commandId.startsWith('book.lotm.merit_')||j.commandId.startsWith('book.lotm.copy_file.'))&&d?.group==='book_lotm'&&d.location===location;});
}

// UIC127, PRS1: what the action list calls someone ("Talk to the suspicious man" gives "The suspicious man"), so Around you
// shows no name the character has not learned. '' when the line is not of that shape.
export const heardName = line => {const m = String(line || '').replace(/<[^>]*>/g, '').trim().match(/^(?:talk|speak|chat) (?:to|with) (.+?)[.!]?$/i); return m ? m[1][0].toUpperCase() + m[1].slice(1) : '';};

// UIC127: the ways out of a place, read from the same links the action list uses. A fight has none.
// `act` is the verb the player presses; `role` is the walk, with a warning where the far side is not safe.
// AK17: the minutes come from the journey quote, so the row shows what the walk charges and when it arrives.
export function placeExits(location, context, travelTimes = {}, pace = {}) {
    if (!location || LAYOUT_SPEC.placeList?.exits === false) return [];
    return (location.connected_locations || []).map(link => link.location)
        .filter(to => to && to.canBeStarted(context) && !to.is_challenge)
        .map(to => {
            const base = travelTimes[location.id]?.[to.id], safe = !!to.tags?.safe_zone;
            const quote = Number.isFinite(base) && base > 0 ? quoteJourney(base, pace) : null;
            return {id: `go:${to.id}`, name: to.name, safe, act: safe ? `Go to ${to.name}` : `Enter ${to.name}`,
                role: [quote ? `${formatDuration(quote.minutes)} away` : '', quote?.arriveAt ? `arrive ${quote.arriveAt.text}` : '', safe ? '' : 'Not safe'].filter(Boolean).join(' · '),
                title: journeyTitle(quote, formatDuration), pace: quote?.parts.map(part => part.source).join(' · ')};
        });
}

// PS107: a way out that is not a walk (a crossing to another world) joins Ways out from its owner. A source returns rows
// {id, name, role, act, run}. Crossings can also name the consequence in
// boardRole. Inspect keeps the full role and the action runs the owner's control.
const wayOutSources = new Map();
export function registerWayOut(source) {
    wayOutSources.set(source.id, source);
    return () => { if (wayOutSources.get(source.id) === source) wayOutSources.delete(source.id); };
}
export function extraWayOuts(frame) {
    const out = [];
    for (const s of wayOutSources.values()) { let found = []; try { found = s.rows(frame) || []; } catch { found = []; } for (const r of found) if (r?.id && r.name) out.push(r); }
    return out;
}

const rows = value => Array.isArray(value) ? value : [];
const admitted = row => row && row.id && row.known !== false && row.hidden !== true;
const firstSentence = text => String(text || '').trim().match(/^.*?[.!?](?:\s|$)/)?.[0].trim() || String(text || '').trim();
// PX46: a short account shows whole; a long one shows its first sentence with the rest behind More. The place head over the actions
// (PS192) and Around you both read it, so the line has one author.
export function placeAccount(description = '') {
    const text = String(description || '').trim();
    if (text.length <= 320) return {lead: text, rest: ''};
    const lead = firstSentence(text);
    return {lead, rest: text.slice(lead.length).trim()};
}
// PS192: the one word a row's button carries in the Here box, where the row already names its subject.
export function shortVerb(subject, action) {
    if (action.short) return action.short;
    const label = String(action.label || '');
    if (subject.kind === 'person') return /^(talk|speak|chat|meet)\b/i.test(label) ? label.split(/\s+/)[0] : label;
    if (subject.kind === 'exit') return label.split(/\s+/)[0] || label;
    return /^open\b/i.test(label) ? 'Open' : label;
}

// Read only the same observer-admitted frame used by villageFocus. No registry,
// schedule, danger or secret lookup belongs to this presentation leaf.
export function projectNearbyContext(frame = {}, selected = null, description = '') {
    const seen = new Set();
    const add = (source, kind) => rows(source).filter(admitted).filter(row => {
        if (row.id === 'projects' || seen.has(row.id)) return false;
        seen.add(row.id); return true;
    }).map(row => ({id:row.id,name:row.name,kind,role:row.role || row.description || '', boardRole:row.boardRole, title:row.title, pace:row.pace, safe:row.safe,
        traits:row.met === true ? rows(row.traits) : [],
        relationship:row.met === true ? row.relationship : null,
        memory:row.met === true ? storyRecap(frame.history || {}, row.id)?.line : null,
        // A source can give a row its own verbs (PS305: a noticed noun carries what the life can do with it); a way out gives its one door.
        actions:Array.isArray(row.verbs) ? row.verbs.map(v => ({id:`${row.id}:${v.id}`,label:v.label,short:v.short,run:v.run,disabled:!!v.disabled,reason:v.reason || ''}))
            : typeof row.run === 'function' ? [{id:`way:${row.id}`,label:row.act || row.name,run:row.run}] : rows(frame.actions).filter(admitted).filter(action => action.target === row.id)}));
    const people = add(frame.people, 'person');
    // PS305: what a person here would notice (a world's place source) joins the stations, after the ones that open something.
    const services = [...add(frame.services, 'service'), ...add(frame.things, 'station'), ...add(frame.noticed, 'station')];
    const exits = add(frame.exits, 'exit');
    const subjects = [...people, ...services, ...exits];
    const requested = frame.dialogue || selected;
    const subject = subjects.find(row => row.id === requested) || null;
    const summary = [people.length ? `${people.length} ${people.length === 1 ? 'person' : 'people'}` : '',
        services.length ? `${services.length} ${services.length === 1 ? 'service / station' : 'services / stations'}` : '',
        exits.length ? `${exits.length} ${exits.length === 1 ? 'way out' : 'ways out'}` : ''].filter(Boolean).join(' · ');
    return {place:frame.place || 'This place',people,services,exits,subjects,subject,
        selectedId:subject?.id || null,summary,description:String(description || '').trim(),
        // A short account shows whole; a long one shows its first sentence with the rest behind More (PX46).
        descriptionLead:placeAccount(description).lead,descriptionRest:placeAccount(description).rest,missing:!!requested && !subject};
}

// Multiple native commands can be waiting for the very same thing. Keep
// their own reasons on the controls and say the shared reason once above.
export function sharedBoardBlock(subjects) {
    const blocked=subjects.flatMap(subject=>rows(subject.actions)
        .filter(action=>action.disabled&&action.reason)
        .map(action=>({verb:shortVerb(subject,action),reason:action.reason})));
    if(blocked.length<2||!blocked.every(b=>b.reason===blocked[0].reason))return null;
    const verbs=[...new Set(blocked.map(b=>b.verb))].join(' / ');
    return {reason:blocked[0].reason,line:`${verbs} · ${blocked[0].reason}`};
}

// The overview keeps trip cost and danger. Inspection retains the arrival
// estimate and the full account, including non-travel crossings.
export function boardHint(subject,shared=null) {
    if(subject.kind==='exit') return subject.boardRole||subject.role.split(' · ').filter(part=>!part.startsWith('arrive ')).join(' · ');
    const reason=rows(subject.actions).find(a=>a.disabled&&a.reason)?.reason;
    if(reason&&reason!==shared?.reason)return reason;
    if(subject.kind==='person') return subject.role==='Village neighbor'||(subject.role==='Merchant' && /\btrader$/i.test(subject.name))?'':subject.role;
    if(subject.kind==='service' && !subject.actions.length) {
        return subject.name.toLowerCase().endsWith(subject.role.toLowerCase())?'':subject.role;
    }
    return '';
}

// The same trip can move between two columns. The wide view keeps the
// arrival time. The duration stays visible in both, with details on Inspect.
export function roadWalkHint(subject,inActions) {
    const words=inActions?subject.role:boardHint(subject);
    return words.replace(/ away(?= · arrive |$)/,'');
}

// The Village's authored introductions carry the occupation inside the
// name. Keep the whole introduction in inspection and the accessible name.
// Meet already says a visitor is new. Distinguish equal public roles by
// position in the visible list, without looking up names or absent people.
export function villageIntroduction(subject,hint,people=[]) {
    if(subject.kind!=='person')return null;
    if(subject.id?.startsWith('traveler_')&&hint&&hint===subject.role){
        if(subject.name==='Unmet traveler'){
            const peers=people.filter(p=>p.name===subject.name&&p.role===hint);
            const count=peers.length>1?' '+(peers.indexOf(subject)+1):'';
            const name=hint[0].toUpperCase()+hint.slice(1)+count;
            return {name,role:'',meet:'Meet '+hint+count,full:subject.name+', '+hint+count};
        }
        return {name:subject.name,role:hint.split(' ').at(-1),full:subject.name+', '+hint};
    }
    if(hint)return null;
    const match=/^([^,]+), the (?:village (elder|trader)|old (craftsman))$/.exec(subject.name);
    return match?{name:match[1],role:match[2]||match[3]}:null;
}

// Leave room for both navigation strips and the section heading. Estimate
// from the native list, whose position is independent of where the exits sit.
// Measuring the relocated group itself would cause it to switch back and forth.
function roomForWays(list,count,shortWalks) {
    const view=list.ownerDocument.defaultView;
    const scale=list.currentCSSZoom||1;
    const line=parseFloat(view.getComputedStyle(list).fontSize)*scale;
    const bounds=list.getBoundingClientRect();
    const space=view.innerHeight-view.scrollY-bounds.bottom;
    // In a narrow Actions column the estimate drops below the place name.
    // At the largest type even the warning or crossing can wrap again.
    const rows=bounds.width<(shortWalks?17:22)*line?5:bounds.width<27*line?4:
        view.matchMedia('(min-height:900px)').matches?3:2.5;
    return space>=line*(8+count*rows);
}

export function createNearbyContextView({choose,act,document:doc=globalThis.document} = {}) {
    const el=(tag,text='')=>{const n=doc.createElement(tag);n.textContent=text;return n;};
    const text=(n,value)=>{value=String(value||'');if(n.textContent!==value)n.textContent=value;};
    const node=el('section');node.className='nearby-context-view';node.setAttribute('aria-label','Around you');
    const summary=el('p');summary.className='nearby-context-summary';
    const placeLead=el('p'),place=el('details'),placeSummary=el('summary','More about this place'),placeBody=el('p');placeLead.className='nearby-place-lead';place.className='nearby-place-description';place.append(placeSummary,placeBody);
    const split=el('div');split.className='nearby-context-split';
    const list=el('div');list.className='nearby-context-list';list.setAttribute('aria-label','Known nearby subjects');
    const detail=el('section');detail.className='nearby-context-detail';detail.tabIndex=-1;detail.setAttribute('aria-label','Selected nearby subject');
    const navigation=el('nav');navigation.className='nearby-context-navigation';navigation.setAttribute('aria-label','Nearby inspection');
    const back=el('button'),previous=el('button','‹ Previous'),next=el('button','Next ›');for(const b of [back,previous,next])b.type='button';
    back.dataset.nearbyBack='';previous.dataset.nearbyPrevious='';next.dataset.nearbyNext='';navigation.append(previous,next);
    const title=el('h3'),role=el('p'),facts=el('p'),memory=el('p'),actions=el('div'),empty=el('p');actions.className='nearby-context-actions';
    detail.append(navigation,title,role,facts,memory,actions,back);split.append(list,detail);
    // PS120 (round 14): Around you folds to one line in the location box, "Here: 2 people · 6 stations · 3 ways out". Each
    // count opens its verb in the action list (Talk to someone, Move somewhere else); stations, with no single verb, and
    // Show all unfold the full list, so every subject, role and act stays one press away (PS129).
    const hereLine=el('p');hereLine.className='nearby-here-line';const hereLinks={};let expanded=false,lastArgs={};
    const openKind=(kind,selector)=>{const verb=selector&&doc.querySelector?.(`#location_actions_div ${selector}`);
        if(verb&&!verb.hidden&&verb.style?.display!=='none'){if(!verb.classList.contains('location_choice_dropdown_expanded'))verb.click();verb.scrollIntoView?.({block:'nearest'});verb.focus?.();return;}
        expanded=true;update(lastArgs);};
    // PS243: the Here line's counts are kit chips; the frame keeps its data-here-link names for its styles and probes.
    for(const [kind,selector] of [['people','.choice_dialogue'],['services',null],['exits','.choice_travel']]){const b=kitChip({label:'',run:()=>openKind(kind,selector)});b.dataset.hereLink=kind;hereLinks[kind]=b;}
    const showAll=kitChip({label:'',run:()=>{expanded=!expanded;update(lastArgs);}});showAll.dataset.hereLink='all';
    hereLine.append(el('span','Here:'),hereLinks.people,hereLinks.services,hereLinks.exits,showAll);
    const layoutSwitch=el('button','Village board');layoutSwitch.type='button';layoutSwitch.className='village-board-toggle';
    let boardMode=true,activeGroup='people',talkOrigin=null;
    const shortcuts=el('div');shortcuts.className='nearby-groups';shortcuts.setAttribute('role','group');
    shortcuts.setAttribute('aria-label','Village board sections');
    const tabs=new Map();
    for(const [kind,label] of [['people','People'],['services','Things'],['exits','Ways out']]) {
        const tab=el('button',label),count=el('span');tab.type='button';tab.dataset.boardGroup=kind;
        tab.append(count);
        tab.onclick=()=>{activeGroup=kind;update(lastArgs);};
        tabs.set(kind,{tab,label,count});shortcuts.append(tab);
    }
    layoutSwitch.onclick=()=>{boardMode=!boardMode;update(lastArgs);};
    node.append(summary,placeLead,place,hereLine,layoutSwitch,shortcuts,split,empty);
    const groups=new Map(),buttons=new Map(),rowOf=new Map(),verbButtons=new Map(),actionButtons=new Map();let model=null,lastPlace=null,returnId=null,missingNotice=false;
    const select=id=>{missingNotice=false;returnId=id || model?.selectedId || returnId;choose?.(id);};
    const move=direction=>{if(!model?.subjects.length)return;const index=model.subjects.findIndex(s=>s.id===model.selectedId);const target=model.subjects[(index+direction+model.subjects.length)%model.subjects.length];select(target.id);};
    previous.onclick=()=>move(-1);next.onclick=()=>move(1);
    const returnToList=()=>{select(null);buttons.get(returnId)?.focus();};
    back.onclick=returnToList;
    // Keyboard navigation is local and ignores inputs, commands and modified keys.
    const navigate=event=>{if(event.altKey||event.ctrlKey||event.metaKey||!event.target.dataset.inspectNearby)return;
        const delta={ArrowDown:1,j:1,ArrowUp:-1,k:-1}[event.key];if(!delta)return;
        event.preventDefault();
        if(!model.selectedId) {
            const visible=[...event.currentTarget.querySelectorAll('[data-inspect-nearby]')].filter(b=>b.getClientRects().length);
            const index=visible.indexOf(event.target);
            if(index>=0) select(visible[(index+delta+visible.length)%visible.length].dataset.inspectNearby);
        } else move(delta);
        buttons.get(returnId)?.focus();};
    list.addEventListener('keydown',navigate);
    // One set of travel controls. Only an idle board lends them to Actions.
    // Keep the original buttons, handlers and inspection return target across moves.
    const moveExits=after=>{
        const group=groups.get('exits');
        if(!group || (after ? group.previousElementSibling===after : group.parentNode===list))return;
        const focused=group.contains(doc.activeElement)?doc.activeElement:null;
        if(after) {
            after.after(group);
            group.addEventListener('keydown',navigate);
        } else {
            list.append(group);
            group.removeEventListener('keydown',navigate);
        }
        group.classList.toggle('village-ways',!!after);
        focused?.focus({preventScroll:true});
    };
    const resetBoard=()=>{
        moveExits(null);
        if(layoutSwitch.parentNode!==node)shortcuts.before(layoutSwitch);
        layoutSwitch.hidden=true;
    };
    // PS192: in the Here box each row carries its own verbs (Talk, Go, Open), so the box is the one list of who and what is here.
    const syncVerbs=(box,subject,here,introduction,talking)=>{
        const wanted=here?subject.actions:[],keys=new Set(wanted.map(a=>`${subject.id}\0${a.id}`));
        for(const b of [...box.children])if(!keys.has(b.dataset.verbKey)){verbButtons.delete(b.dataset.verbKey);b.remove();}
        for(const [i,a] of wanted.entries()){
            const key=`${subject.id}\0${a.id}`;let b=verbButtons.get(key);
            if(!b){b=el('button');b.type='button';b.dataset.nearbyVerb=a.id;b.dataset.verbKey=key;verbButtons.set(key,b);
                b.onclick=()=>{const now=model?.subjects.find(s=>s.id===subject.id)?.actions.find(x=>x.id===a.id);if(now&&!now.disabled){if(now.run)now.run();else act?.(now.id);}};}
            if(box.children[i]!==b)box.insertBefore(b,box.children[i]||null);
            const current=talking&&a.disabled&&a.id==='talk:'+subject.id;
            text(b,current?'Talking':shortVerb(subject,a));if(b.disabled!==!!a.disabled)b.disabled=!!a.disabled;b.title=a.reason||a.label;
            b.setAttribute('aria-label',current?'Talking with '+subject.name:introduction?.meet||a.label||subject.name);
        }
    };
    const update=({frame,selected=null,description='',here=false,heading,waysAfter}={})=>{
        const previousSpeaker=lastArgs.frame?.dialogue;
        const fromBoard=node.dataset.placeBoard==='true';
        lastArgs={frame,selected,description,here,heading,waysAfter};node.dataset.here=String(!!here);
        layoutSwitch.hidden=!(here&&(frame?.inVillage||frame?.road));
        text(layoutSwitch,frame?.road?'Road board':'Village board');
        if(!layoutSwitch.hidden&&heading&&layoutSwitch.parentNode!==heading.parentNode)heading.after(layoutSwitch);
        const board=!layoutSwitch.hidden&&boardMode;
        node.dataset.placeBoard=String(board);
        node.dataset.villageBoard=String(board&&!!frame?.inVillage);
        layoutSwitch.setAttribute('aria-pressed',node.dataset.placeBoard);
        const previousModel=model;model=projectNearbyContext({...frame,exits:[...rows(frame?.exits),...extraWayOuts(frame)]},selected,description);
        // An active conversation owns the selection. Show the directory and the
        // speaker without offering inspector navigation that cannot change it.
        const speaking=board&&!!frame?.dialogue;
        const shared=board?sharedBoardBlock(model.subjects):null;
        if(!previousSpeaker&&speaking&&node.contains(doc.activeElement))talkOrigin=doc.activeElement;
        // A side trip removes the focused Go. On a dead end, keep the way
        // back in reach even if the destination also has local services.
        const wayBack=fromBoard&&lastPlace!==model.place&&doc.activeElement?.dataset?.nearbyVerb?.startsWith('go:')
            &&model.exits.length===1&&model.exits[0].id==='go:'+lastPlace;
        if(!board||lastPlace!==model.place)talkOrigin=null;
        if(lastPlace!==model.place){place.open=false;returnId=null;missingNotice=false;lastPlace=model.place;activeGroup='people';list.scrollTop=0;detail.scrollTop=0;}
        if(model.missing)missingNotice=true;
        // PX46, UR147: the first sentence shows once; the disclosure holds only what follows it. No count line when there is nothing to count.
        text(summary,shared?.line||model.summary);summary.hidden=!shared;
        const count=(n,one,many)=>n?`${n} ${n===1?one:many}`:'';
        for(const [kind,words] of [['people',count(model.people.length,'person','people')],['services',count(model.services.length,'station','stations')],['exits',count(model.exits.length,'way out','ways out')]]){text(hereLinks[kind],words);hereLinks[kind].hidden=!words;
            hereLinks[kind].title=kind==='people'?'Opens Talk to someone in the actions':kind==='exits'?'Opens Move somewhere else in the actions':'Shows the stations and services here';}
        hereLine.hidden=!model.subjects.length||here;text(showAll,expanded?'Fold':'Show all');showAll.setAttribute('aria-expanded',String(expanded));
        node.dataset.compact=String(!here&&!expanded&&!model.subject&&!model.missing&&model.subjects.length>0);text(placeLead,model.descriptionLead);placeLead.hidden=!model.descriptionLead||here;
        text(placeBody,model.descriptionRest);place.hidden=!model.descriptionRest||here;text(back,`← ${model.place} overview`);
        // PS98: the pinned band's folded This place line reads these, so the counts have one author.
        // The frame re-measures when what this view holds changes shape (the centre split sizes the region to it).
        if(node.dataset.place!==model.place||node.dataset.placeSummary!==model.summary){node.dataset.place=model.place;node.dataset.placeSummary=model.summary;if(typeof CustomEvent==='function')doc.dispatchEvent?.(new CustomEvent('shell-content-change',{detail:{part:'around-you'}}));}
        node.dataset.selected=String(!!model.subject&&!speaking);node.dataset.selectionMissing=String(model.missing);
        // Nearby town walks have a short name and no danger warning. Leave
        // more space for a crossing, an unsafe area or a long place name.
        const shortWalks=frame?.road&&model.exits.every(row=>row.safe&&row.id.startsWith('go:')&&row.name.length<=15);
        const paths=board&&waysAfter&&model.exits.length&&(model.people.length||model.services.length)
            &&roomForWays(waysAfter,model.exits.length,shortWalks)?waysAfter:null;
        const available=[...tabs.keys()].filter(kind=>model[kind].length&&!(paths&&kind==='exits'));
        // A focused route must stay in the visible group when Actions runs
        // out of room. If the tab itself goes away, land on a name, never Go.
        const exits=groups.get('exits');
        const leavingTab=paths&&doc.activeElement===tabs.get('exits').tab;
        if(board&&!paths&&exits?.parentNode!==list&&exits?.contains(doc.activeElement))activeGroup='exits';
        if(board&&previousSpeaker&&!speaking)activeGroup='people';
        activeGroup=(!speaking&&available.find(kind=>model[kind].includes(model.subject))) ||
            (available.includes(activeGroup)?activeGroup:available[0]||'people');
        shortcuts.hidden=available.length<2;
        node.dataset.singleGroup=String(available.length===1);
        for(const [kind,label,subjects] of [['people',board?'People':'People here',model.people],['services',board?'Things':here?'Things here':'Services & stations',model.services],['exits','Ways out',model.exits]]){
            let group=groups.get(kind);if(!group){group=el('section');group.dataset.nearbyGroup=kind;const heading=el('h3'),body=el('div');group.append(heading,body);groups.set(kind,group);list.append(group);}
            group.hidden=!subjects.length;text(group.firstChild,`${label} · ${subjects.length}`);
            const {tab,label:shortLabel,count:tabCount}=tabs.get(kind);
            tab.hidden=!available.includes(kind);
            tab.setAttribute('aria-pressed',String(kind===activeGroup));
            text(tabCount,` · ${subjects.length}`);
            tab.setAttribute('aria-label',`${shortLabel} · ${subjects.length}`);
            group.dataset.current=String(kind===activeGroup);
            const body=group.lastChild;
            for(const [index,subject] of subjects.entries()){
                let button=buttons.get(subject.id);if(!button){button=el('button');button.type='button';button.append(el('strong'),el('small'));button.dataset.inspectNearby=subject.id;button.onclick=()=>select(subject.id);buttons.set(subject.id,button);
                    const made=el('div');made.className='nearby-row';const verbBox=el('span');verbBox.className='nearby-row-verbs';made.append(button,verbBox);rowOf.set(subject.id,made);}
                const row=rowOf.get(subject.id);
                if(body.children[index]!==row)body.insertBefore(row,body.children[index]||null);
                // Selection adds a detail pane. Keep the directory short beside it.
                const compact=board&&!(paths&&kind==='exits');
                let hint=compact?boardHint(subject,shared):subject.role;
                if(board&&shortWalks&&kind==='exits')hint=roadWalkHint(subject,!!paths);
                const talking=speaking&&frame.road&&subject.kind==='person'&&subject.id===frame.dialogue;
                if(talking)hint='';
                const introduction=compact&&frame.inVillage&&villageIntroduction(subject,hint,model.people);
                syncVerbs(row.lastChild,subject,here,introduction,talking);
                if(button.disabled!==speaking)button.disabled=speaking;
                text(button.firstChild,introduction?.name||subject.name);
                const subline=introduction?introduction.role:hint;
                text(button.lastChild,subline);button.lastChild.hidden=!subline;
                if(introduction){
                    button.dataset.villageIntroduction='true';
                    button.setAttribute('aria-label',introduction.full||subject.name);
                }else if(button.dataset.villageIntroduction){
                    delete button.dataset.villageIntroduction;button.removeAttribute('aria-label');
                }
                if(kind==='exits')row.classList.toggle('nearby-unsafe',subject.safe===false);
                button.dataset.nearbyKind=subject.kind;button.setAttribute('aria-pressed',String(subject.id===model.selectedId));button.title=subject.title || (speaking?subject.name:subject.kind==='exit'?`${subject.name}: see the way there`:`Inspect ${subject.name}`);
            }
        }
        moveExits(paths);
        if(leavingTab||wayBack)buttons.get(model.exits[0].id)?.focus({preventScroll:true});
        let removedFocus=false;for(const [id,button] of buttons)if(!model.subjects.some(s=>s.id===id)){removedFocus ||= doc.activeElement===button;rowOf.get(id)?.remove();rowOf.delete(id);for(const key of [...verbButtons.keys()])if(key.startsWith(`${id}\0`))verbButtons.delete(key);button.remove();buttons.delete(id);}
        const subject=model.subject;detail.hidden=!subject||speaking;
        // PX90: the populated Village list already shows what can be inspected.
        empty.hidden=!!subject || (frame?.inVillage===true && model.subjects.length>0 && !missingNotice);
        text(empty,missingNotice?'That subject is no longer available here. Choose another known subject.':model.subjects.length?'Choose someone or something here to inspect.':(model.description?'Nothing here to pick out just now.':'Nothing here to inspect yet. Talk to someone in Local actions to meet them.'));
        if(subject){text(title,subject.name);text(role,subject.role);role.hidden=!subject.role;
            const known=[subject.pace||'',subject.traits.length?`Known traits: ${subject.traits.join(', ')}`:'',subject.relationship?`Relationship: ${subject.relationship}`:''].filter(Boolean).join(' · ');
            text(facts,known);facts.hidden=!known;text(memory,subject.memory);memory.hidden=!subject.memory;
            previous.hidden=next.hidden=model.subjects.length<2;
        }
        const wanted=subject?.actions||[];
        for(const [id,button] of actionButtons)if(!wanted.some(a=>a.id===id)){removedFocus ||= doc.activeElement===button;button.remove();actionButtons.delete(id);}
        for(const [index,action] of wanted.entries()){
            let button=actionButtons.get(action.id);if(!button){button=el('button');button.type='button';button.dataset.focusAction=action.id;
                button.onclick=()=>{const current=model.subject?.actions.find(a=>a.id===action.id);if(current&&!current.disabled){if(current.run)current.run();else act?.(current.id);}};actionButtons.set(action.id,button);}
            if(actions.children[index]!==button)actions.insertBefore(button,actions.children[index]||null);
            text(button,action.label);if(button.disabled!==!!action.disabled)button.disabled=!!action.disabled;button.title=action.reason||'';
        }
        // A disappearing subject must not strand keyboard focus in a removed detail.
        // UIC127: with a row picked the list is one narrow column, so keep the picked row in sight.
        if(subject&&!speaking&&previousModel?.selectedId!==subject.id) {
            const picked=buttons.get(subject.id);
            if(list.contains(doc.activeElement) && !picked?.getClientRects?.().length) back.focus();
            else picked?.scrollIntoView?.({block:'nearest'});
        }
        if(removedFocus || (!subject && previousModel?.subject && detail.contains(doc.activeElement))) (buttons.get(returnId)||buttons.values().next().value||node).focus();
        // The center returns before Here enables Talk. Finish that return on
        // this redraw only if the player is still at the center's fallback.
        if(talkOrigin&&!speaking) {
            if(doc.activeElement?.id==='location_actions_div'&&talkOrigin.isConnected&&!talkOrigin.disabled&&talkOrigin.getClientRects().length)talkOrigin.focus({preventScroll:true});
            talkOrigin=null;
        }
        return model;
    };
    node.tabIndex=-1;
    return {node,update,returnToList,resetBoard,get boardMode(){return boardMode;},destroy:()=>{resetBoard();node.remove();}};
}
