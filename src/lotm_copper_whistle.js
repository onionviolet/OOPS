// Mr. Azik's copper whistle (en v1 ch170). One item identity owned here; a
// content act grants it with copperWhistleGrantEffects(). No summon mechanic yet.
// The description holds only what Klein knows at the handover. Later suspicions
// about it stay out of play text.
export const COPPER_WHISTLE_ID='book.lotm.copper_whistle';
export const COPPER_WHISTLE_KEY=JSON.stringify({id:COPPER_WHISTLE_ID});
// unique + unsellable: one gift, never shown a price, never offered in trade.
// value stays 1 because the verifier rejects non-positive values on sellable
// items and the tag pair is what hides the price.
export const copperWhistleItem=Object.freeze({id:COPPER_WHISTLE_ID,name:'Copper whistle',
 description:'A gift from Mr. Azik. Blow it to summon a messenger that carries a letter to him; blow it again to send the messenger away.',
 value:1,tags:Object.freeze({expedition:true,book_world_lotm:true,unique:true,unsellable:true})});
export const copperWhistleGrantEffects=(actor='player')=>[{type:'item',actor,key:COPPER_WHISTLE_KEY,amount:1}];
