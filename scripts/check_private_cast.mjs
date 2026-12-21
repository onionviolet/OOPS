import fs from 'node:fs';
import {validateLotmCast} from '../src/book_world_lotm_cast.js';
import {validateMolCast} from '../src/book_world_mol_cast.js';
import {run as checkPlayerText} from './check_pack_player_text.mjs';
import {unreadableSourceRows} from '../src/canon_source_reach.js';
for(const [kind,validate] of [['lotm',validateLotmCast],['mol',validateMolCast]]){
 const path=`private_packs/${kind}-cast/cast.json`;
 if(!fs.existsSync(path)){console.log(`${kind}: skipped: private pack absent`);continue;}
 const pack=JSON.parse(fs.readFileSync(path,'utf8')),errors=validate(pack);
 if(errors.length){console.error(kind,errors);process.exitCode=1;}
 else{console.log(`${kind}: private cast valid`);}
 // A row with no readable place in the source is never offered to a life, so say so here.
 const lost=kind==='lotm'?unreadableSourceRows(pack):[];
 for(const r of lost)console.error(`${kind}: ${r.family} row ${r.id} is hidden: its locator cannot be read (${r.locator??'none'})`);
 if(lost.length)process.exitCode=1;
 // Player-visible text must carry no authoring asides or source locators.
 if(kind==='lotm'&&checkPlayerText([path],line=>console.log(`${kind}: ${line}`)))process.exitCode=1;
}
