// Native definition hydration, not world state. Placeholder objects retain their
// identity and availability while a late optional source supplies display text.
// `describe(id, base)` returns the place's getDescription (the world's place hook, PS143); the default is the static text.
export function createCastLocationRestore({locations,createLocation,onResolved=()=>{},describe=(_id,base)=>()=>base}){
 const pending=new WeakSet();
 const retain=id=>{
  if(locations[id])return locations[id];
  const place=createLocation({id,name:'Cast place unavailable',description:'Restore the private cast pack to resume this place.'});
  pending.add(place);locations[id]=place;return place;
 };
 const ensure=row=>{
  if(!row)return null;
  let place=locations[row.id];
  if(!place){place=createLocation({id:row.id,name:row.name,description:'A place in Tingen.',is_temperature_static:true,static_temperature:20,light_level:'normal',getDescription:describe(row.id,'A place in Tingen.')});locations[row.id]=place;return place;}
  if(pending.delete(place)){
   place.name=row.name;place.description='A place in Tingen.';
   place.getDescription=describe(row.id,place.description);
   onResolved(place);
  }
  return place;
 };
 return {retain,ensure};
}

// The cast pack arrives whenever its file does, sometimes while the game is still registering its own places. Work that
// adds the cast's places waits here until those are all in, so a place's position never depends on which finished first.
export function createAfterPlaces(){
 let open=false;const waiting=[];
 return {run(fill){if(open)fill();else waiting.push(fill);},open(){open=true;for(const fill of waiting.splice(0))fill();}};
}
