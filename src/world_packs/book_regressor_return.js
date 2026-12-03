// Supplied English chapters 1, 5–7. Data is a single authored run across
// the second return. The two existing comparison packs keep their old pins.
import {REGRESSOR_INSTRUCTION} from './book_regressor_method.js';
import {REGRESSOR_PACK as pack,REGRESSOR_WORLD as world,REGRESSOR_SITUATION as situationId,regressorId as id} from '../regressor_return.js';

const youngHoon=id('young_hoon'),jeon=id('jeon');
const energyId=id('dragon_vein');
const key=name=>JSON.stringify({id:id(name)});
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const ge=(fact,value,reason)=>({fact,op:'gte',value,...(reason?{reason}:{})});
const all=(...rules)=>({all:rules});
const phase=value=>eq(`situation.${situationId}.phase`,value);
const advance=(from,to)=>({type:'situation',situationId,operation:'advance',expected:[from],phase:to});
const own=all(eq('actor.life','alive'),eq('native.alive',true),eq('native.ready',true),eq('body.ownerId','player'),eq('body.controllerId','player'));
const move=name=>({type:'relocate',location:id(name)});
const fact=(name,value)=>({type:'fact',scope:'world',key:id(name),value});
const body=(key,value)=>({type:'body',key,value});
const stock=(name,amount)=>({type:'item',key:key(name),amount});
const note=(name,value,kind='observation',attributedTo='player')=>({type:'knowledge',key:id(name),stage:'understood',value,
    basis:{kind,attributedTo,situationId}});
const learned=eq(`knowledge.${id('method')}.understood`,true,'You have not yet learned the paired method.');
const hasForm=eq(`knowledge.${id('prior_form')}.understood`,true,'Complete the form in the older body before you move on.');
const held=(name,reason)=>ge(`item.${key(name)}`,1,reason);
const steady=eq('body.breathControl',true,'Rehearse the unpowered movement in this body first.');
const qi=ge(`energy.${energyId}.reserve`,2,'This body needs 2 internal Qi for the full form.');
const breathe=amount=>({type:'energy',energyId,operation:'recover',amount});
const useQi={type:'energy',energyId,operation:'use',output:2,control:1};
const local=(name,label,where,visibleWhen,description,needs,effects,extras={})=>({id:id(name),revision:1,label,description,
    worldId:world,location:id(where),actorId:'player',group:'structured_local',audience:['$actor'],once:true,visibleWhen,
    requires:all(own,visibleWhen,...needs),effects,costs:[],...extras});
const timed=(name,label,where,visibleWhen,description,duration,needs,effects,{costs=[],completion=needs}={})=>local(name,label,where,
    visibleWhen,description,needs,effects,{duration,costs,cancellation:'refund',reservationReturns:1,completionCoLocated:true,
        completionRequires:all(own,visibleWhen,...completion),completionFailure:'refund'});
const item=(name,label,description)=>({id:id(name),label,description,value:0});
const person=(actor,label,place)=>({id:actor,revision:1,label,worldId:world,location:id(place),inventory:'simulation',provision:false,
    body:{id:actor+'.body',ownerId:actor,controllerId:actor,form:'human',hands:2,mobile:true},vitals:{health:50,max_health:50,stamina:40,max_stamina:40}});
const finishForm=(which,where,era,tool,message)=>timed(which,'Complete the Severing Mountain form',where,phase(era),
    'Use the same form with the tool and breathing control you have now. One pass spends 2 internal Qi.',2,
    [learned,held(tool,'You need the practice tool available in this life.'),steady,qi],[note(which,message)],
    {costs:[useQi],completion:[learned,held(tool),steady]});

export const regressorReturnLife={
    schema:2,id:pack,revision:1,title:'A Regressor’s Tale of Cultivation · Seo’s second return',
    description:'An authored passage from Seo’s first morning in the strange forest to his last winter, and back.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
    world:{id:world,label:'A Regressor’s Tale of Cultivation · Seo’s second return'},
    locations:[
        {id:id('forest'),label:'Forest · The first morning',description:'The stranded travelers gather in the forest where they first arrived.',underRoof:false},
        {id:id('court'),label:'Practice court · Years later',description:'Young-hoon has worked out a method for Seo to practice.',underRoof:false},
        {id:id('sickroom'),label:'Sickroom · The last winter',description:'Seo’s body is failing after a lifetime of practice.',underRoof:true},
    ],
    starts:[{id:id('start'),locationId:id('forest'),description:'Begin on the first morning of the second narrated life. The later years are compressed into short scenes.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true,
            ageBand:'arrival',breathControl:false},
        effects:[{type:'situation',situationId,operation:'begin'},{type:'energy',energyId,operation:'learn'},fact('marked',false),
            note('jeon_intro','Jeon calls for Deputy Manager Seo. The others are only just finding their feet.')]}],
    items:[item('court_staff','Practice staff','A tool from your later years at the court.'),
        item('branch','Forest branch','A branch found again in the present forest.'),
        item('root','Yellow bamboo root','The root feeds this body’s current internal Qi.')],
    simulation:{people:[person(jeon,'Jeon Myeong-hoon','forest'),person(youngHoon,'Kim Young-hoon','court')],events:[],
        situations:[{id:situationId,revision:1,label:'Seo’s second return',context:{worldId:world,instanceId:id('arrival'),
            continuityId:id('life_comparison'),eraId:id('second_arrival'),regionId:id('forest')},
            initialPhase:'opening',phases:['opening','court','illness','returned'],participants:['player',youngHoon,jeon],
            privateTruth:{terminalIllness:true}}],
        energies:[{id:energyId,revision:1,label:'Internal Qi',capacity:4,output:2,control:1,
            efficiencyNumerator:1,efficiencyDenominator:1,strainLimit:0,strainPerUse:0}],
        commands:[
            local('mark_tree','Scratch a mark in the bark','forest',phase('opening'),
                'Leave an original trail mark near where you woke.',[],[fact('marked',true),note('trail_mark','I made a mark in the bark on the first morning.')]),
            timed('later_years','Continue to your years of study','forest',phase('opening'),
                'Skip the intervening years and go to the court where Young-hoon teaches you.',3,[],
                [move('court'),advance('opening','court'),body('ageBand','older'),note('young_hoon_intro','Young-hoon devised a sword method and breathing order suited to you.')]),
            local('learn','Learn the paired method from Young-hoon','court',phase('court'),
                'Watch the sequence and listen to how it fits the Dragon Vein breathing order.',[],
                [note('method',REGRESSOR_INSTRUCTION,'instruction',youngHoon)],{targetId:youngHoon,coLocated:true}),
            timed('prior_practice','Rehearse in your trained body','court',phase('court'),
                'Years of practice give this body a steady breath and a working reserve.',3,[learned],
                [body('breathControl',true),stock('court_staff',1),breathe(4)]),
            finishForm('prior_form','court','court','court_staff','I finished the full form with the staff in my practiced body.'),
            timed('last_winter','Go to your room in the last winter','court',phase('court'),
                'Years pass. The familiar illness has left you too weak to keep practicing.',2,[hasForm],
                [move('sickroom'),advance('court','illness'),body('ageBand','last_winter'),
                    note('illness','My old body is failing from the illness I remember. I still know Young-hoon’s lesson.')]),
            local('close_eyes','Close your eyes at the end of this life','sickroom',phase('illness'),
                'Finish the last winter and face what comes afterward.',[learned,hasForm],[]),
            timed('gather_branch','Pick up a fallen branch','forest',phase('returned'),
                'Find a practice tool on the first morning again.',1,[],[stock('branch',1)]),
            timed('warm_up','Rehearse the unpowered form','forest',phase('returned'),
                'Recall the breathing order and find where this body loses control.',2,[learned,held('branch','Find a branch first.')],
                [body('breathControl',true),note('adapted','After practice with the branch, I can hold the form steady in this body.')]),
            timed('gather_root','Gather the yellow bamboo root','forest',phase('returned'),
                'Find the root in this morning’s forest.',2,[],[stock('root',1)]),
            timed('circulate_root','Circulate the root with Dragon Vein Qi','forest',phase('returned'),
                'Spend this life’s root to build 2 internal Qi. Canceling returns the root.',3,[learned,steady,held('root','Gather the yellow bamboo root first.')],
                [breathe(2),note('root_used','I spent the gathered root to build enough Qi for one pass.')],{costs:[stock('root',-1)],completion:[learned,steady]}),
            finishForm('returned_form','forest','returned','branch','I finished the same form with a forest branch and Qi built up in this body.'),
        ]},
    presentation:{people:{[jeon]:{introductionKnowledgeKey:id('jeon_intro')},[youngHoon]:{introductionKnowledgeKey:id('young_hoon_intro')}},
        status:[['return_note','The forest again'],['method','Dragon Vein Qi Method'],['trail_mark','First morning'],['prior_form','Earlier form'],
            ['illness','Last winter'],['adapted','This body’s practice'],['root_used','This body’s reserve'],['returned_form','Returned form']]
            .map(([name,label])=>({id:id(name+'_status'),label,knowledgeKey:id(name)}))},
};
