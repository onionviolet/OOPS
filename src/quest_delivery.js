// This is the supervisor's existing all-at-once order. Reading it never
// reserves stock, changes the order, or starts a dialogue.
export const FARM_ORDER=Object.freeze({
    quest:'Bonemeal delivery',giver:'farmSupervisor',item:'Bonemeal',
    first:'bonemeal1',repeat:'bonemeal2'
});

export function farmDelivery({action,quest,active,key,items}) {
    const first=action?.action_id===FARM_ORDER.first;
    if(first ? !active : action?.action_id!==FARM_ORDER.repeat)return null;
    const term=action.getStartItems()[FARM_ORDER.item];
    if(!term?.remove_on_success||!(term.count>0))return null;
    // Bonemeal has one native, ungraded key. The repeat pays its own
    // price, without the initial quest reward.
    const have=items[key]?.count||0;
    return {key,have,need:term.count,pay:first?quest.quest_rewards.money:action.rewards.money};
}

export function farmTrade(order,buy,sell) {
    if(!order)return null;
    const quantity=rows=>rows.reduce((n,row)=>n+(row.item_key===order.key?row.count:0),0);
    const change=quantity(buy)-quantity(sell);
    return change ? {have:order.have,after:order.have+change,need:order.need} : null;
}
