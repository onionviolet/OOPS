// Optional authored Shadow Slave episode. Chapter evidence and authored timings
// are recorded in docs/representations/evidence/shadow-river-2026-12-03/.
import {formatDuration} from '../number_format.js';

const PACK='book.ss.river';
const id=name=>`${PACK}.${name}`;
const world=id('world');
const nephis=id('nephis');
const cassie=id('cassie');
const key=name=>JSON.stringify({id:id(name)});
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const all=(...conditions)=>({all:conditions});
const has=name=>eq(`knowledge.${id(name)}.understood`,true);
const flag=(name,value,actor='player')=>({type:'fact',scope:'actor',actor,key:id(name),value});
const said=(name,value,actor='player')=>({type:'knowledge',actor,key:id(name),stage:'understood',value});
const stock=(name,amount,actor='player')=>({type:'item',actor,key:key(name),amount});
const move=(name,actor='player')=>({type:'relocate',actor,location:id(name)});
const present=all(eq('actor.life','alive'),eq('native.alive',true),eq('native.ready',true),
    eq('body.ownerId','player'),eq('body.controllerId','player'));
const body=actor=>({id:actor+'.body',ownerId:actor,controllerId:actor,form:'human',lifeStage:'adult',hands:2,mobile:true});
const person=(name,actor,location)=>({id:actor,revision:1,label:name,worldId:world,location:id(location),
    inventory:'simulation',provision:false,body:body(actor),vitals:{health:100,max_health:100,stamina:100,max_stamina:100}});
const location=(name,label,description,underRoof=false)=>({id:id(name),label,description,underRoof});
const command=(name,label,at,description,extra={})=>({id:id(name),revision:1,label,location:id(at),
    worldId:world,group:'structured_local',actorId:'player',audience:['$actor'],requires:present,
    costs:[],effects:[],description,once:true,...extra});
const passage=(name,label,at,to,description,duration,effects,{partner=null,terms=present}={})=>
    command(name,label,at,description,{duration,requires:terms,completionRequires:terms,
        completionCoLocated:!!partner,completionFailure:'refund',cancellation:'refund',reservationReturns:1,
        ...(partner?{targetId:partner,coLocated:true}:{}),
        effects:[move(to),...(partner?[move(to,partner)]:[]),...effects]});
const talk=(name,label,at,partner,description,requires,effects)=>command(name,label,at,description,
    {targetId:partner,coLocated:true,requires:all(present,requires),effects});

const knownBefore=eq(`target.actor.${id('recognizes')}`,true,'She has to recognize you from the journey.');
const recognitionLost=eq(`target.actor.${id('recognizes')}`,false);
const noAccess=eq(`actor.${id('spell_access')}`,false);
const hasBell=eq(`actor.${id('bell_active')}`,true);

export const shadowSlaveRiver={
    schema:2,id:PACK,revision:1,title:'Shadow Slave · A passage on the Great River',
    description:'An authored episode as Sunny in the Third Nightmare. Read the watermarks and see who remembers the crossing.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
    world:{id:world,label:'Shadow Slave · Great River episode'},
    locations:[
        location('seed','Waking ruins · Nightmare Seed','Sunny and Nephis face the entrance to the Third Nightmare.'),
        location('upper','Great River · Upper mooring','The upstream mark lies farther into the River’s future.'),
        location('lower','Great River · Lower landing','This downstream landing lies earlier in the River’s past.'),
        location('threshold','Estuary threshold','The final crossing lies beyond the ordinary watermarks.'),
        location('ruins','Waking ruins · Return','The ruins where the survivors wake after the Nightmare.'),
        location('shop','Bastion · A quiet shop','A later appointment with Cassie in Bastion.',true),
    ],
    sources:[{id:id('shadow_bond'),revision:1,label:'Shadow Bond',kind:'trait',origin:'acquired',grants:[]}],
    items:[
        {id:id('cassie_note'),label:'Cassie’s note to herself',description:'An appointment that can outlast the sender’s memory of making it.',value:0},
        {id:id('silver_bell'),label:'Silver Bell',description:'One manifested Memory that Sunny can still call after the crossing.',value:0},
    ],
    starts:[{id:id('start'),locationId:id('seed'),body:{...body('player'),id:id('sunny_body')},
        description:'An authored Sunny seat covering a brief portion of the Third Nightmare and selected encounters afterward.',
        effects:[flag('recognizes',true,nephis),flag('spell_access',true),flag('true_name_present',true),flag('bell_active',false),
            {type:'source',sourceId:id('shadow_bond'),operation:'grant',origin:'acquired',awakened:true,active:true},
            said('nephis_intro','Nephis came to the Seed with you.'),
            said('shared_history','I know Sunny as the companion I entered with.',nephis),
            said('shared_history','I remember entering the trial with Nephis.'),
            stock('cassie_note',1,cassie)]}],
    simulation:{people:[person('Nephis',nephis,'seed'),person('Cassie',cassie,'shop')],events:[],commands:[
        passage('enter','Enter the Third Nightmare','seed','upper',
            'Cross bodily with Nephis. The waking departure is the reference for this journey.',3,
            [said('entered','We came into the Nightmare in our own bodies and reached the upper mooring.')],{partner:nephis}),
        passage('downstream','Follow the current to the lower landing','upper','lower',
            'Travel downstream toward an earlier River mark. You and Nephis still spend time making the crossing.',5,
            [said('downstream_record','We passed from the later mark to the earlier landing.')],{partner:nephis,terms:all(present,has('entered'))}),
        passage('upstream','Row back to the upper mooring','lower','upper',
            'Return upstream to the same later mark. The time you have lived keeps moving forward.',7,
            [said('upstream_record','We returned to the same upper mooring after rowing back from the lower landing.')],{partner:nephis}),
        talk('check_recognition','Ask Nephis to recall the lower landing','upper',nephis,
            'Compare what the two of you recall after rowing back to the upper mooring.',all(has('upstream_record'),knownBefore),
            [said('before_account','Nephis recalls the lower landing and remembers making the crossing with me.'),
                said('shared_history','I remember Sunny rowing back from the lower landing with me.',nephis)]),
        passage('estuary','Continue toward the Estuary','upper','threshold',
            'Leave the mooring with Nephis and proceed to the end of the Nightmare.',4,[],
            {partner:nephis,terms:all(present,has('before_account'))}),
        command('return','Wake in the ruins','threshold',
            'Play the closing crossing and return to the waking ruins.',{
                targetId:nephis,coLocated:true,effects:[move('ruins'),move('ruins',nephis),
                    flag('spell_access',false),flag('true_name_present',false),flag('recognizes',false,nephis),
                    said('shared_history','I cannot recall the traveler in front of me as a companion.',nephis),
                    said('returned','Something tore away my ties as the Nightmare collapsed. My body woke in the ruins.'),
                    said('communicator','The damaged communicator still gives our departure time. By that reading no waking time passed between leaving and returning.')]}),
        talk('old_name','Tell Nephis your name','ruins',nephis,
            'See whether the name brings back the journey you made together.',recognitionLost,
            [said('recognition_failure','Nephis hears my name, asks who I answer to, and still does not place me.'),
                said('failed_recall','The name he gave me does not bring back a shared journey.',nephis)]),
        talk('affiliation','Give your current affiliation','ruins',nephis,
            'Answer her question with a present-day fact she can use.',has('recognition_failure'),
            [said('affiliation_record','Nephis accepts that I am an Evacuation Army envoy. She still treats me as someone she has just met.'),
                said('current_contact','I have met a man who identifies himself as an envoy of the Evacuation Army.',nephis)]),
        command('try_runes','Call for the Spell’s runes','ruins',
            'Check whether the system you relied on in the Nightmare still answers.',{
                requires:all(present,noAccess),effects:[said('runes_failure','I called for the runes. The Spell did not answer.')]}),
        command('check_bond','Examine your old Shadow Bond','ruins',
            'Check what has changed in the bond you carried into the Nightmare.',{
                requires:all(present,eq(`faculty.${id('shadow_bond')}.active`,true),eq(`actor.${id('true_name_present')}`,false)),
                effects:[said('bond_failure','Shadow Bond is still part of me. The True Name that made the old bond possible is gone.')]}),
        command('call_crown','Try the Crown of Twilight','ruins',
            'Try to call a Memory you could summon before the Nightmare ended.',{
                requires:all(present,noAccess),effects:[said('crown_failure','The Crown of Twilight does not answer my summons.')]}),
        command('call_bell','Manifest the Silver Bell','ruins','Test a different Memory. The bell occupies a real place in your bag while manifested.',{
            once:false,requires:all(present,{not:hasBell}),effects:[stock('silver_bell',1),flag('bell_active',true),
                said('bell_answer','The Silver Bell answered. I held it in my own hand.')]}),
        command('dismiss_bell','Dismiss the Silver Bell','ruins','Let the manifested bell go. You can still summon it in the ruins.',{
            location:null,once:false,visibleWhen:hasBell,requires:all(present,hasBell),effects:[stock('silver_bell',-1),flag('bell_active',false)]}),
        passage('later_meeting','Continue to your later meeting in Bastion','ruins','shop',
            'Skip ahead to a later meeting. The time you spent on the River has already been recorded.',2,
            [said('cassie_intro','Cassie brought a message to the shop.')],
            {terms:all(present,has('affiliation_record'))}),
        talk('read_note','Ask how Cassie found you','shop',cassie,'Ask about the note she brought to the appointment.',
            {fact:`target.item.${key('cassie_note')}`,op:'gte',value:1},
            [said('surviving_note','Cassie followed her own note to find me. She knows who it names and cannot remember writing it.'),
                said('later_contact','I followed a note in my own name to meet Sunless. I cannot recall making the appointment.',cassie)]),
    ]},
    presentation:{people:{[nephis]:{introductionKnowledgeKey:id('nephis_intro')},[cassie]:{introductionKnowledgeKey:id('cassie_intro')}},
        status:[['before_account','Earlier recognition'],['returned','Return'],['communicator','Communicator'],
            ['recognition_failure','Recognition'],['affiliation_record','New introduction'],['runes_failure','Spell'],
            ['bond_failure','Shadow Bond'],['crown_failure','Crown of Twilight'],['bell_answer','Silver Bell'],['surviving_note','Surviving note']].map(([name,label])=>({id:id(name+'_status'),label,knowledgeKey:id(name)}))},
};

// The River coordinate follows the actual location. Elapsed time comes from
// native knowledge timestamps, including any idle time at one position.
export function shadowRiverStatus(state,record){
    if(record.packId!==PACK)return [];
    const {knowledge,people}=state.simulation;
    const notes=knowledge.player;
    const entered=notes[id('entered')];
    if(!entered)return [];
    const returned=notes[id('returned')];
    const elapsed=(returned?.at??state.clock)-entered.at;
    const place=people.player.location;
    const mark=place===id('upper')?'Upper mooring · later River mark':place===id('lower')?'Lower landing · earlier River mark':'Estuary threshold';
    return [
        {label:'River position',value:returned?'Outside the River':mark},
        {label:'Your elapsed time in the River',value:elapsed?formatDuration(elapsed):'0 min'},
        {label:'Waking-world reference',value:returned?'Same as the departure reading':'Departure reading held for comparison'},
    ];
}
