// Ch161 p76–82, ch167 p76–82. Keeps the earned flower and story pins intact.
import {domainRegistry,registerDomain} from '../domain_registry.js';
import {extensionFact} from '../structured_pack_extensions.js';
import {all,eq,gte,itemKey,windowKit} from '../window_chain.js';
import {GU_LEAD,riLeadId as id} from './book_gu_lead_life.js';
import {GU_LEAD_LYCAN} from './book_gu_lead_lightning_lycan.js';
import {GU_LEAD_REFINEMENT} from './book_gu_lead_refinement.js';
import {GU_LEAD_TUSITA_FLOWER} from './book_gu_lead_tusita_flower.js';

export const TUSITA_STOCK=id('tusita_stock');
const worldId=id('world'), location=id('academy'), energyId=id('primeval'), sourceId=id('aperture');
const kit=windowKit({prefix:TUSITA_STOCK,energyId});
const {local,note,recover}=kit;
const containerId=local('flower');
const stone=itemKey(`${GU_LEAD_REFINEMENT}.primeval_stone`);
const flower=itemKey(`${GU_LEAD_TUSITA_FLOWER}.tusita_flower`);
const lycan=`${GU_LEAD_LYCAN}.hide_and_refill_from_the_tusita_flower`;
const refill=local('refill_from_storage');
const lycanNext=`${GU_LEAD_LYCAN}.count_the_dead_in_the_valley`;
const done=name=>eq(`completed.${name}`);
const held=gte(`item.${flower}`,1,'Hold the earned Tusita flower.');
const stock=(amount,where)=>gte(where==='flower'?`container.${containerId}.item.${stone}`:`item.${stone}`,amount,
    where==='flower'?`Store at least ${amount} stones in the flower first.`:`Carry ${amount} primeval stones first.`);
const ready=all(eq('actor.life','alive'),eq('native.ready'),eq('native.alive'),
    eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.mobile'),eq(`faculty.${sourceId}.active`),
    eq('actor.location',location),held);
const use=name=>({type:'container',containerId,operation:name});
const activation=gte(`energy.${energyId}.reserve`,1,'Keep one part of essence to activate the flower.');
const origin=done(`${GU_LEAD_TUSITA_FLOWER}.store_the_stones_in_the_tusita_flower`);
const admitted=eq(extensionFact(TUSITA_STOCK));

const chainAct=kit.chain({worldId,location,admitted,ready,flatRequires:true,
    defaultReason:'Hold the flower and finish the previous step before continuing.'});
function act(name,label,duration,...details) {
    const command=chainAct(name,label,duration,...details);
    if(duration>0)return command;
    // Immediate custody transfers use the same readiness and never reserve a job.
    const {completionRequires,completionCoLocated,completionFailure,cancellation,reservationReturns,...instant}=command;
    return instant;
}

function extension(base,lycanPin) {
    const target={id:lycanPin.id,revision:lycanPin.revision,contentHash:lycanPin.contentHash};
    return {
        schema:1,id:TUSITA_STOCK,revision:1,base:{id:base.id,revision:base.revision,contentHash:base.contentHash},
        label:'Use the Tusita flower for the banquet stones',
        description:'Put the banquet stones in the flower. Draw on them when you hide from Bai Ning Bing, or take them back out to spend.',
        reason:'Earn the flower and finish the banquet storage scene first.',
        requires:all(ready,origin),
        dependsOn:[GU_LEAD_TUSITA_FLOWER],
        // Capacity is the book's stone-only figure. Other cargo has no numeric policy here.
        containers:[{id:containerId,revision:1,label:'Tusita flower',holder:'player',worldId,sourceId,energyId,
            category:'storage',capacity:30000,stack:{key:stone,accessKey:flower},objects:[],knowledgeKey:local('store'),
            output:1,control:1,trainedOutput:1,developmentThreshold:1}],
        supportAlternatives:[
            {target,admission:false,commands:[lycanNext],replaces:done(lycan),requires:done(refill)},
            {target,admission:false,commands:[lycanNext],fields:['requires','completionRequires'],
                replaces:eq(`actor.${GU_LEAD_LYCAN}.smoke`,'refilled_in_hiding'),requires:done(refill)}
        ],
        commands:[
            act('store_banquet_stones','Stow 9,800 stones in the Tusita flower',0,origin,
                'Use one part of essence to move the banquet stones out of your carried stock. Stones in the flower can’t pay ordinary carried costs.',
                [use('install'),{...use('storeCount'),count:9800},note('store','You filled the Tusita flower with the banquet stones.')],
                {needs:[activation,stock(9800,'carried')]}),
            act('retrieve_travel_stones','Draw 500 stones for carried expenses',0,done(local('store_banquet_stones')),
                'Use one part of essence to draw five hundred stones. Leave the rest in the flower.',
                [{...use('retrieveCount'),count:500},note('travel','You set five hundred stones aside to spend outside the flower.')],
                {needs:[activation,stock(500,'flower')]}),
            act('retrieve_stones','Take the stones back out of the Tusita flower',0,done(local('store_banquet_stones')),
                'Use one part of essence to bring everything still in the flower back into carried stock.',
                [use('retrieveCount'),note('retrieve','You emptied the flower into your carried stock.')],
                {needs:[activation,stock(1,'flower')]}),
            act('refill_from_storage','Hide and refill with 40 stored stones',9,done(`${GU_LEAD_LYCAN}.take_the_thunder_shield_gu`),
                'Stay under the trees for nine minutes. The flower supplies forty stones at completion. The stones in your pockets stay there.',
                [{...use('consumeCount'),count:40},recover(44),note('refill','You used forty stones from the Tusita flower to refill before stepping out of cover.')],
                {needs:[stock(40,'flower')]})
        ]
    };
}

const oppositeRefill=other=>(state)=>state.actors.player?.completed[other]
    ?['You already refilled while hiding.']:[];
export async function registerGuLeadTusitaStock(register,base) {
    const tusita=base.extensions?.find(e=>e.id===GU_LEAD_TUSITA_FLOWER);
    const lycanPin=base.extensions?.find(e=>e.id===GU_LEAD_LYCAN);
    if(!register.bundledInstantExtension||base.id!==GU_LEAD||!tusita||!lycanPin)return null;
    const installed=await register.bundledInstantExtension(extension(base,lycanPin),base);
    if(!domainRegistry.list().some(d=>d.id==='ri_tusita_stock'))registerDomain({id:'ri_tusita_stock',commandGuards:{
        [lycan]:oppositeRefill(refill),[refill]:oppositeRefill(lycan)
    }});
    return installed;
}
