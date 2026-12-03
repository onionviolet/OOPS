// Ch5–7, held English EPUB. The court and the forest are separate authored
// native starts. The practice target, small costs and exact timings are game dials.
const method = 'Dragon Vein Qi Method';
const form = 'Severing Mountain form';
export const REGRESSOR_INSTRUCTION = 'Set the breath before starting the form. Trace the unpowered movement gently to find where this body loses control.';
const eq = (fact, value, reason) => ({fact, op:'eq', value, ...(reason ? {reason} : {})});
const atLeast = (fact, value, reason) => ({fact, op:'gte', value, ...(reason ? {reason} : {})});
const all = (...conditions) => ({all:conditions});

function regressorLife(era) {
    const returned = era === 'returned';
    const prefix = 'book.rt.' + era;
    const id = name => prefix + '.' + name;
    const world = id('world');
    const location = id('practice');
    const energy = id('dragon_vein');
    const situationId = id('practice_situation');
    const key = name => JSON.stringify({id:id(name)});
    const stock = (name, amount) => ({type:'item', key:key(name), amount});
    const note = (name, value, basis) => ({type:'knowledge', actor:'player', key:id(name), stage:'understood', value, ...(basis ? {basis} : {})});
    const actorOwnsBody = all(eq('actor.life','alive'),eq('native.ready',true),eq('native.alive',true),
        eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.id',id('body')));
    const branch = atLeast('item.' + key('branch'),1,'You need a branch for the form. Look near the shelter.');
    const learned = eq('knowledge.' + id('method') + '.understood',true,'You need to understand the Dragon Vein Qi Method.');
    const steadied = eq('body.breathControl',true,'Your breath falters in this body. Rehearse the unpowered form first.');
    const reserve = atLeast('energy.' + energy + '.reserve',2,'You need 2 internal Qi. Gather a root and circulate its energy.');
    const time = (duration, requires) => ({duration, cancellation:'refund', reservationReturns:1, completionRequires:requires,
        completionCoLocated:true, completionFailure:'refund'});
    const command = (name,label,rest) => ({id:id(name),label,revision:1,group:'structured_local',worldId:world,location,actorId:'player',
        audience:['$actor'],once:true,requires:actorOwnsBody,costs:[],effects:[],...rest});
    const commands = [];
    if (returned) commands.push(
        command('gather_branch','Pick up a fallen branch · 1 min',{
            ...time(1,actorOwnsBody),
            effects:[stock('branch',1),note('practice_note','You have one practice branch from this forest.')]
        }),
        command('warm_up','Rehearse the unpowered form · 2 min',{
            description:'Use the remembered breathing order with this body. This gives steady control for this one practice exercise.',
            requires:all(actorOwnsBody,learned,branch),...time(2,all(actorOwnsBody,learned,branch)),
            effects:[{type:'body',key:'breathControl',value:true},note('practice_note','Your breathing stays steady through the unpowered movement. The full form still needs internal Qi.')]
        }),
        command('gather_root','Gather the yellow bamboo root · 2 min',{
            ...time(2,actorOwnsBody),
            effects:[stock('root',1),note('practice_note','You gathered one yellow bamboo root from this life’s forest.')]
        }),
        command('circulate_root','Circulate the root with Dragon Vein Qi · 3 min',{
            description:'Spend the root to build 2 internal Qi in this body. Stopping returns the root.',
            requires:all(actorOwnsBody,learned,steadied,atLeast('item.' + key('root'),1,'Gather the yellow bamboo root first.')),
            ...time(3,all(actorOwnsBody,learned,steadied)),
            costs:[stock('root',-1)],
            effects:[{type:'energy',energyId:energy,operation:'recover',amount:2},
                note('practice_note','The root is spent. This body now holds enough internal Qi for one full form.')]
        })
    );
    commands.push(command('full_form','Complete the Severing Mountain form · 2 min, 2 internal Qi',{
        description:'Use the practice branch and the remembered breathing method to finish the same form. One full pass spends 2 internal Qi.',
        requires:all(actorOwnsBody,learned,branch,steadied,reserve),
        ...time(2,all(actorOwnsBody,learned,branch,steadied)),
        costs:[{type:'energy',energyId:energy,operation:'use',output:2,control:1}],
        effects:[note('practice_note','The full form landed cleanly. The 2 internal Qi is spent; the practice branch remains in your hands.'),
            note('completed','You completed one full Severing Mountain form with the Dragon Vein Qi Method in this body.')]
    }));

    return {
        schema:2,id:prefix,revision:1,title:'A Regressor’s Tale of Cultivation · ' + (returned?'returned forest':'prior life'),
        description:returned?'Test the same form again in the forest with the remembered method and a body that needs practice.':'Perform the form in the previous life’s practiced body.',
        compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
        world:{id:world,label:'A Regressor’s Tale of Cultivation · ' + (returned?'the forest after the second return':'the earlier life')},
        locations:[{id:location,label:returned?'Forest shelter':'Practice court',underRoof:false,
            description:returned?'A small shelter near a fallen branch and a root bed. The court and the things you held there belong to the earlier life.':'A yard with a practice target. Your older body has the practiced breathing control and reserve for one complete form.'}],
        starts:[{id:id('start'),locationId:location,
            description:returned?'The third narrated life. You retain the method learned before the second return. This body starts with no internal Qi and empty hands.':'The second narrated life, during the years of practice before the final illness. You start with a branch and 2 internal Qi.',
            body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true,breathControl:!returned},
            effects:[{type:'situation',situationId,operation:'begin'},{type:'energy',energyId:energy,operation:'learn'},
                ...(!returned?[stock('branch',1),{type:'energy',energyId:energy,operation:'recover',amount:2}]:[]),
                note('method',REGRESSOR_INSTRUCTION,{kind:returned?'recollection':'observation',attributedTo:'player',situationId})]}],
        items:[{id:id('branch'),label:'Practice branch',description:'A branch used to rehearse ' + form + '.',value:0},
            {id:id('root'),label:'Yellow bamboo root',description:'One local root that can supply a breath of internal Qi in this exercise.',value:0}],
        simulation:{people:[],commands,events:[],
            situations:[{id:situationId,revision:1,label:'Severing Mountain practice',
                context:{worldId:world,instanceId:prefix,continuityId:'book.rt.practice_comparison',eraId:id('era'),regionId:location},
                initialPhase:'practice',phases:['practice'],privateTruth:{returned},participants:['player']}],
            energies:[{id:energy,revision:1,label:'Internal Qi',capacity:2,output:2,control:1,
            efficiencyNumerator:1,efficiencyDenominator:1,strainLimit:0,strainPerUse:0}]},
        presentation:{people:{},status:[{id:id('method_status'),label:method,knowledgeKey:id('method')},
            {id:id('practice_status'),label:'Latest practice',knowledgeKey:id('practice_note')}]}
    };
}

export const regressorPriorLife = regressorLife('prior');
export const regressorReturnedLife = regressorLife('returned');
