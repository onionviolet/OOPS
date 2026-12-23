import {REFERENCES,REFERENCE_CARRIER,referenceIdOf} from './craft_reference_content.js';
import {MATERIAL_CARRIER,PRODUCT_CARRIER,craftingOwner,materialFromKey,productFromNativeKey,readableName,catalogue} from './crafting_frontier_runtime.js';
import {projectProduct,projectMaterial} from './craft_state.js';
// Constructors are provided by the existing item owner, never imported back.
export function resolveNativeCraftingItem(key,{Material,UsableItem}) {
 const k=JSON.parse(key);
 if(k.id===REFERENCE_CARRIER){
  const d=REFERENCES[referenceIdOf(key)];if(!d)throw Error('Unknown reference item.');
  const item=new Material({id:REFERENCE_CARRIER,name:d.name,value:1,material_type:'reference',description:d.blurb});item.inventory_key=key;return item;
 }
 if(k.id===MATERIAL_CARRIER){
  const {material}=materialFromKey(key),view=projectMaterial(craftingOwner,catalogue,material.id,'player');
  const item=new Material({id:MATERIAL_CARRIER,name:view.name,value:1,material_type:'gathered herb',description:'Gathered in Village. Its unobserved properties still act when used in an experiment.'});
  item.inventory_key=key;return item;
 }
 const product=productFromNativeKey(key);if(!product)return null;
 const view=()=>projectProduct(craftingOwner,catalogue,product.id,'player');
 const item=new UsableItem({id:PRODUCT_CARRIER,name:view().name,value:1,effects:[],tags:{medicine:true},description:product.outputs.permanent?.conditioning>0?'A conditioning tablet you made. Taking it strengthens your body and leaves some medicinal residue behind.':'A herbal batch you made. If it is new to you, drink it to find out what it does. A new tonic replaces the last one; a batch that only binds toxin leaves the tonic working.'});
 item.inventory_key=key;item.getName=()=>readableName(product,view().name);return item;
}
export function registerCraftingCarriers({templates,Material,UsableItem}) {
 templates[REFERENCE_CARRIER]=new Material({name:REFERENCE_CARRIER,value:1,material_type:'reference',description:'A carried book or slate that holds a method or lesson.'});
 templates[MATERIAL_CARRIER]=new Material({name:MATERIAL_CARRIER,value:1,material_type:'gathered herb',description:'One exact harvested material lot.'});
 templates[PRODUCT_CARRIER]=new UsableItem({name:PRODUCT_CARRIER,value:1,effects:[],tags:{medicine:true},description:'A crafted preparation. Use its exact owned product.'});
}
