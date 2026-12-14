import {setText} from '../dom_sync.js';
import {kitElement} from './kit.js';
import {pupilChoices,assessmentId,pupilToday} from '../read_models/hp_pupil.js';
import {registerLocalClockSource} from '../today_strip.js';
import {formatCalendar,resolveWorldCalendar} from '../world_calendar.js';
import {readPort} from '../ui_ports.js';

export function registerPupilClock(read) {
    return registerLocalClockSource(()=>{
        const view=read();
        if(!view?.pupil)return null;
        const state=readPort('expansion');
        if(state?.actors?.player?.worldId!=='book.hp.school.world')return null;
        const day=resolveWorldCalendar(state);
        return day?{clock:formatCalendar(day,{time:true}),date:day.label,commitment:pupilToday(view)}:null;
    });
}

function line(node, text) {
    setText(node,text || '');
    node.hidden=!text;
}

// Keep each action in its original DOM row. Its disclosure, repeat button
// and keyboard target survive changes to the clock and the pupil's stock.
export function createPupilStudy(run) {
    const element=kitElement('section','pupil-study');
    element.dataset.pupilStudy='';
    const groups=new Map();
    const option=kitElement('div','pupil-option'), more=kitElement('details','pupil-offer'), summary=kitElement('summary');
    const description=kitElement('p'), reason=kitElement('p'), choose=kitElement('button');
    choose.type='button';
    choose.dataset.structuredExtension=assessmentId;
    more.append(summary,description,reason);
    option.append(more);
    function group(id){
        if(groups.has(id))return groups.get(id);
        const section=kitElement('section','pupil-group'), head=kitElement('header');
        const title=kitElement('h4'), status=kitElement('span'), hint=kitElement('p','pupil-hint');
        const list=kitElement('div'), next=kitElement('p','pupil-next');
        section.dataset.pupilGroup=id;
        head.append(title,status);
        section.append(head,hint,list,next);
        element.append(section);
        const value={section,title,status,hint,list,next};
        groups.set(id,value);
        return value;
    }
    function update(view) {
        const {groups:sections,rows,offer}=pupilChoices(view);
        for(const [id,g] of groups)g.section.hidden=!sections.some(s=>s.id===id);
        for(const [index,data] of sections.entries()){
            const g=group(data.id);
            if(element.children[index]!==g.section)element.insertBefore(g.section,element.children[index] || null);
            g.section.hidden=!data.ids.length&&!data.next&&!data.hint;
            setText(g.title,data.title);
            setText(g.status,data.status);
            line(g.hint,data.hint);
            line(g.next,data.next);
        }
        if(offer) {
            const parent=group(view.pupil.repair.learned?'glass':'lessons').section;
            if(option.parentElement!==parent)parent.append(option);
            const home=view.pupil.repair.learned?option:more;
            if(choose.parentElement!==home){
                if(home===option)option.prepend(choose);
                else more.append(choose);
            }
            setText(summary,view.pupil.repair.learned?'What it costs':'Assessment after glass repair');
            setText(description,offer.description);
            line(reason,offer.reasons?.join(' '));
            setText(choose,'Opt in to assessment');
            choose.disabled=!view.canWrite||!offer.eligible;
            choose.onclick=()=>run({type:'adopt-extension',id:offer.id,revision:offer.revision,contentHash:offer.contentHash});
        } else if(option.parentElement)option.remove();
        return {
            offer,
            repairBench:view.pupil.repair.learned ? groups.get('glass')?.section : null,
            row(id){
                const spec=rows.get(id);
                return spec && {...spec,home:groups.get(spec.section).list};
            },
            order(cards) {
                for(const data of sections){
                    const {list}=groups.get(data.id);
                    data.ids.forEach((id,i)=>{
                        const card=cards.get(id)?.card;
                        if(card && list.children[i]!==card)list.insertBefore(card,list.children[i] || null);
                    });
                }
            }
        };
    }
    return {element,update};
}
