// Said once, as a job outside begins: dressed like this you will catch cold, and you own something warmer.
// The numbers are the game's own: the first Cold temperature, and what being Wet takes off how well you bear it.
const warmth = item => item?.getStats?.().cold_tolerance?.flat || 0;

export function coldAdvice({temperature, tolerance, raining = false, wet = false, cold = false, limit, wetLoss, items = [], worn = {}, name}) {
    const bears = tolerance + (raining && !wet ? wetLoss : 0);
    if (temperature + bears > limit) return '';
    let best = null, gain = 0;
    for (const item of items) {
        if (!item?.equip_slot) continue;
        const more = warmth(item) - warmth(worn[item.equip_slot]);
        if (more > gain) { best = item; gain = more; }
    }
    if (!best) return '';
    const enough = temperature + bears + gain > limit;
    return `${cold ? 'You’re cold already, and won’t warm up' : 'You’ll catch cold'} ${raining ? 'in this rain' : 'out here'}, dressed like this. ${name(best)} from your Inventory would ${enough ? 'keep it off' : 'help a little'}: open it and press Equip.`;
}
