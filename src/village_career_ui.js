import {moneyText} from './reveal_chain.js';
import {registerWorkspaceModule, workspaceOwns, unregisterWorkspaceModule, openWorkspaceModule} from './workspace_layout.js';
import {decorateActionComponents} from './ui_components.js';
import {CAREER_RANKS,KIT_DEBT,quoteVillageKit,villagePromotionRequirements,villageColleagueMemory,WATCHCRAFT_BOOK,villageWatchcraftPay,WATCHCRAFT_PRACTICE,PATROL_BASE_PAY,patrolPayText, recruitMemory, TEACHING_TERMS} from './village_career.js';
const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};

function watchcraftNext(state, study) {
    if (state.loan?.status === 'active') {
        if (study.executable) return `Finish this round for ${patrolPayText(PATROL_BASE_PAY,villageWatchcraftPay(state))}. Leaving early pays nothing.`;
        return study.known && !study.practiced
            ? `Finish this round for ${moneyText(50)}. Rehearse Watchcraft before the next round to earn the report bonus.`
            : `Finish this round for ${moneyText(50)}. The report bonus requires learned and rehearsed Watchcraft when you take the kit.`;
    }
    if (state.loan) {
        return state.debt
            ? 'Settle the kit debt with Tessa before taking another patrol.'
            : 'Return the lantern and baton to Tessa. A returned kit from a completed shift counts toward promotion.';
    }
    if (study.nextPatrol) return `Find work → Patrol. Borrow Tessa’s lantern and baton to put Watchcraft to work. A full round pays ${patrolPayText(PATROL_BASE_PAY,villageWatchcraftPay(state))}.`;
    if (study.known) return `Rehearse Watchcraft for five meditation minutes, then take another patrol. Until you rehearse, a full round pays ${moneyText(50)}.`;
    if (state.rank >= 1) return 'Learn Watchcraft from Tessa in person or from her notes, then rehearse it during Village meditation.';
    return 'Finish two patrols and return both kits. As a Dependable worker, you can ask Tessa to teach you Watchcraft.';
}
// Lives inside the native center menu, including the ongoing patrol display.
export function createVillageCareerControls({read,resolve,promote,notes,readNotes,practice,mentor,tutor}) {
    const panel=node('section');panel.id='village_career_controls';
    const title=node('h4'),status=node('p'),memory=node('p'),requirements=node('p'),study=node('p'),outcome=node('p'),buttons=node('div'),error=node('p');study.id='village_watchcraft_status';outcome.id='village_watchcraft_outcome';
    const junior=node('p');junior.id='village_mentor_status';panel.append(title,status,memory,requirements,study,outcome,junior,buttons,error);let signature='';decorateActionComponents(panel);
    // DRC11: a control held by the shared write/busy gate names that gate unless it passes its own reason.
    let held='';
    const action=(id,label,fn,disabled,reason='')=>{const b=node('button',label);b.type='button';b.id=id;b.disabled=disabled;reason||=held;if(disabled&&reason){b.dataset.disabledReason=reason;b.title=reason;}b.onclick=()=>{try{fn();error.textContent='';}catch(e){error.textContent=e.message;}render();};return b;};
    function render() {
        const v=read();panel.hidden=!v.visible;refreshShortcut();
        if(!v.visible)return;
        const s=v.state,next=JSON.stringify([s,v.path?.id,v.study,v.hasNotes,v.canWrite,v.busy,v.canTeach,v.recruitAlive]);
        if(next!==signature) {signature=next;title.textContent=`Village patrol · ${v.path?.name??CAREER_RANKS[s.rank]}`;
            status.textContent=s.loan?.status==='active'?`You have the borrowed lantern and baton. ${s.loan.teachingTerm==='time'?'You agreed to teach for this whole two-hour round without pay, and you cannot leave until the teaching is done.':`Finish the two-hour round for ${moneyText(50)} base pay; leaving early earns no shift credit.`}`:s.loan?`Kit ${s.debt?`debt: ${moneyText(50)}`:'return due'}. Return it before your next shift, or record a ${moneyText(50)} debt if you keep it.`:`In the Village, open Find work and choose “Take a loaned kit and patrol with Tessa”. She lends you a lantern and baton. Each full round pays ${moneyText(50)} base; the report bonus is shown below.`;
            memory.textContent=villageColleagueMemory(s);
            const unmet=villagePromotionRequirements(s);
            requirements.textContent=v.path?.description??(s.rank===2?'Mentor: open Growth to review your patrol paths.':`Next: ${CAREER_RANKS[s.rank+1]}. ${unmet.length?unmet.join(' '):'All requirements met. Ask Tessa for your promotion.'}`);
            const controls=[],disabled=!v.canWrite||v.busy;held=!v.canWrite?'Finish current work in the writable game tab.':v.busy?'Finish your current activity, work or occupation first.':'';
            const w=v.study,reportPay=PATROL_BASE_PAY+villageWatchcraftPay(s);
            study.textContent=w.executable?'Watchcraft ready on this round · loaned lantern and baton held.'
                :w.practiced?'Watchcraft rehearsed · ready when you borrow the patrol kit.'
                :w.known?`Watchcraft learned · ${w.practiceMinutes}/${WATCHCRAFT_PRACTICE} meditation minutes rehearsed.`:'Watchcraft still to learn.';
            outcome.textContent=watchcraftNext(s,w);
            junior.hidden=s.rank<2;
            junior.textContent=s.rank===2?`${recruitMemory(s)}${s.recruit?.soloRemaining?` ${s.recruit.covering?'Covered shift':'Solo round'}: ${s.recruit.soloRemaining}/120 minutes left. Pays ${moneyText(s.recruit.covering?50:10)} on return; progresses only while you are in Village.`:''}`:'';
            if(s.rank===2) {
                if(!s.recruit)controls.push(action('village_assign_recruit','Ask Tessa to assign Iona',()=>mentor('recruit'),disabled));
                else if(!v.recruitAlive)junior.textContent+=' Iona is no longer available for patrol.';
                else {
                    if(s.recruit.practiceMinutes<5) {
                        junior.textContent+=' Choose terms before teaching. Five shared teaching minutes block other activities; Time commits a fresh full two-hour shift. Paid mentor is the default.';
                        const labels={paid:`Paid mentor (default) · 5 teaching minutes · post pays +10 stipend · full round ${moneyText(reportPay+10)}`,pay:`Teach on your shift · 5 minutes · 10 lost wages, you worked less · full round ${moneyText(reportPay-10)}`,time:'Time · full fresh 120-minute teaching shift · no pay',favor:`Favor · 5 minutes · no coin cost · Iona owes one covered shift · full round ${moneyText(reportPay)}`,free:`Free · 5 minutes · no coin cost or obligation · full round ${moneyText(reportPay)}`};
                        // DRC11: the first failing condition, in the order a player meets them.
                        const teachReason=!v.canTeach?'Teach on your own Village patrol round, with no other work holding you.':!v.study.executable?'You need to have practiced Watchcraft, and to have the borrowed lantern and baton with you on this round.':s.loan?.teaching?'Teaching is already under way on this round.':'';
                        for(const term of TEACHING_TERMS)controls.push(action(`village_teach_${term}`,labels[term],()=>mentor(`teach:${term}`),!!teachReason,teachReason));
                    }
                    if(s.recruit.practiceMinutes===5 && s.recruit.soloRemaining===null) {
                        controls.push(action('village_recruit_solo',`Send Iona on a solo patrol · 120 Village minutes · +${moneyText(10)}`,()=>mentor('solo'),disabled));
                        if(s.recruit.favors)controls.push(action('village_recruit_cover',`Spend 1 favor · Iona covers 120-minute shift · +${moneyText(50)} · no player career credit`,()=>mentor('cover'),disabled));
                    }
                    if(s.recruit.tuition==='offered') {
                        junior.textContent+=` You can accept or decline the ${moneyText(5)} here.`;
                        if(s.recruit.favors)junior.textContent+=' Iona’s agreed shift favor remains available.';
                        controls.push(action('village_tuition_accept',`Accept Iona’s tuition · +${moneyText(5)} from her first solo stipend`,()=>mentor('tuition:accepted'),disabled));
                        controls.push(action('village_tuition_decline','Decline Iona’s tuition · no coins or obligation',()=>mentor('tuition:declined'),disabled));
                    }
                }
            }
            if(s.loan?.teaching)outcome.textContent={paid:`Paid mentor: full round ${moneyText(reportPay)} + 10 teaching stipend = ${moneyText(reportPay+10)}. Leaving early pays nothing.`,pay:`Taught on your shift: full round ${moneyText(reportPay)} − 10 lost wages (you patrolled less) = ${moneyText(reportPay-10)}. No fee paid to Iona.`,time:`Time: full fresh 120-minute shift earns no pay (${s.loan.teachingMinutes}/120).`,favor:`Favor: full round ${moneyText(reportPay)}, no coin cost. Completing the lesson earns one favor.`,free:`Free: full round ${moneyText(reportPay)}, no cost or obligation. Only the teaching minutes block other activities.`}[s.loan.teachingTerm];
            if(s.watchcraft.tutoring)outcome.textContent=`Tessa’s in-person instruction: ${s.watchcraft.tutorMinutes}/6 meditation minutes. Leaving pauses it; resume Village meditation. No coin cost.`;
            if(s.rank>=1 && !w.known && !s.watchcraft.tutoring)controls.push(action('village_watchcraft_tutor','Learn from Tessa in person · 6 meditation minutes · no book or coin cost',tutor,disabled));
            if(s.rank>=1 && !s.watchcraft.notesIssued)controls.push(action('village_watchcraft_notes',`Ask Tessa for ${WATCHCRAFT_BOOK}`,notes,disabled));
            if(s.watchcraft.issued && !w.known)controls.push(action('village_watchcraft_read','Read watchcraft notes · 6 minutes',readNotes,disabled||!v.hasNotes,disabled?'':'Carry Tessa’s watchcraft notes to read them.'));
            if(s.watchcraft.issued && !w.known && !v.hasNotes)outcome.textContent+=' Retrieve your notes from storage to read them.';
            if(w.known && !w.practiced)controls.push(action('village_watchcraft_practice','Rehearse watchcraft while meditating · 5 minutes',practice,disabled));
            if(s.loan && s.loan.status!=='active') {
                controls.push(action('village_return_kit','Return loaned kit',()=>resolve('return'),disabled));
                const quote=s.debt?null:quoteVillageKit(s);
                controls.push(s.debt?action('village_pay_debt',`Pay ${moneyText(KIT_DEBT)} kit debt`,()=>resolve('pay'),disabled):action('village_keep_kit',`Keep kit and record debt · ${moneyText(quote?.costs[0].amount)} owed to Tessa; patrols pause`,()=>resolve('keep',quote.fingerprint),disabled));
            }
            if(s.rank<2)controls.push(action('village_promotion',`Ask Tessa: ${CAREER_RANKS[s.rank+1]}`,promote,disabled||!!unmet.length,disabled?'':unmet.join(' ')));
            buttons.replaceChildren(...controls);
        }
        const host=document.getElementById('location_actions_div');if(host && !workspaceOwns(panel) && panel.parentElement!==host)host.append(panel);
    }
    const shortcut=node('button','Patrol blocked: return the loaned kit · Open Patrol & custody');shortcut.type='button';shortcut.id='village_patrol_custody_link';
    shortcut.onclick=()=>openWorkspaceModule('patrol');
    // G6: off the Village the shortcut leaves the page as well as being marked hidden, so no display rule on the
    // action list can show it in another life (the lead audit saw it in a dormitory; the exact cause was not traced).
    function refreshShortcut(){const v=read();shortcut.hidden=!v.visible||!v.state.loan||v.state.loan.status==='active';
        if(shortcut.hidden){if(shortcut.isConnected)shortcut.remove();return;}
        const host=document.getElementById('location_actions_div');if(host && shortcut.parentElement!==host)host.prepend(shortcut);}
    render();registerWorkspaceModule({id:'patrol',title:'Patrol & custody',node:panel,home:'right',eligible:()=>!panel.hidden});const timer=setInterval(render,250);return {render,destroy:()=>{clearInterval(timer);unregisterWorkspaceModule('patrol');panel.remove();shortcut.remove();}};
}
