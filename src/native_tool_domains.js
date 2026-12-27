import {configureHpBrewingDomain} from './hp_brewing_domain.js';
import {configureCohort} from './cohort_battle_domain.js';
import {configureTempoFight} from './tempo_fight_domain.js';
import './tempo_lead_fights.js'; // one live fight per lead world (Tingen lane, Hogwarts corridor, wolf tide)
import {configureRootRetuning} from './root_retuning_domain.js';
import {configureVesselThread} from './vessel_thread_domain.js';
import {configureIntents} from './cultivation_intents_domain.js';
import {configureDrainage} from './drainage_site_domain.js';
import {configureShopLocks} from './shop_locks_domain.js';
import {configureDojoTower} from './dojo_tower_domain.js';
import {configureCapabilityRuns} from './capability_runs_domain.js';
import {configurePlayedEffects} from './played_effects_domain.js';
import {configureStoryEffects} from './story_effects_domain.js';
import {configurePersonalJournal} from './personal_journal_domain.js';
import {favourite_items} from './runtime_state.js';
import './material_lineage_domain.js';
import './beat_ledger.js';
import './canon_pull.js';
import './pin_store_domain.js'; // PSA29: pins slice, manifests, dev panel
import './rewind_domain.js'; // XG6: rewind kit, `rewind` slice, Return to the mark
import './canon_pull_panel.js';
import './duties_domain.js';
import './mood_thoughts_domain.js';
import './positions_domain.js';
import {configureOrganizations} from './organizations_domain.js';
import {configureInquiry} from './inquiry.js';
import {configureSocialContact} from './social_contact_domain.js';
import './book_world_hp_contact_panel.js';
import './inquiry_study.js';
import {configureFields} from './field_layer_domain.js';
import {domainRegistry} from './domain_registry.js';
import {configureGearWorkshop} from './gear_workshop_domain.js';
import {calendarMinutes} from './world_rhythm.js';
import {configureToolsDomain, refreshToolsPanel} from './tools_domain.js';
import {configureLamplight} from './lamplight_domain.js';
import {configureAgingContact} from './aging_contact_domain.js';
import {get_current_light_level, get_current_temperature_smoothed} from './weather.js';
import {current_game_time} from './game_time.js';
import {bindReadingLightReader} from './reveal_chain.js';
import {configureStoryInsight} from './story_insight_domain.js';
import {configurePledges} from './pledges_domain.js';
import {configureLifeEvents} from './life_events_domain.js';
import {configureSkillRecords} from './skill_records_domain.js';
import {configureSkillLadder} from './skill_ladder_domain.js';
import {configureReturnDigest} from './return_digest_domain.js';
import {configureAwayOffers} from './away_offers_domain.js';
import {configureAwayBank} from './away_bank_domain.js';
import {configureFarmSupply} from './management/farm_supply.js';
import {commitSimulationCommand,previewSimulationCommand} from './simulation.js';
import {managementFacts} from './management/facts.js';
import {configureHiredHands} from './hired_hands.js';
import {configureLivingVillage, villageCalls} from './living_village/host.js';

// AR17: a world-neutral engine takes the save-state write port (work ledger, restore, storage, alive), never the Frontier harvest port.
export const neutralWritable = operations => operations.tradeWritable || operations.writable;

// Native composition for the two carried-tool owners. Neither domain configures
// the other. The independent lamp factory receives only its supported operations.
export function configureNativeToolDomains(operations) {
    configureAwayBank({root: operations.root, persist: operations.persist, writable: neutralWritable(operations), fastForward: operations.fastForward, furnaceAssigned: operations.furnaceAssigned, tally: operations.tally, waiting: () => [...(operations.waiting?.() ?? []), ...villageCalls()]});
    configureLivingVillage({...operations, writable: neutralWritable(operations), calendar: () => current_game_time});
    configureAwayOffers({...operations, writable:neutralWritable(operations), calendar:()=>current_game_time});
    configureHpBrewingDomain({persist: operations.persist, writable: operations.tradeWritable || operations.writable,
        world: operations.world, location: operations.location, inventory: () => operations.actor().getItems(), itemOwners: operations.itemOwners,
        assertSpend: operations.assertSpend,
        removeExact: (key, qty) => operations.actor().removeFromInventory([{item_key: key, item_count: qty}])});
    configureOrganizations({...operations, writable: neutralWritable(operations), blocked: operations.worldWorkBlocked});
    configureInquiry({plan: operations.plan, commit: operations.commit, writable: neutralWritable(operations)});
    configureSocialContact({plan: operations.plan, commit: operations.commit, writable: neutralWritable(operations)});
    configureFarmSupply({...operations,commitCommand:commitSimulationCommand,previewCommand:previewSimulationCommand,context:plan=>{const c={...operations.campaignContext(),external:plan.external,gameplay:plan.gameplay};return {...c,facts:{...c.facts,...managementFacts(plan.state,c)}};}});
    configureHiredHands({plan: operations.plan, commit: operations.commit, writable: neutralWritable(operations), idle: operations.idle, logMessage: operations.logMessage});
    configureCohort({...operations,blocked:operations.worldWorkBlocked});
    configureTempoFight({...operations, writable: neutralWritable(operations)});
    configureDrainage(operations);
    configureIntents(operations);
    configureRootRetuning({...operations,writable:operations.tradeWritable||operations.writable,blocked:operations.worldWorkBlocked});
    configureVesselThread({...operations,writable:operations.tradeWritable||operations.writable,blocked:operations.worldWorkBlocked});
    configureCapabilityRuns({writable: neutralWritable(operations), persist: operations.persist, logMessage: operations.logMessage});
    configurePlayedEffects({logMessage: operations.logMessage});
    configureStoryEffects({logMessage: operations.logMessage});
    configurePersonalJournal({...operations, writable: neutralWritable(operations)});
    configureDojoTower(operations);
    configureShopLocks({...operations,writable:operations.tradeWritable||operations.writable});
    configureStoryInsight(operations);
    configureSkillRecords({continuation:operations.continuation,root: operations.root, actor: operations.actor, world: operations.world, persist: operations.persist, skills: operations.skills});
    configureSkillLadder({actor: operations.actor, skills: operations.skills, redrawSkill: operations.redrawSkill});
    configureReturnDigest({root: operations.root, persist: operations.persist, writable: neutralWritable(operations)});
    configurePledges({...operations, clock: () => calendarMinutes(current_game_time)});
    configureToolsDomain({...operations, clock: () => calendarMinutes(current_game_time)});
    configureGearWorkshop({...operations, favorites: favourite_items, temperature: get_current_temperature_smoothed, clock: () => calendarMinutes(current_game_time)});
    configureLifeEvents({blocked:operations.worldWorkBlocked,world:operations.world,location:operations.location,idle:operations.idle,writable:operations.tradeWritable||operations.writable,calendar:()=>current_game_time,setVillageLives:operations.setVillageLives,root: operations.root, actor: operations.actor, persist: operations.persist, logMessage: operations.logMessage, villageLives: operations.villageLives, year: () => current_game_time.year});
    configureAgingContact({root: operations.root, actor: operations.actor, world: operations.world, location: operations.location, persist: operations.persist, logMessage: operations.logMessage});
    configureFields({...operations, root: operations.root, lampShining: () => domainRegistry.project('lamplight')?.shining === true});
    const {actor, count, itemOwners, assertSpend, removeItem, persist, writable,
        location, refresh, logMessage, locationRevealed, revealLocation} = operations;
    configureLamplight({actor, count, itemOwners, assertSpend, removeItem, persist,
        writable, location, refresh, logMessage, locationRevealed, revealLocation,
        refreshPanel: refreshToolsPanel,
        ambientLight: get_current_light_level,
        clockPosition: () => [current_game_time.year, current_game_time.month, current_game_time.day, current_game_time.hour, current_game_time.minute].join(':'),
        bindLightSource: reader => actor().bindNativeLightSource(reader),
        bindReadingLightReader,
    });
}
