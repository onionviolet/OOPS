import {routeControls} from "./recorded_route_native.js";
import {feltInFights} from './combat_math.js';
import {pressureText} from "./zone_pressure.js";
import {worldStanding} from "./world_standing.js";
import {placeMapPositions} from './location_positions.js';
import {localMoneyLabel, localPurseLabel, coinPricesHere} from './ui/local_money_label.js';
import {effectDescription} from './ui/effect_words.js';
import {attachSkillEvolution,focusSkillGrowth} from './skill_evolution_native.js';
import {locationMapMarks, locationMapDanger} from './ui/map_marks.js';
import {bookFinishLines, bookFinishedText} from './book_finish_lines.js';
import {walkLabel, refreshWalkLabels} from './journey_quote.js';
import {keptShopKeys} from './shop_locks.js';
import {gearItemFactsHtml} from './gear_item_facts.js';
import {craftBatchGoal} from './craft_batch_goal.js';
import {knownRecipeVariants, relatedKnownRecipes, knownUsesHTML, installKnownRecipeLinks, renderRecipeConnections, materialPolicyText, bindSubjectGesture} from './recipe_connections.js';
import {componentInputLots,componentChoices,allocateComponentLots,pileFromOneTry} from './processed_materials.js';
import {cutHistory,leatherOrigin} from './absorb_p23/salvage/garments.js';
import {mountMaterialChoice, lossWords, pileWords} from './material_choice_view.js';
import {renderCraftingSelection,resultRange} from './crafting_selection_detail.js';
import {fastTravelMapBlock, bestiaryRateTitle, bestiaryRateNote} from './ui/discord_surfaces.js'; import {renderRecentLearning, notePractice} from './recent_learning.js'; const learning_readers = {practiceFacts: p => ({wearingArmor: character.isWearingArmor?.(), usingShield: character.hasShield?.(), fight: !!p?.node?.fight}), visible: id => nativeSkillDiscovery(skills[id], character), name: id => skills[id].getName(), now: () => current_game_time.day_count*1440 + current_game_time.hour*60 + current_game_time.minute, capped: id => skills[id].getCurrentLvl?.() >= skills[id].max_level, level: id => skills[id].getCurrentLvl?.()};
import {equipmentComparisonHTML} from './equipment_comparison.js';
import {centerModes} from './center_modes.js';
import {expandWorkspaceModule,openWorkspaceModule} from './workspace_layout.js';
let nativeObservedDropReader;
export function setNativeObservedDropReader(read){nativeObservedDropReader=read;}
import {GRADED_IDS,rawHarvestGrade,HARVEST_PARTS,harvestPartCount,replacedHarvestDrop} from './harvest.js';
import {deferSimulationRender} from './simulation_render.js';
import {knownBestiarySources, knownLootValue} from './fork_discovery_views.js';
import {vendorState, conditionText} from './ui_polish.js'; import {vendorRefusal} from './trade_notice.js';
import {reportRepeatKey} from './report_repeats.js';
import {currentWorldFamily, currentWorldId} from './world_look.js';
import {ownHoldingsView} from './own_holdings.js';
import {reportVoice} from './world_report_voice.js';
import {combatLogKey, renderCombatLine, addCombatOccurrence, occurrenceLabel, hostileSlot, hostileSubject} from './combat_log.js';
import {equipmentDurability} from './absorb_e2/durability.js';
import {denominationsKnown, moneyText} from './reveal_chain.js';
import {foodPacingDescription} from './absorb_e1/panel.js';
import {rarityColor} from './rarity_palette.js';
import {getDisplaySetting} from './display_settings.js';
import {accessoryCraftingTiers} from './absorb_c1/accessories.js';
import {projectItemView} from './item_views.js';
"use strict";

import { current_trader, to_buy, to_sell, tradeUnit, unsaturatedUnit } from "./trade.js";
import { skills } from "./data/skills.js";
import { get_next_skill_milestone, get_unlocked_skill_rewards } from "./models/skill.js";
import { character, cold_status_temperatures, lowest_tolerable_temperature } from "./data/character.js";
import {domainRegistry} from "./domain_registry.js";
import {nativeSkillDiscovery} from './skill_discovery_native.js';

import {game_options, current_location, active_effects, last_location_with_bed, last_combat_location, faved_stances, selected_stance, global_flags, unlocked_beds, favourite_consumables, travel_times, favourite_items} from "./runtime_state.js";
import {can_work, enough_time_for_earnings} from "./activity_time.js";
import {patrolPayText,WATCHCRAFT_PRACTICE} from './village_career.js';
import {readLocalWeatherWords, get_current_book, get_context, canConsumeNativeCraftingItem, craftingItemOnceFree, nativeWorkLedgerChance, nativeWorkLedgerQuality, nativeCraftXP} from "./native_view.js";
import {translate} from "./native_translation.js";
import { activities, activityWords } from "./activities.js";
import { format_time, materialStamp, current_game_time, seasons, is_night } from "./game_time.js";
import { LAYOUT_SPEC } from "./layout_spec.js";
import { book_stats, item_templates, Weapon, Armor, Shield, rarity_multipliers, getItemRarity, getItemFromKey, item_log } from "./items.js";
import { favourite_locations, location_types, locations } from "./data/locations.js";
import {toldFoes} from "./fight_outlook.js";
import { get_location_type_penalty } from "./models/location.js";
import { enemy_killcount, enemy_templates } from "./enemies.js";
import { craftMinutes } from "./craft_time.js";
import { formatDuration, formatPercent, formatMultiplier, formatRatio, formatGlance, moneyParts, sleepWords } from "./number_format.js";
import { set_bar_fraction, mark_vital_meter } from "./ui/bar_semantics.js";
import { playerAttributeDefinitions, ATTRIBUTE_DESCRIPTIONS, GEAR_DIMENSION_NOTES, PERCENT_ATTRIBUTES, DAMAGE_TAKEN_FLOOR, affixSourceRows } from "./player_attribute_definitions.js";
import { expo, format_reading_time, stat_names, round_item_price, format_working_time, task_type_names, celsius_to_fahrenheit, is_a_older_than_b, select_outline_class } from "./misc.js"
//import { stances } from "./combat_stances.js";
import { reportTags } from "./ui/report_filters.js";
import { channelNote } from "./channels.js";
import { watchSkillColumn, fullNameOnHover, addSkillPin, skillCategories, shortCount } from "./ui/skill_row.js";
import { datedLotName, describePackRow } from "./harvest_pack.js";
import { inventoryNameParts, inventoryControls } from "./ui/inventory_row.js";
import { rankOf } from "./faction_rank.js";
import { recipes, get_recipe_xp_value, find_recipe_material, get_component_stats } from "./crafting_recipes.js";
import {FIRST_MAKE, firstRecipe, openingRecipe} from './first_make.js'; import {recipeMakeableNow, itemRecipeStatus, recipeRowSummary, paintRecipeTabCounts, recipeStateWord} from "./crafting_visibility.js"; import {setCraftingReader, craftingReadyReader} from "./ready_sources.js"; import {groupRecipeRows} from "./ui/craft_groups.js"; import {gatherLine, realTime, stopOutcome} from "./ui/gather_line.js"; import {craftChanceParts} from "./ui/craft_glance.js";
import {readPort,ports,whenPortsReady} from './ui_ports.js';
import {mountTalkView, dialogueBoxText, lookOf, plainAnswer} from './talk_dialogue_host.js';
import {craftCue} from "./craft_cues.js";
import {renderCraftingDetail, focusFirstBlocker, craftReceiptText, UNKNOWN_MATERIAL_LABEL} from "./crafting_detail.js";
import { effect_templates } from "./active_effects.js";
import { player_storage } from "./data/storage.js";
import { quests, questManager } from "./quests.js";
import {FARM_ORDER, farmDelivery, farmTrade} from './quest_delivery.js';
import { get_current_light_level, get_current_light_level_for_roofed_location, get_current_temperature_smoothed, is_raining } from "./weather.js";
import { PointyStarParticle, RainParticle, SnowParticle } from "./particles.js";
import { get_game_version, versionName, versionLine } from "./game_version.js";
import { playable_races } from "./races.js";
import { config } from "./config.js";
import { height_stats } from "./models/person.js";
import NPCRegistry from "./data/npcs.js";
import { stances } from "./combat_stances.js";
import { achievements } from "./data/achievements.js";
import interactableRegistry from "./data/interactables.js";
import { content_stack_removal_options } from "./enums.js";
import { createLogFollow } from "./ui/log_follow.js";
import { installFingerCards, placeFingerCard, touchScreen } from "./ui/finger_cards.js";
import { craftingLockWords } from "./locked_control.js";
let activity_anim; //for the activity and gameAction animation interval

let location_choice_divs = {}; //for dropdowns
const action_div = document.getElementById("location_actions_div");
const trade_div = document.getElementById("trade_div");
const storage_div = document.getElementById("storage_div");

const location_name_span = document.getElementById("location_name_span");
const location_icon_span = document.getElementById("location_icon_span");
const location_types_div = document.getElementById("location_types_div");
const location_tooltip = document.getElementById("location_name_tooltip");

//for visual effects
let canvas;
let context;
let background_animation;
let background_animation_timeout;
let background_animation_particles = [];

//inventory display
const inventory_div = document.getElementById("inventory_content_div");
let item_divs = {};
inventory_div?.addEventListener("mouseover", event => clear_inventory_new_marker(event));
inventory_div?.addEventListener("focusin", event => clear_inventory_new_marker(event));
// One row per stock key for this visit, including empty and in-basket items.
let trader_item_divs = {};
let storage_item_divs = {};
let item_buying_divs = {};
let item_selling_divs = {};
const trader_inventory_div = document.getElementById("trader_inventory_div");
const storage_inventory_div = document.getElementById("storage_inventory_div");

// Keyboard focus receives the same read-only detail as pointer hover.
function positionFocusedItemDetail() {
    if(touchScreen()) return placeFingerCard();
    const row = document.activeElement?.closest?.('.inventory_item_control, .equipped_item_control, .equipment_slot_div');
    const tooltip = row?.querySelector('.item_tooltip');
    if(!tooltip) return;
    const rect = row.getBoundingClientRect();
    tooltip.id ||= `focused-item-detail-${++itemDetailId}`;
    tooltip.setAttribute('role', 'tooltip');
    row.setAttribute('aria-describedby', tooltip.id);
    tooltip.style.left = `${Math.max(4, Math.min(rect.right + 8, innerWidth - tooltip.offsetWidth - 8))}px`;
    tooltip.style.top = `${Math.max(4, Math.min(rect.top, innerHeight - tooltip.offsetHeight - 8))}px`;
    tooltip.style.maxHeight = `${innerHeight - 16}px`;
    tooltip.style.overflowY = 'auto';
}
let itemDetailId = 0;
document.addEventListener('focusin', positionFocusedItemDetail);
window.addEventListener('resize', positionFocusedItemDetail);
document.addEventListener('scroll', positionFocusedItemDetail, true);
installFingerCards();
trader_inventory_div.addEventListener('click', event => {
    const row = event.target.closest('[data-vendor-state="sold-out"], [data-vendor-state="in-basket"]'), notice = document.getElementById('trade_stock_notice');
    if(row) { event.stopImmediatePropagation(); event.preventDefault(); } // FBK3: the press also says why
    if(row && notice && current_trader) { notice.textContent = vendorRefusal({state: row.dataset.vendorState, traderName: NPCRegistry.get(current_trader).getName(), itemName: getItemFromKey(row.getAttribute('data-trader_item')).name}); notice.hidden = false; }
}, true);
function refreshVendorStates() {
    if(!current_trader) return;
    const trader = NPCRegistry.get(current_trader).getTraderComponent();
    const inventory = trader.getTradeInventory();
    const keptKeys=new Set(keptShopKeys(current_trader));
    const selectedCounts=new Map(to_buy.items.map(row=>[row.item_key,row.count]));
    const clear=document.getElementById('shop_lock_clear');
    if(clear){
        if(!clear.onclick){
            clear.onclick=()=>{try{domainRegistry.command('shopLocks','clear')();}catch(e){log_message(e.message,'notification');}};
            clear.title='Release this merchant’s keep plan so ordinary future refreshes can replace its stock.';
        }
        const empty=keptKeys.size===0;
        if(clear.disabled!==empty)clear.disabled=empty;
    }
    for(const [key, row] of Object.entries(trader_item_divs)) {
        const entry = inventory[key];
        if(!row.isConnected) trader_inventory_div.append(row);
        const price = entry ? tradeUnit(entry.item,'buy') : 0;
        const selected = selectedCounts.get(key) || 0;
        const status = vendorState({stock: entry?.count || 0, selected, price,
            money: character.money, buying: to_buy.value, selling: to_sell.value});
        let keep=row.querySelector('[data-shop-lock-key]');
        if(!keep){
            keep=document.createElement('button');
            keep.type='button';
            keep.dataset.shopLockKey=key;
            keep.onclick=e=>{e.stopPropagation();try{domainRegistry.command('shopLocks','toggle')(key);}catch(err){log_message(err.message,'notification');}};
            keep.title='Keep exactly the remaining units through this merchant’s stock refresh, including zero after purchase. Release this plan to receive ordinary future stock. No copy or free goods are created.';
            row.append(keep);
        }
        const kept=keptKeys.has(key),disabled=!entry?.count&&!kept;
        if(keep.getAttribute('aria-pressed')!==String(kept)){
            keep.textContent=kept?'Release':'Keep';
            keep.setAttribute('aria-pressed',String(kept));
        }
        if(keep.disabled!==disabled)keep.disabled=disabled;
        const empty=status.state==='sold-out'||status.state==='in-basket';
        if(row.dataset.vendorState!==status.state)row.dataset.vendorState=status.state;
        if(row.getAttribute('aria-disabled')!==String(empty))row.setAttribute('aria-disabled',String(empty));
        let label = row.querySelector('[data-vendor-status]');
        if(!label) { label = document.createElement('span'); label.dataset.vendorStatus = ''; row.querySelector('.item_additional_content').append(label); }
        if(label.textContent!==status.label)label.textContent=status.label;
        if(empty)updateInventoryCount(row,0);
    }
}
function refreshConditionRows() {
    for(const [slot, item] of Object.entries(character.getEquipment())) {
        const row = item_divs[slot];
        if(!row || !item) continue;
        let label = row.querySelector('[data-item-condition]');
        const text = conditionText(equipmentDurability, character, item);
        if(!text) { label?.remove(); continue; }
        if(!label) { label = document.createElement('span'); label.dataset.itemCondition = ''; row.append(label); }
        if(label.textContent !== text) label.textContent = text;
    }
}

//message log
const message_log = document.getElementById("message_box_div");

// Log reading: while the player is scrolled up, new lines do not move the log;
// a sticky "N new" control at the log's bottom edge jumps to the newest line.
let message_log_unread_count = 0;
let message_log_unread_anchor = null;
let batched_log_following;
let batched_log_scroll_requested = false;
function finish_batched_message_log() {
    if(batched_log_scroll_requested) log_follow.toNewest();
    batched_log_following = undefined;
    batched_log_scroll_requested = false;
}
// Registered before the unread listener below, so that one reads an up-to-date answer.
const log_follow = message_log && createLogFollow(message_log);
function is_message_log_near_bottom() {
    return log_follow ? log_follow.following() : true;
}
function hide_message_log_unread() {
    message_log_unread_count = 0;
    if(message_log_unread_anchor) message_log_unread_anchor.hidden = true;
}
function show_message_log_unread() {
    if(deferSimulationRender(show_message_log_unread, show_message_log_unread)) return;
    if(!message_log) return;
    if(!message_log_unread_anchor) {
        message_log_unread_anchor = document.createElement("div");
        message_log_unread_anchor.className = "log-unread-anchor";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "log-unread-button";
        button.setAttribute("data-log-unread", "");
        button.addEventListener("click", () => {
            log_follow.toNewest();
            hide_message_log_unread();
        });
        message_log_unread_anchor.appendChild(button);
    }
    const button = message_log_unread_anchor.firstChild;
    button.textContent = `${message_log_unread_count} new`;
    button.setAttribute("aria-label", `${message_log_unread_count} new log ${message_log_unread_count === 1 ? "message" : "messages"}, jump to newest`);
    //keep the anchor last so its sticky bottom edge sits over the visible log
    message_log.appendChild(message_log_unread_anchor);
    message_log_unread_anchor.hidden = false;
}
message_log?.addEventListener("scroll", () => {
    if(message_log_unread_count && is_message_log_near_bottom()) hide_message_log_unread();
}, {passive: true});
let dynamic_loot_message = null;
let dynamic_clear_message = null;

//enemy info
const combat_div = document.getElementById("combat_div");

const enemy_count_div = document.getElementById("enemy_count_div");
const clear_count_div = document.getElementById("clear_count_div");

//character health display
const current_health_value_div = document.getElementById("character_health_value");
const current_health_bar = document.getElementById("character_healthbar_current");
const health_tooltip_div = document.getElementById("character_health_tooltip");

//character stamina display
const current_stamina_value_div = document.getElementById("character_stamina_value");
const current_stamina_bar = document.getElementById("character_stamina_bar_current");
const stamina_tooltip_div = document.getElementById("character_stamina_tooltip");

//character xp display
const character_xp_div = document.getElementById("character_xp_div");
const character_level_div = document.getElementById("character_level_div");
const xp_bar_tooltip_div = document.getElementById("character_xp_tooltip");

//active effects display
const active_effects_tooltip = document.getElementById("effects_tooltip");
const active_effect_count = document.getElementById("active_effect_count");

const time_field = document.getElementById("time_div");
const weather_field = document.getElementById("weather_div");

const skill_bar_divs = {};
const skill_list = document.getElementById("skill_list"); watchSkillColumn(skill_list); fullNameOnHover(skill_list); // PS281, PS282
const skill_category_order = [];

const stance_bar_divs = {};
const stance_list = document.getElementById("stance_list");

const booklist_entry_divs = {};
const booklist_list = document.getElementById("books_list");

const bestiary_entry_divs = {};
const bestiary_list = document.getElementById("bestiary_list");

const combat_switch = document.getElementById("switch_to_combat")
const inventory_switch = document.getElementById("switch_to_inventory")

const quest_entry_divs = {};
const quest_list = document.getElementById("quest_list");
const quest_hiding_button = document.getElementById("quest_hiding_button");

const data_entry_divs = {
    reputation: document.getElementById("data_tab_reputation_div"),
};

const achievement_entry_divs = {};
const achievement_list = document.getElementById("achievement_list");
const achievement_box = document.getElementById("achievement_box_div");

const items_entry_divs = {};
const items_list = document.getElementById("data_tab_item_log_div");

const journal_box_to_controller = {
    achievement_box_div: "journal_show_achievements",
}

const dialogue_div_to_talkable = new WeakMap();
//this has no need to clear entries if HTMLElement used as a key stops existing, because that will be handled automatically and it just feels illegal

const notification_sources = new Map();

let skill_sorting = "name";
let skill_sorting_direction = "asc";

const inventory_sorting = {
    character: "name",
    trader: "name",
    storage: "name",
}

const inventory_sorting_direction = {
    character: "asc",
    trader: "asc",
    storage: "asc",
}

const message_count = {
    message_combat: 0,
    message_unlocks: 0,
    message_loot: 0,
    message_events: 0,
    message_background: 0,
    message_crafting: 0,
};

const dynamic_loot_message_types = {
    combat_loot: true,
    gathered_loot: true,
    total_gathered_loot: true,
}

const dynamic_clear_message_types = {
    location_xp_reward: true,
}


const stats_divs = {strength: document.getElementById("strength_slot"), agility: document.getElementById("agility_slot"),
                    dexterity: document.getElementById("dexterity_slot"), intuition: document.getElementById("intuition_slot"),
                    magic: document.getElementById("magic_slot"), 
                    attack_speed: document.getElementById("attack_speed_slot"), attack_power: document.getElementById("attack_power_slot"), 
                    defense: document.getElementById("defense_slot"), crit_rate: document.getElementById("crit_rate_slot"), 
                    crit_multiplier: document.getElementById("crit_multiplier_slot")
                    };

const other_combat_divs = {attack_points: document.getElementById("hit_chance_slot"), defensive_action: document.getElementById("defensive_action_slot"),
                           defensive_points: document.getElementById("defensive_action_chance_slot")
                          };

let effect_divs = {};

//equipment slots
const equipment_slots_divs = {head: document.getElementById("head_slot"), torso: document.getElementById("torso_slot"),
                              arms: document.getElementById("arms_slot"), ring: document.getElementById("ring_slot"),
                              weapon: document.getElementById("weapon_slot"), "off-hand": document.getElementById("off-hand_slot"),
                              legs: document.getElementById("legs_slot"), feet: document.getElementById("feet_slot"),
                              amulet: document.getElementById("amulet_slot"), artifact: document.getElementById("artifact_slot"),
                              cape: document.getElementById("cape_slot"),
                              pickaxe: document.getElementById("pickaxe_slot"),
                              axe: document.getElementById("axe_slot"),
                              sickle: document.getElementById("sickle_slot"),
                              shovel: document.getElementById("shovel_slot"),
                              fishing_pole: document.getElementById("fishing_slot"),
};

// Rarity colors come from rarity_palette.js per color scheme (Standard keeps
// the original colors). Rendered rarity spans carry data-rarity so a scheme
// switch can recolor them in place.
function current_color_scheme() {
    return document.documentElement.dataset.colorScheme;
}
function rarity_color(rarity) {
    return rarityColor(rarity, current_color_scheme());
}
function rarity_outline(rarity) {
    return select_outline_class(rarity_color(rarity));
}
function recolor_rarity_spans() {
    document.querySelectorAll("[data-rarity]").forEach(node => {
        const rarity = node.dataset.rarity;
        node.style.color = rarity_color(rarity);
        node.classList.remove("outline_black", "outline_white");
        node.classList.add(rarity_outline(rarity));
    });
}
new MutationObserver(recolor_rarity_spans).observe(document.documentElement, {attributes: true, attributeFilter: ["data-color-scheme"]});

// Session-only "new item" marker. Items present when the player first acts in
// game form the baseline; character inventory rows that appear later carry
// data-item-new until hovered or focused. Nothing is saved.
const inventory_known_keys = new Set();
const inventory_new_keys = new Set();
let inventory_baseline_taken = false;
function take_inventory_baseline(event) {
    if(inventory_baseline_taken || !event.isTrusted) return;
    if(event.target?.closest?.("#loading_screen, #hero_creation_panel")) return;
    inventory_baseline_taken = true;
    Object.keys(character.getItems()).forEach(key => inventory_known_keys.add(key));
    document.removeEventListener("pointerdown", take_inventory_baseline, true);
    document.removeEventListener("keydown", take_inventory_baseline, true);
}
document.addEventListener("pointerdown", take_inventory_baseline, true);
document.addEventListener("keydown", take_inventory_baseline, true);
function apply_inventory_new_marker(row, key) {
    if(!inventory_baseline_taken) {
        inventory_known_keys.add(key);
        return;
    }
    // Rows are keyboard-focusable so focus can clear the marker like hover does (S5).
    row.tabIndex = 0;
    if(!inventory_known_keys.has(key)) {
        inventory_known_keys.add(key);
        // New-item dot off (display setting): the item is simply known, never marked.
        if(getDisplaySetting("newDot") !== "off") inventory_new_keys.add(key);
    }
    if(inventory_new_keys.has(key) && getDisplaySetting("newDot") !== "off") row.setAttribute("data-item-new", "");
}
function clear_inventory_new_marker(event) {
    const row = event.target?.closest?.("[data-item-new]");
    if(!row) return;
    inventory_new_keys.delete(row.dataset.character_item);
    row.removeAttribute("data-item-new");
}

const crafting_pages = {};

let selected_crafting_category;
let selected_crafting_subcategory;
let crafting_filter_bound = false;
let crafting_filter_applied = false;
// Crafting screen (2026-10-13): the selected items recipe and its last receipt.
let selected_item_recipe = null; // {category, subcategory, recipe_id}
let opened_on = null; // the part of the first thing to make that Crafting last opened on
let item_recipe_return = null; // R12: {selection, title, scroll} while following a related recipe on the same station
let crafting_receipt = null; // {key, text}
let item_detail_signature = null;

const loading_progress_div = document.getElementById("loading_screen_loading_progress");

const backup_load_button = document.getElementById("backup_load_button");
const other_save_load_button = document.getElementById("import_other_save_button");

const export_button_tooltip = document.getElementById("export_button_tooltip");

const default_dialogue_return_text = "Nevermind";

/**
 * general function for clearing HTML content of an element, for easier management if approach changes
 * @param {HTMLElement} element 
 */
function clear_HTML_content(element) {
    if(!element) {return;}
    element.replaceChildren();
}

/**
 * general function for inserting (adding) HTML content to an element, for easier management if approach changes
 * @param {HTMLElement} element 
 * @param {String} html_string
 */
function insert_HTML(element, html_string) {
    element.insertAdjacentHTML("beforeend", html_string);
}

/**
 * general function for setting HTML content of an element, for easier management if approach changes
 * @param {HTMLElement} element 
 * @param {String} html_string
 */
function set_HTML(element, html_string) {
    clear_HTML_content(element);
    element.insertAdjacentHTML("beforeend", html_string);
}

function capitalize_first_letter(some_string) {
    return some_string.charAt(0).toUpperCase() + some_string.slice(1);
}

function uncapitalize_first_letter(some_string) {
    return some_string.charAt(0).toLowerCase() + some_string.slice(1);
}

/** Had it, or been told of it: Wend names the wood in his lesson, so a life that took it knows the word before cutting any. */
function heard_of(item_id) {
    return !!item_log.is_known(item_id) || item_id === FIRST_MAKE.log && global_flags.is_gathering_unlocked;
}

/**
 * If item was obtained at least once, returns its name. If it wasn't, returns "???" instead.
 * @param {String} item_id 
 * @returns 
 */
function obscure_name(item_id) {
    return heard_of(item_id) ? displayItemName(item_templates[item_id]) : "???";
}

function obscure_name_to_type(item_id) {
    return item_log.is_known(item_id) ? displayItemName(item_templates[item_id]) : "Unknown " + (item_templates[item_id].material_type || item_templates[item_id].component_type || "material");
}

function create_floating_effect(text, pos) {
    const effect_elem = document.createElement("div");
    // Cosmetic randomness (offset and path): never saved, never gameplay, so it
    // stays on Math.random and cannot shift a seeded stream.
    pos.x = pos.x + Math.random()*80-40;

    effect_elem.style.top = pos.y + "px";
    effect_elem.style.left = pos.x + "px";
    effect_elem.classList.add("floating_effect");
    effect_elem.innerText = text;

    effect_elem.posX = pos.x;
    effect_elem.posY = pos.y;

    document.body.appendChild(effect_elem);
    
    let timer = 0;

    let anim_interval;
    if(Math.random() > 0.5) {
        anim_interval = setInterval(()=> {
            effect_elem.style.top = effect_elem.posY - 2*timer**0.95 + "px";
            effect_elem.style.left = effect_elem.posX - Math.sin(timer/10)*20 + "px";
            effect_elem.style.opacity = (100-timer**.95)/100;
            timer++;
        }, 30);
    } else {
        anim_interval = setInterval(()=> {
            effect_elem.style.top = effect_elem.posY - 2*timer**0.95 + "px";
            effect_elem.style.left = effect_elem.posX - Math.cos(timer/8)*16 + "px";
            effect_elem.style.opacity = (100-timer**.95)/100;
            timer++;
        }, 30);
    }

    setTimeout(()=>{
        clearInterval(anim_interval);
        effect_elem.remove();
    }, 4*1000);
}

function clear_skill_bars() {
    Object.keys(skill_bar_divs).forEach(function(key) {
        delete skill_bar_divs[key];
    });
}

function clear_action_div() {
    while(action_div.lastElementChild) {
        action_div.removeChild(action_div.lastElementChild);
        location_choice_divs = {};
    }
}

/**
 * @param {Item} item
 * @param {Object} options
 * @param {String} options.class_name
 * @param {Boolean} options.skip_quality
 * @param {Array} options.quality array with 1 or 2 values (1 - show only it, instead of item's; 2 - show start comparison between the two)
 */
function create_item_tooltip(item, options = {}, is_trade = false) {
    let item_tooltip = document.createElement("span");
    item_tooltip.classList.add(options?.class_name || "item_tooltip");
    const html = create_item_tooltip_content({item, options, is_trade});
    insert_HTML(item_tooltip, html);
    item_tooltip.__item_tooltip_html = html;
    return item_tooltip;
}

function round(number) {
    return +number.toFixed(1);
}


/**
 * Writes comparison of hovered equippable item vs one currently equipped in same slot, to be used in item tooltip
 *
 * @param {Object} item the item being hovered
 * @param {Number} quality
 * @returns {String} HTML string
 */
function create_equipment_comparison(item, quality, baseline, qualityRange) {
    return equipmentComparisonHTML(item, baseline ?? character.getEquipment()[item?.equip_slot], {quality, qualityRange, baselineRole:baseline ? 'selected part' : 'equipped item', templates: item_templates, statNames: stat_names});
}

/**
 * @param {Object} params
 * @param {Item} params.item
 * @param {Object} params.options
 * @param {String} params.options.class_name
 * @param {String} params.options.trader
 * @param {Boolean} params.options.skip_quality
 * @param {Array} params.options.quality array with 1 or 2 values (1 - show only it, instead of item's; 2 - show start comparison between the two)
 */
// Rendering reads only the current validated player state. It never changes
// item templates, stable keys, native quantities, custody or discovery records.
let fieldcraftKnowledgeReader=()=>null;
export function setFieldcraftKnowledgeReader(read){if(typeof read!=='function')throw new Error('Bind the current player knowledge reader.');fieldcraftKnowledgeReader=read;}
function nativeItemView(item){return projectItemView(item,fieldcraftKnowledgeReader(),{name:item.getName(),description:item.description||''});}
export function displayItemName(item){return nativeItemView(item).name;} // BDT89: every item-name path reads the seat's own knowledge (ITM23)
function create_item_tooltip_content({item, options={}, is_trade = false}) {
    let item_tooltip = "";

    //different function used depending if its in trade (oh the horror...)
    const value_function = is_trade?"getValue":"getBaseValue";
    
    const item_view=nativeItemView(item);
    item_tooltip = `<b>${item_view.name}</b>`;
    item_tooltip += gearItemFactsHtml(item,item_view.description);

    let show_quality = item.quality && !options.skip_quality && item.use_quality;
    let quality = item.quality;
    if (show_quality && options?.quality && options.quality[0]) {
        quality = options.quality[0];
    }

    if(show_quality) {
        if(options?.quality?.length == 2) {
            const rarity_1 = item.getRarity(options.quality[0]);
            const rarity_2 = item.getRarity(options.quality[1]);
            const outline_class_1 = rarity_outline(rarity_1);
            const outline_class_2 = rarity_outline(rarity_2);
                
            item_tooltip += `<br><br><b>Quality: <span class="${outline_class_1}" data-rarity="${rarity_1}" style="color: ${rarity_color(rarity_1)}"> ${options.quality[0]}% </span> - <span class="${outline_class_2}" data-rarity="${rarity_2}" style="color: ${rarity_color(rarity_2)}"> ${options.quality[1]}% </span>`;
            if(rarity_1===rarity_2)item_tooltip += ` [${rarity_1}]</b>`;
            else item_tooltip += `<br>[<span class="${outline_class_1}" data-rarity="${rarity_1}" style="color: ${rarity_color(rarity_1)}">${rarity_1}</span>-<span class="${outline_class_2}" data-rarity="${rarity_2}" style="color: ${rarity_color(rarity_2)}">${rarity_2}</span>] </b>`;
        } else {
            const rarity = item.getRarity(quality);
            const outline_class = rarity_outline(rarity);
                
            item_tooltip += `<br><br><b class="${outline_class}" data-rarity="${rarity}" style="color: ${rarity_color(rarity)}">Quality: ${quality}% [${rarity}]</b>`;
        }
    }
    if(item.tags.unique) {
        item_tooltip += `<br><b class="item_unique outline_white">Unique</b>`;
    }

    //add stats if can be equipped
    if(item.item_type === "EQUIPPABLE") { 
        item_tooltip += `<br>Slot: <b>${item.equip_slot}</b>`;
        if(item.equip_slot === "weapon") {
            item_tooltip += `<br>Type: <b>${item.weapon_type}</b>`;
        }

        if(item.components) {
            let component_description = `<br><br><span class="item_component_list">`;
            const components = Object.keys(item.components);

            if (item.components) {
                //TODO future proof by looping through all components, not just static 2
                component_description += `[${item_templates[item.components[components[0]]].name}]`;
                if(!item.components[components[1]]) {
                    component_description += `<br>+<br>no [${components[1]}]`;
                } else {
                    component_description += `<br>+<br>[${item_templates[item.components[components[1]]].name}]`;
                }
            }

            component_description += `</span>`;
            item_tooltip += component_description;
        }

        if(show_quality && options?.quality?.length == 2) {
            if(item.getAttack) {
                item_tooltip += 
                    `<br><br>Attack: ${round(item.getAttack(options.quality[0]))} - ${round(item.getAttack(options.quality[1]))}`;
            } else if(item.getDefense) { 
                item_tooltip += 
                    `<br><br>Defense: ${resultRange(round(item.getDefense(options.quality[0])),round(item.getDefense(options.quality[1])))}`;
            } else if (item.offhand_type === "shield") {
                const block_multiplier = item.tags.ignore_skill ? character.getStats().total_multiplier.block_strength : 1;
                item_tooltip += 
                    `<br><br>Can block up to: ${round(item.getShieldStrength(options.quality[0])*block_multiplier)} - ${round(item.getShieldStrength(options.quality[1])*block_multiplier)} damage [base: ${item.getShieldStrength(options.quality[0])}-${item.getShieldStrength(options.quality[1])}]`;
            }

            const equip_stats_0 = item.getStats(options.quality[0]);
            const equip_stats_1 = item.getStats(options.quality[1]);
            if(Object.keys(equip_stats_0).length > 0) {
                item_tooltip += `<br>`;
            }
            Object.keys(equip_stats_0).filter(feltInFights).forEach(effect_key => {
                if(equip_stats_0[effect_key].flat != null) {
                    item_tooltip += 
                    `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: +${resultRange(equip_stats_0[effect_key].flat,equip_stats_1[effect_key].flat)}`;
                }
                if(equip_stats_0[effect_key].multiplier != null) {
                    item_tooltip += 
                    `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: ×${resultRange(equip_stats_0[effect_key].multiplier ?? 1,equip_stats_1[effect_key].multiplier ?? 1)}`;
                }
            });
        } else {
            if(item.getAttack) {
                item_tooltip += 
                    `<br><br>Attack: ${Math.round(10*item.getAttack())/10}`;
            } else if(item.getDefense) { 
                item_tooltip += 
                `<br><br>Defense: ${Math.round(10*item.getDefense())/10}`;
            } else if(item.offhand_type === "shield") {
                if(item.tags.ignore_skill) {
                    item_tooltip += 
                `<br><br>Can block up to: ${Math.round(10*item.getShieldStrength())/10} damage [unaffected by skill]`;
                } else {
                    item_tooltip += 
                `<br><br>Can block up to: ${Math.round(10*item.getShieldStrength()*(character.getStats().total_multiplier.block_strength))/10} damage [base: ${item.getShieldStrength()}]`;
                }
            }

            const equip_stats = item.getStats();
            if(Object.keys(equip_stats).length > 0) {
                item_tooltip += `<br>`;
            }
            Object.keys(equip_stats).filter(feltInFights).forEach(function(effect_key) {

                if(equip_stats[effect_key].flat != null) {
                    const sign = equip_stats[effect_key].flat > 0?"+":"";
                        item_tooltip +=
                    `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: ${sign}${equip_stats[effect_key].flat}`;
                }
                if(equip_stats[effect_key].multiplier != null) {
                        item_tooltip +=
                    `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: ×${equip_stats[effect_key].multiplier}`;
                    }
                });
        }
        const equip_bonus_skill_levels = item.getBonusSkillLevels();
        if(Object.keys(equip_bonus_skill_levels).length > 0) {
            item_tooltip += `<br>`;
        }
        Object.keys(equip_bonus_skill_levels).forEach(skill_key => {
            if(skill_key.includes("category_")) {
                item_tooltip +=  `<br>${skill_key} skills level: +${equip_bonus_skill_levels[skill_key]}`;
            } else {
                item_tooltip += `<br>${skills[skill_key].getName()} level: +${equip_bonus_skill_levels[skill_key]}`;
            }
        });
    }

    if(item.component_stats) {
        if(item.component_tier) {
            item_tooltip += `<br><br>Component tier: ${item.component_tier}`;
        }
        if(Object.keys(item.component_stats).length > 0 || item?.attack_value !== 0 || item?.attack_multiplier !== 1 || item?.defense_value !== 0) {
            item_tooltip += `<br><br>Basic stats: `;
        }
        if(item?.attack_value) {
            item_tooltip += `<br>Attack power: +${item.attack_value}`;
        }
        if(item?.attack_multiplier && item.attack_multiplier !== 1) {
            item_tooltip += `<br>Size-specific attack power: ×${item.attack_multiplier}`;
        }
        if(item?.defense_value) {
            item_tooltip += `<br>Defense: +${item.defense_value}`;
        }

        Object.keys(item.component_stats).filter(feltInFights).forEach(function(effect_key) {
            if(item.component_stats[effect_key].flat != null) {
                const sign = item.component_stats[effect_key].flat > 0?"+":"";
                item_tooltip += 
                `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: ${sign}${item.component_stats[effect_key].flat}`;
            }
            if(item.component_stats[effect_key].multiplier != null) {
                item_tooltip += 
                `<br>${capitalize_first_letter(effect_key).replaceAll("_"," ")}: ×${item.component_stats[effect_key].multiplier}`;
            }
        });
    }

    //for singular tooltips (i.e. not ones in crafting), add comparison with worn item
    if(!options.skip_comparison) {
        item_tooltip += create_equipment_comparison(item, quality, options.comparisonBaseline, options.quality);
    }

    if(item?.base_size) {
        item_tooltip += `<br><br>Size: ${item.getSize()}cm`;
    }

    if (item.effects?.length > 0) {
        item_tooltip += "<br><br>Effects: "

        for (let i = 0; i < item.effects.length; i++) {
            item_tooltip += create_effect_tooltip({ effect_name: item.effects[i].effect, duration: item.effects[i].duration, add_bonus: true }).outerHTML;
        }
    }

    if (item.item_type === "BOOK") {
        if(!item.isFinished()) {
            item_tooltip += `<br><br>Time to read: ${Math.ceil(item.getRemainingTime()*10)/10} minutes`;
            const upcoming = bookFinishLines(book_stats[item.name], format_bonuses);
            if(upcoming.length) item_tooltip += `<br>Finishing it will provide:${upcoming.map(l => `<br>- ${l}`).join('')}`;
        }
        else {
            item_tooltip += bookFinishedText(book_stats[item.name], character.name, format_bonuses);
            if(item.flavor_description) {
                item_tooltip += `<br><br><span class="italic">"${item.flavor_description}"</span>`;
            }
            if(item.additional_description) {
                item_tooltip += `<br><br><span>${item.additional_description}</span>`;
            }
        }
        
    }

    if(item.material_type) {
        item_tooltip += `<br><br>Material type: ${item.material_type}`;
    }

    if(!options.skip_inventory_count && !(options.quality?.length>1)) item_tooltip += `<br><br>You carry: ${character.getItems()[item.getInventoryKey()]?.count || 0}`;
    if(!options.skip_known_uses) item_tooltip += knownUsesHTML(item, known_recipe_variants(), {recipes, isKnown: id => item_log.is_known(id)});
    const bench = !options.skip_known_uses && item.material_type === 'pelt' && domainRegistry.command('gear_workshop', 'hideUse')?.(item);
    if(bench) item_tooltip += `<br><br>${bench}`;
    const offer = !options.skip_known_uses && domainRegistry.command('neighbors_view', 'lessonOffer')?.(item.id);
    if(offer) item_tooltip += `<br><br>${offer}`;

    if(options.pending) {
        item_tooltip += '<br><br>Pending '+options.pending+'. Select to undo one. The offer shows the total after prices and discounts.';
    } else if(!item.tags.unique && item.getBaseValue()) {
        if(!options.skip_quality && options?.quality?.length == 2) { 
            //ignore quality, instead use quality passed as param
            item_tooltip += `<br><br>Value: ${format_money(
            round_item_price(
                item[value_function]({quality:options.quality[0], region:current_location?.market_region})))} - ${format_money(round_item_price(item.getBaseValue({quality:options.quality[1]})
            ))}`;
        } else if(is_trade&&current_trader) {
            const side=options.trader?'buy':'sell';
            const unit=tradeUnit(item,side), original=unsaturatedUnit(item,side);
            item_tooltip += `<br><br>First unit: ${format_money(unit)}`;
            if(original!==null&&original!==unit)item_tooltip += ` [originally ${format_money(original)}]`;
        } else {
            item_tooltip += `<br><br>Value: ${format_money(round_item_price(item.getBaseValue({quality})))}`;
        }
    }

    const nourishmentText=foodPacingDescription(item);if(nourishmentText)item_tooltip+='<br>'+nourishmentText;
    return item_tooltip;
}

function xp_target_name(target) {
    if(target === "all" || target === "hero" || target === "all_skill") {
        return target.replace("_", " ");
    }
    if(target.includes("category_")) {
        return target.replace("category_", "") + " skills";
    }
    if(!skills[target]) {
        console.warn(`An xp multiplier names "${target}", which is not a skill, a category`
            + ` or an aggregate.`);
        return target;
    }
    // A skill nobody has found yet is named "?????" on its own row; in a sentence that reads as broken.
    const name = skills[target].getName();
    return /^\?+$/.test(name) ? "undiscovered skill" : name;
}

/** 
 * @param {Object} item_effect from item effects[]
 */

function create_effect_tooltip({effect_name, duration, add_bonus=false, descriptor=null}) {
    const effect = descriptor || effect_templates[effect_name];
    const tooltip = document.createElement("div");

    let tooltip_html_content = "";

    tooltip.classList.add("active_effect_tooltip");
    tooltip.dataset.effectKind=effect.tags?.debuff?'debuff':effect.tags?.buff?'buff':'condition';

    const name_span = document.createElement("span");
    name_span.classList.add("active_effect_name");
    insert_HTML(name_span, effect.name); // UIC198: a name, not a quoted code
    const duration_span = document.createElement("span");
    duration_span.classList.add("active_effect_duration");
    duration_span.innerText = duration == null ? "Until resolved" : ""+ format_time({time: {minutes: duration}});
    const top_div = document.createElement("div");
    top_div.classList.add("active_effect_name_and_duration");
    top_div.appendChild(name_span);
    top_div.appendChild(duration_span);
    tooltip.appendChild(top_div);

    const description = effectDescription(effect);
    if(description) {
        const description_p = document.createElement("div");
        description_p.classList.add("active_effect_description");
        description_p.innerText = description;
        tooltip.appendChild(description_p);
    }

    const effects_div = document.createElement("div");

    let effects;
    if(add_bonus) {
        effects = character.getEffectWithBonuses(effect);
    } else {
        effects = effect.effects;
    }

    for(const [key, stat_value] of Object.entries(effects.stats)) {
        tooltip_html_content += `<br>${capitalize_first_letter(stat_names[key])}`;
        
        let flat = false;
        if(stat_value.flat) {
            const sign = stat_value.flat > 0? "+":"";
            tooltip_html_content += `: ${sign}${Math.round(100*stat_value.flat)/100}${/_(regeneration|loss)_flat$/.test(key) ? '/s' : ''}`; // UIC198: the same unit the stamina and health bars show
            flat = true;

            
        }
        if(stat_value.multiplier) {
            if(flat) {
                tooltip_html_content += `, ×${Math.round(100*stat_value.multiplier)/100}`;
            } else {
                tooltip_html_content += `: ×${Math.round(100*stat_value.multiplier)/100}`;
            }
        }
    }

    
    const xp_multipliers = Object.keys(effects.xp_multipliers);
    if(xp_multipliers.length > 0) {
        //Same three cases models/skill.js handles, including category_ - which this copy
        //did not, so a category target would have asked the skill registry for it.
        const name = capitalize_first_letter(xp_target_name(xp_multipliers[0]));
        if(tooltip_html_content || tooltip.innerText) {
            tooltip_html_content += `<br>${name} xp gain: ×${effects.xp_multipliers[xp_multipliers[0]]}`;
        } else {
            tooltip_html_content = `${name} xp gain: ×${effects.xp_multipliers[xp_multipliers[0]]}`;
        }
        for(let i = 1; i < xp_multipliers.length; i++) {
            const name = capitalize_first_letter(xp_target_name(xp_multipliers[i]));
            tooltip_html_content += `<br>${name} xp gain: ×${effects.xp_multipliers[xp_multipliers[i]]}`;
        }
    }

    insert_HTML(tooltip, tooltip_html_content);
    tooltip.appendChild(effects_div);
    return tooltip;
}

function end_activity_animation(remove) {
    clearInterval(activity_anim);
    const div = document.getElementById("action_status_div");
    if(remove && div) {
        clear_HTML_content(div);
    }
}

/**
 * writes message to the message log; automatically swaps "%HeroName%" for player character name
 * @param {String} message_to_add text to display
 * @param {String} message_type used for adding proper class to html element
 */
// Snapshots contain only descriptions already available through native known
// subjects. They belong to this event, not a later lookup by display name.
function log_subject_snapshots(text, type, explicit=[]) {
    const subjects=[...explicit];
    if(type==='skill_raised'||type==='skill_unlocked')for(const skill of Object.values(skills)){
        if(!nativeSkillDiscovery(skill,character))continue;
        const name=skill.getName();
        if(!(text===`Unlocked new skill: ${name}`||text.startsWith(`${name} has reached level `)||text.startsWith('Skill ')&&text.endsWith(` upgraded to ${name}`)))continue;
        const subjectCard=document.createElement('div');
        const title=document.createElement('strong');title.textContent=name;subjectCard.append(title);
        const description=document.createElement('p');description.textContent=skill.description;subjectCard.append(description);
        const effect=document.createElement('p');effect.textContent=skill.get_effect_description?.()||'';subjectCard.append(effect);
        const level=document.createElement('p');level.textContent=`Level ${skill.getDefaultSkillXP().current_level} · ${skill.getCurrentXP()} / ${skill.getXPToNextLvl()} XP`;subjectCard.append(level);
        const rewards=get_unlocked_skill_rewards(skill.skill_id);
        if(rewards){const heading=document.createElement('strong');heading.textContent='Earned milestones';subjectCard.append(heading);const earned=document.createElement('p');set_HTML(earned,rewards);subjectCard.append(earned);}
        subjects.push({name,kind:'skill',html:subjectCard.innerHTML});
        if(text.includes('reaching a new milestone')&&rewards)subjects.push({name:'new milestone',kind:'milestone',html:`<strong>Earned skill milestones</strong><p>${rewards}</p>`});
    }
    // Item subjects require the original producer's key. A unique display name
    // in the current inventory is insufficient evidence of the event's quality.
    return subjects;
}
// R22: a combat line carries its event (combat_log.js). Its in-game minute is kept per
// occurrence, so a collapsed ×N line still lists when each one happened (UX18).
const combat_occurrence_time=()=>current_game_time.toString().split(' ')[1]?.replace(',','')||'';
// R22c (FC11, FC13): letters off merges same-text lines of one kind; each occurrence names its row.
const combat_key_options=()=>({byKind:(getDisplaySetting('panel.opponents.letters')||'off')==='off'});
const combat_occurrence=event=>[combat_occurrence_time(),occurrenceLabel(event)].filter(Boolean).join(' · ');
function mark_combat_line(message,event){
    message.dataset.combatOutcome=event.outcome;message.dataset.combatDirection=event.direction;
    message.dataset.combatKey=combatLogKey(event,combat_key_options());message.dataset.encounter=String(event.encounter);
    const slot=hostileSlot(event);if(slot!=null)message.dataset.combatSlot=String(slot);
    const subject=hostileSubject(event);if(subject)message.dataset.combatSubject=subject;
    addCombatOccurrence(message,combat_occurrence(event));
}
// Parity shell only: the next equivalent event on the newest line adds to its ×N instead of a line.
// Message counts and pruning stay per line; follow and unread keep their meaning.
function collapse_combat_repeat(event){
    if(getDisplaySetting('combatRepeatMode')==='detailed'||!message_log||document.getElementById('main_content')?.dataset.parity!=='r3')return false;
    const key=combatLogKey(event,combat_key_options());if(!key)return false;
    let last=message_log.lastElementChild;
    while(last&&!last.classList.contains('message_common'))last=last.previousElementSibling;
    if(!last||last.dataset.combatKey!==key)return false;
    const batch_log=deferSimulationRender(finish_batched_message_log,finish_batched_message_log);
    const following=batch_log&&batched_log_following!==undefined?batched_log_following
        :getDisplaySetting("logFollow")==="always"||is_message_log_near_bottom();
    if(batch_log)batched_log_following=following;
    // A merged line may stand for several opponents: it links to none of them (FC12).
    if(last.dataset.combatSlot!==undefined&&String(hostileSlot(event))!==last.dataset.combatSlot){last.dataset.combatSlot='many';delete last.dataset.combatSubject;}
    addCombatOccurrence(last,combat_occurrence(event));
    if(document.getElementById('message_show_combat')?.classList.contains('active_selection_button')){
        if(following){if(batch_log)batched_log_scroll_requested=true;else log_follow.toNewest();}
        else{message_log_unread_count+=1;show_message_log_unread();}
    }
    return true;
}
function compact_log_target(message,type){
    const originalText=message.textContent;let compactText;
    if(/attacked/.test(type))compactText=originalText.replace(' was hit for ',' takes ').replace(/ damage$/,'');
    else if(/evaded/.test(type))compactText=originalText.replace(' evaded an attack',' evaded');
    else if(type==='skill_raised'&&originalText.includes('reaching a new milestone')){const first=originalText.match(/^(.+?) has reached level (\d+)/);if(first)compactText=`${first[1]} · level ${first[2]} · new milestone`;}
    // Keep the original presentation intact, including its native markup. The
    // enhanced branch is visible only in the optional parity presentation.
    const original=document.createElement('span');original.className='log-original';original.append(...message.childNodes);
    const compact=document.createElement('span');compact.className='log-compact';
    if(compactText&&compactText!==originalText){compact.textContent=compactText;compact.title=originalText;}
    else compact.append(...original.cloneNode(true).childNodes);
    for(const n of compact.querySelectorAll('[id]'))n.removeAttribute('id');
    message.dataset.eventKind=type;message.append(original,compact);return compact;
}
function decorate_log_subjects(message,subjects,type){
    for(const subject of subjects){
        const walker=document.createTreeWalker(message,NodeFilter.SHOW_TEXT);let text;
        while(text=walker.nextNode()){
            if(text.parentElement.closest('button'))continue;
            const at=text.textContent.indexOf(subject.name);if(at<0)continue;
            const before=text.textContent.slice(0,at),after=text.textContent.slice(at+subject.name.length);
            const link=document.createElement('button');link.type='button';link.className='log-subject';link.dataset.subjectKind=subject.kind;link.textContent=subject.name;link.setAttribute('aria-label',`Inspect ${subject.kind}: ${subject.name}`);link.logDescription=subject.html;
            text.replaceWith(document.createTextNode(before),link,document.createTextNode(after));break;
        }
    }
    const actor=message.textContent.match(/^(.+?) (?:was hit|takes|evaded(?: an attack)?|was defeated|obtained)/)?.[1];
    if(actor){const walker=document.createTreeWalker(message,NodeFilter.SHOW_TEXT);let text;while(text=walker.nextNode()){if(text.parentElement.closest('button')||!text.textContent.startsWith(actor))continue;const span=document.createElement('span');span.className='log-actor';span.textContent=actor;text.replaceWith(span,document.createTextNode(text.textContent.slice(actor.length)));break;}}
    if(!/attacked|loot|skill_raised|skill_unlocked|level_up|victory|defeated/.test(type))return;
    const walker=document.createTreeWalker(message,NodeFilter.SHOW_TEXT),texts=[];let text;
    while(text=walker.nextNode())if(!text.parentElement.closest('button'))texts.push(text);
    for(const node of texts){const parts=node.textContent.split(/(\bx\d+|\b\d+(?:\.\d+)?%?|\[CRIT\])/g);if(parts.length===1)continue;
        node.replaceWith(...parts.map((part,index)=>{if(index%2===0)return document.createTextNode(part);const span=document.createElement('span');span.className='log-value';span.dataset.valueRole=part==='[CRIT]'?'critical':type.startsWith('hero_attacked')?'loss':type.startsWith('enemy_attacked')?'damage':type.startsWith('skill_')?'growth':'gain';span.textContent=part;return span;}));}
}
let combatReportsStopped=false;
export function setCombatReportsStopped(stopped){combatReportsStopped=!!stopped;return combatReportsStopped;}
let nativeLogBufferReader=null;
export function setNativeLogBufferReader(reader) {
    if(typeof reader!=='function')throw Error('Invalid native message buffer reader.');
    nativeLogBufferReader=reader;
}
 function log_message(message_to_add, message_type, details = {}) {
    // Explicit, transient report control. Simulation and existing history continue.
    if(combatReportsStopped&&document.getElementById('main_content')?.dataset.parity==='r3'&&/^(?:hero|enemy)_(?:attacked|missed|blocked|defeat)/.test(message_type))return;
    const buffer=nativeLogBufferReader?.();
    if(buffer){buffer.push([message_to_add,message_type,details]);return;}
    if(typeof message_to_add === 'undefined') {
        return;
    }
    if(details.combat && collapse_combat_repeat(details.combat)) return;

    message_to_add = message_to_add.replaceAll("%HeroName%", character.name).replaceAll("\n","<br>");
    //message_to_add = message_to_add.replaceAll("%HeroName%", character.name).replaceAll("<br>","\n");
    // Non-combat repeat of the newest visible line folds into its ×N (report_repeats.js).
    const repeat_key=getDisplaySetting('combatRepeatMode')==='detailed'?null:reportRepeatKey(message_type,message_to_add,details);
    let last_line=repeat_key&&message_log?.lastElementChild;
    while(last_line&&!last_line.classList.contains('message_common'))last_line=last_line.previousElementSibling;
    if(last_line&&last_line.dataset.reportRepeatKey===repeat_key){
        const batch=deferSimulationRender(finish_batched_message_log,finish_batched_message_log);
        const following=batch&&batched_log_following!==undefined?batched_log_following:getDisplaySetting("logFollow")==="always"||is_message_log_near_bottom();
        if(batch)batched_log_following=following;
        addCombatOccurrence(last_line,combat_occurrence_time());
        const shown=document.getElementById([...last_line.classList].find(c=>/^message_(?:events|loot|unlocks|background|crafting|combat)$/.test(c))?.replace("_","_show_"));
        if(shown?.classList.contains('active_selection_button')){
            if(following){if(batch)batched_log_scroll_requested=true;else log_follow.toNewest();}
            else{message_log_unread_count+=1;show_message_log_unread();}
        }
        return;
    }

    let message = document.createElement("div");
    message.classList.add("message_common");
    if(details.sessionOnly) message.dataset.reportSessionOnly = '';
    if(details.damageType === 'physical') {
        message.dataset.damageType = 'physical';
        message.dataset.damageTarget = message_type.startsWith('hero_') ? 'hero' : 'enemy';
    }

    let class_to_add = "message_default";
    let group_to_add = "message_events";

    //selects proper class to add based on argument
    switch(message_type) {
        case "enemy_defeated":
            class_to_add = "message_victory";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "hero_defeat":
            class_to_add = "message_hero_defeated";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "enemy_attacked":
            class_to_add = "message_enemy_attacked";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "enemy_attacked_critically":
            class_to_add = "message_enemy_attacked_critically";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "hero_attacked":
            class_to_add = "message_hero_attacked";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "hero_missed":
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;
        case "hero_blocked":
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;    
        case "enemy_missed":
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;    
        case "hero_attacked_critically":
            class_to_add = "message_hero_attacked_critically";
            group_to_add = "message_combat";
            message_count.message_combat += 1;
            break;

        case "combat_loot":
            class_to_add = "message_items_obtained";
            group_to_add = "message_loot";
            message_count.message_loot += 1;
            break;
        case "gathered_loot":
            class_to_add = "message_items_obtained";
            group_to_add = "message_loot";
            message_count.message_loot += 1;
            break;
        case "total_gathered_loot":
            class_to_add = "message_total_items_obtained";
            group_to_add = "message_loot";
            message_count.message_loot += 1;
            break;
        case "location_reward":
            group_to_add = "message_loot";
            message_count.message_loot += 1;
            break;
        case "location_xp_reward":
            group_to_add = "message_loot";
            message_count.message_loot += 1;
            break;
        case "skill_raised":
            class_to_add = "message_skill_leveled_up";
            group_to_add = "message_unlocks";
            message_count.message_unlocks += 1;
            break;
        case "level_up":
            group_to_add = "message_unlocks";
            message_count.message_unlocks += 1;
            break;
        case "activity_unlocked": 
            //currently uses default style class
            group_to_add = "message_unlocks";
            message_count.message_unlocks += 1;
            break;
        case "location_unlocked":
            class_to_add = "message_location_unlocked";
            group_to_add = "message_unlocks";
            message_count.message_unlocks += 1;
            break;
        case "dialogue_unlocked":
            group_to_add = "message_unlocks";
            message_count.message_unlocks += 1;
            break;

        case "message_travel":
            class_to_add = "message_travel";
            group_to_add = "message_events";
            message_count.message_events += 1;
            break;
        case "export_reward":
            class_to_add = "message_export_reward";
            group_to_add = "message_events";
            message_count.message_events += 1;
            break;
        case "activity_finished":
            group_to_add = "message_events";
            message_count.message_events += 1;
            break;
        case "activity_money":
            group_to_add = "message_events";
            message_count.message_events += 1;
            break;
        case "notification":
            message_count.message_events += 1;
            group_to_add = "message_events";
            class_to_add = "message_notification";
            break;
        case "background":
            message_count.message_background +=1;
            group_to_add = "message_background";
            break;
        case "crafting":
            message_count.message_crafting +=1;
            group_to_add = "message_crafting";
            break;
        case "purchase":
            message_count.message_events += 1;
            group_to_add = "message_events";
            class_to_add = "message_notification";
            message.classList.add("message_money");
            break;
        case "message_critical":
            message_count.message_events += 1;
            group_to_add = "message_events";
            class_to_add = "message_critical";
            break;
    }

    if(dynamic_loot_message_types[message_type] && game_options.do_dynamic_loot_message) {
        if(dynamic_loot_message) {
            dynamic_loot_message.remove();
            message_count.message_loot--; //count gets increased in the other place, so this is necessary to balance it (since the actual message number stays unchanged in this case)
        }

        dynamic_loot_message = message;
    }

    if(dynamic_clear_message_types[message_type] && game_options.do_dynamic_loot_message) {
        if(dynamic_clear_message) {
            dynamic_clear_message.remove();
            message_count.message_loot--; //same as above
        }

        dynamic_clear_message = message;
    }

    if(group_to_add === "message_combat" && message_count.message_combat > 80
    || group_to_add === "message_loot" && message_count.message_loot > 28
    || group_to_add === "message_unlocks" && message_count.message_unlocks > 40
    || group_to_add === "message_events" && message_count.message_events > 40
    || group_to_add === "message_background" && message_count.message_background > 28
    || group_to_add === "message_crafting" && message_count.message_crafting > 28
    ) {
        // find first child with specified group
        // delete it
        message_log.removeChild(message_log.getElementsByClassName(group_to_add)[0]);
        message_count[group_to_add]--;
    }
        
    // Log follow "always" (display setting) jumps to the newest line even while scrolled up.
    const batch_log = deferSimulationRender(finish_batched_message_log, finish_batched_message_log);
    const log_was_following = batch_log && batched_log_following !== undefined ? batched_log_following
        : getDisplaySetting("logFollow") === "always" || is_message_log_near_bottom();
    if(batch_log) batched_log_following = log_was_following;

    message.classList.add(class_to_add, group_to_add, ...reportTags(message_type, message_to_add, details).map(tag => `report-${tag}`)); // PS193: Story and Ready filters
    // Presentation metadata follows the native event kind, never inferred story
    // facts. Category and actor/outcome remain readable without color.
    message.dataset.logKind=message_type;
    message.dataset.logLabel=({message_combat:'Combat',message_loot:'Loot',message_unlocks:'Discovery',message_events:'Event',message_background:'World',message_crafting:'Crafting'})[group_to_add]||'Event';
    if(details.safeText) message.textContent = message_to_add;
    else set_HTML(message, message_to_add);
    const compact_node=compact_log_target(message,message_type);
    if(details.combat&&renderCombatLine(compact_node,details.combat))mark_combat_line(message,details.combat);
    else decorate_log_subjects(compact_node,log_subject_snapshots(message_to_add,message_type,details.subjects),message_type);
    // DSG13: a world that voices this kind adds its flavour and the useful part under the receipt.
    const world_family=currentWorldFamily(),voice=reportVoice({family:world_family,worldId:currentWorldId(),kind:message_type,text:message_to_add,band:is_night(current_game_time)?'night':'day',day:`${current_game_time.year}-${current_game_time.month}-${current_game_time.day}`});
    if(voice){
        message.dataset.world=world_family;
        const line=document.createElement('span');line.className='report-voice';
        const flavour=document.createElement('i');flavour.className='report-voice-flavour';flavour.textContent=voice.flavour;
        const useful=document.createElement('span');useful.className='report-voice-useful';useful.textContent=voice.useful;
        line.replaceChildren(flavour,' ',useful);
        message.append(line);
    }
    // One control per line: a voiced line's Open goes to the panel its useful part names.
    const panelId=details.panelId||voice?.panel||({message_combat:'combat',message_loot:'belongings',message_crafting:'crafting'}[group_to_add])||({skill_raised:'skills',skill_unlocked:'skills',activity_unlocked:'local-actions',location_unlocked:'local-actions'}[message_type]);
    if(panelId){
        const link=document.createElement('button');link.type='button';link.className='notice-panel-link';link.textContent=details.panelLabel||'Open';
        link.title=voice?.panel===panelId?'Open the panel this line names':'Open related panel';link.dataset.noticePanel=panelId;
        link.onclick=()=>{if(panelId==='skill-growth')openSkillGrowth();else if(panelId==='crafting'){if(document.querySelector('.choice_craft')||readPort('recipesReadable'))window.openCraftingWindow();}else if(!expandWorkspaceModule(panelId))openWorkspaceModule(panelId);};message.append(link);
    }
    if(details.calendarDate) {
        message.dataset.calendarDate = details.calendarDate;
        message.tabIndex = 0;
        message.title = details.description;
        message.setAttribute('aria-label', `${message_to_add}. ${details.description}`);
    }
    //message.innerText = message_to_add;
    insert_HTML(message, "<div class='message_border'> </>");

    message_log.appendChild(message);
    if(repeat_key){message.dataset.reportRepeatKey=repeat_key;addCombatOccurrence(message,combat_occurrence_time());}

    const button_id = group_to_add.replace("_","_show_"); //not the best way but likelihood of the ids being changed is quite low
    if(document.getElementById(button_id).classList.contains("active_selection_button")) {
        //scroll the message log but only if added message is in a not hidden category
        //and the player is not reading older lines; then count it as unread instead
        if(log_was_following) {
            if(batch_log) batched_log_scroll_requested = true;
            else log_follow.toNewest();
        } else {
            message_log_unread_count += 1;
            show_message_log_unread();
        }
    }
    
}

function unassign_dynamic_messages() {
    dynamic_loot_message = null;
    dynamic_clear_message = null;
}

// Transient Reports belong to the native body whose actions produced them.
// This is called after a durable replacement beginning, not on ordinary travel.
function reset_message_log_for_life() {
    message_log?.replaceChildren();
    for(const group of Object.keys(message_count))message_count[group]=0;
    unassign_dynamic_messages();hide_message_log_unread();
    batched_log_following=undefined;batched_log_scroll_requested=false;
}

function format_bonuses(bonuses) {
    let formatted = '';

    if(bonuses.stats) {
        let temp = '';
        Object.keys(bonuses.stats).forEach(stat => {
            if(bonuses.stats[stat].flat) {
                if(formatted) {
                    formatted += `, +${bonuses.stats[stat].flat} ${stat_names[stat]}`;
                } else {
                    formatted = `+${bonuses.stats[stat].flat} ${stat_names[stat]}`;
                }
            }
            if(bonuses.stats[stat].multiplier) {
                if(temp) {
                    temp += `, x${bonuses.stats[stat].multiplier} ${stat_names[stat]}`;
                } else {
                    temp = `x${bonuses.stats[stat].multiplier} ${stat_names[stat]}`;
                }
            }
        });

        if(formatted) {
            if(temp) {
                formatted += ", " + temp;
            }
        } else {
            formatted = temp;
        }
    }

    if(bonuses.xp_multipliers) {
        const xp_multipliers = Object.keys(bonuses.xp_multipliers);
        const name = xp_target_name(xp_multipliers[0]);

        if(formatted) {
            formatted += `, ×${bonuses.xp_multipliers[xp_multipliers[0]]} ${name} xp gain`;
        } else {
            formatted = `×${bonuses.xp_multipliers[xp_multipliers[0]]} ${name} xp gain`;
        }
        for(let i = 1; i < xp_multipliers.length; i++) {
            const name = xp_target_name(xp_multipliers[i]);
            formatted += `, ×${bonuses.xp_multipliers[xp_multipliers[i]]} ${name} xp gain`;
        }
    }

    return formatted;
}

function clear_message_log() {
    for(const key of Object.keys(message_count))message_count[key]=0;
    unassign_dynamic_messages();
    clear_HTML_content(message_log);
    hide_message_log_unread();
}

/**
 * @param {Array} loot_list [{item, count},...] 
 */
function log_loot({loot_list, is_combat=false, is_a_summary=false, is_dynamic=false}) {

    let message;
    let message_type;
    if(is_combat) {
        message_type = "combat_loot";
        message = 'Looted "';
    } else if(is_a_summary) {
        message_type = "total_gathered_loot";
        message = 'Gained in total: "';
    } else {
        message_type = "gathered_loot";
        message = 'Gained "';
    }

    const recent_loot = Object.values(loot_list.recent);
    const total_loot = Object.values(loot_list.total);

    if(recent_loot.length == 0) {
        //if dynamic is enabled, it will already be displayed; if not, there's nothing to display anyway
        return;
    }

    const loot_to_use = is_dynamic?total_loot:recent_loot;
    const recentByIdentity = new Map(recent_loot.map(entry => [entry.item_id || entry.item_key, entry]));
    const gainSuffix = entry => {
        const recent = recentByIdentity.get(entry.item_id || entry.item_key);
        return is_dynamic && recent ? `(+${recent.item_count})` : "";
    };
    let gains_msg = gainSuffix(loot_to_use[0]);

    const resolveItem = entry => entry.item_id ? item_templates[entry.item_id] : getItemFromKey(entry.item_key);
    let item = resolveItem(loot_to_use[0]);

    message += displayItemName(item) + `" x` + loot_to_use[0].item_count + gains_msg;

    if(loot_to_use.length > 1) {
        for(let i = 1; i < loot_to_use.length; i++) {
            gains_msg = gainSuffix(loot_to_use[i]);

            item = resolveItem(loot_to_use[i]);
            message += (`, "` + displayItemName(item) + `" x` + loot_to_use[i].item_count + gains_msg);
        }
    }
    
    const subjects=loot_to_use.map(entry=>{const item=entry.item_id?item_templates[entry.item_id]:getItemFromKey(entry.item_key);return {name:displayItemName(item),kind:'item',html:create_item_tooltip_content({item,options:{skip_comparison:true,skip_inventory_count:true}})};});
    log_message(message, message_type,{subjects});
}

function log_location_xp(current_xp, location_name) {
    log_message(`Obtained a total of ${current_xp.total}xp (${current_xp.recent}xp x${current_xp.count}) for clearing ${location_name}`, "location_xp_reward");
}


/**
 * Originally created for activities, despite the name, but is now used for actions as well.
 * @param {Object} settings 
 */
function start_activity_animation(settings) {
    end_activity_animation();
    activity_anim = setInterval(() => { //sets a tiny little "animation" for activity text
        const action_status_div = document.getElementById("action_status_div");
        
        //small safeguard in case something clears out activity without cancelling the animation
        if(!action_status_div) {
            end_activity_animation();
            return;
        }
        let end = "";
        if(action_status_div.innerText.endsWith("...")) {
            end = "...";
        } else if(action_status_div.innerText.endsWith("..")) {
            end = "..";
        } else if(action_status_div.innerText.endsWith(".")) {
            end = ".";
        }

        if(settings?.book_title) {
            const html_content = action_status_div.innerText;
            set_HTML(action_status_div, html_content.split(",")[0] + `, ${format_reading_time(item_templates[settings.book_title].getRemainingTime())} left` + end);
        }

        if(end.length < 3){
            insert_HTML(action_status_div, ".");
        } else {
            const html_content = action_status_div.innerText;
            set_HTML(action_status_div, html_content.substring(0, html_content.length - 3));
        }

     }, 600);
}

function update_displayed_trader() {
    for(const row of Object.values(trader_item_divs))row.remove();
    trader_item_divs = {};
    centerModes().open('trade', () => (window.exitTrade ?? window.exit_trade)()); // exitTrade also clears the page's in_trade and button display
    document.getElementById("trader_cost_mult_text").title="The first unit includes your terms. Check the total for larger orders and discounts.";
    document.getElementById("trader_cost_mult_value").textContent="first unit";
    update_displayed_trader_inventory();
}

function update_displayed_storage() {
    centerModes().open('storage', () => document.getElementById('exit_storage_button')?.click());
    update_displayed_storage_inventory();
}

// The purse brightens for a moment when its amount changes, so a sale or a fee is noticed without reading Reports.
let shownMoney = null;
function mark_purse_change() {
    const purse = document.getElementById("money_div"), before = shownMoney;
    shownMoney = character.money;
    if(before === null || before === character.money || !purse?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    purse.animate([{filter: 'brightness(1.9)'}, {filter: 'brightness(1)'}], {duration: 700, easing: 'ease-out'});
}
function update_displayed_money() {
    if(!ports()) whenPortsReady(update_displayed_money);
    if(deferSimulationRender(update_displayed_money, () => update_displayed_money(...arguments))) return;
    mark_purse_change();
    const own = ownHoldingsView(currentWorldId(), readPort('expansion'));
    const local = own?.purse ?? localPurseLabel(currentWorldId(), {money: character.money, held: id => character.getItems?.()[JSON.stringify({id})]?.count ?? 0});
    if(local) {set_HTML(document.getElementById("money_div"), `Your purse contains: ${local}`); return;}
    set_HTML(document.getElementById("money_div"), `Your purse contains: ${currentWorldId()==='book.lotm.tingen'||denominationsKnown() ? format_money(character.money) : `${character.money} coins (denominations unfamiliar)`}`);
}

function update_displayed_total_price(total_price) {
    refreshVendorStates();
    set_HTML(document.getElementById("trade_price_value"), format_money(total_price));
}

/**
 * 
 * @returns {HTMLElement}
 */
function create_trade_buttons(undo=false) {

    const trade_buttons = document.createElement("div");
    trade_buttons.classList.add("trade_ammount_buttons");

    for(const [amount, label, move, remove] of [[5, "5", "Move 5 into the deal", "Remove 5 from the deal"],
        [10, "10", "Move 10 into the deal", "Remove 10 from the deal"],
        [Infinity, "all", "Move all of them into the deal", "Remove all of these from the deal"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.classList.add("trade_ammount_button");
        button.textContent = label; button.title = undo ? remove : move;
        button.setAttribute("data-trade_ammount", amount);
        trade_buttons.appendChild(button);
    }

    return trade_buttons;
}

function sort_displayed_inventory({sort_by, target = "character", change_direction = false}) {
    let plus;
    let minus;


    if (sort_by) {
        if(change_direction) {
            if(sort_by === inventory_sorting[target]) {
                if(inventory_sorting_direction[target] === "asc") {
                    inventory_sorting_direction[target] = "desc";
                } else {
                    inventory_sorting_direction[target] = "asc";
                }
            } else {
                inventory_sorting_direction[target] = "asc";
            }
        }
    }
    else {
        sort_by = inventory_sorting[target];
    }

    //target = trader_inventory_div;
    plus = inventory_sorting_direction[target]==="asc"?1:-1;
    minus = inventory_sorting_direction[target]==="asc"?-1:1;
    inventory_sorting[target] = sort_by || "name";


    if(target === "trader") {
        target = trader_inventory_div;
    } else if(target === "character") {
        target = inventory_div;
    } else if(target === "storage"){
        target = storage_inventory_div;
    } else {
        console.warn(`Something went wrong, no such inventory as '${target}'`);
        return;
    }

    // Displayed lot numbers are local to this view, never sort keys.
    const sortName=row=>(row.packInfo?.batch?row.packInfo.original:row.querySelector(".item_name")?.textContent||"").toLowerCase().replaceAll('"',"");
    const ordered=[...target.children].filter(row=>!row.hasAttribute('data-harvest-group')&&!row.hasAttribute('data-pack-heading')).sort((a,b) => {
        //equipped items on top
        if(a.classList.contains("equipped_item_control") && !b.classList.contains("equipped_item_control")) {
            return -1;
        } else if(!a.classList.contains("equipped_item_control") && b.classList.contains("equipped_item_control")){
            return 1;
        } 

        //traded items on bottom
        if(a.classList.contains("item_to_trade") && !b.classList.contains("item_to_trade")) {
            return 1;
        } else if(!a.classList.contains("item_to_trade") && b.classList.contains("item_to_trade")) {
            return -1;
        }

        //equippables below non-equippables
        if(a.classList.contains("character_item_equippable") && !b.classList.contains("character_item_equippable")) {
            return 1;
        } else if(!a.classList.contains("character_item_equippable") && b.classList.contains("character_item_equippable")){
            return -1;
        } 
        if(a.classList.contains("trader_item_equippable") && !b.classList.contains("trader_item_equippable")) {
            return 1;
        } else if(!a.classList.contains("trader_item_equippable") && b.classList.contains("trader_item_equippable")){
            return -1;
        } 
        if(a.classList.contains("storage_item_equippable") && !b.classList.contains("storage_item_equippable")) {
            return 1;
        } else if(!a.classList.contains("storage_item_equippable") && b.classList.contains("storage_item_equippable")){
            return -1;
        } 

        //components below non-components
        if(a.children[0].children[0].children[0].innerText === "[Comp]" && b.children[0].children[0].children[0].innerText !== "[Comp]") {
            return 1;
        } else if(a.children[0].children[0].children[0].innerText !== "[Comp]" && b.children[0].children[0].children[0].innerText === "[Comp]") {
            return -1;
        }

        //books below non-books
        if(a.children[0].children[0].children[0].innerText === "[Book]" && b.children[0].children[0].children[0].innerText !== "[Book]") {
            return 1;
        } else if(a.children[0].children[0].children[0].innerText !== "[Book]" && b.children[0].children[0].children[0].innerText === "[Book]") {
            return -1;
        }


        const slot_a = a.dataset.item_slot;
        const slot_b = b.dataset.item_slot;
        /*
        //tools above non-tools
        if(!tool_slots.includes(slot_a) && tool_slots.includes(slot_b)) {
            return 1;
        } else if(tool_slots.includes(slot_a) && !tool_slots.includes(slot_b)){
            return -1;
        }
        */
        
        //other items by properties, name or otherwise by value
        if(sort_by === "type") {
            //slot
            
            if(slot_a != slot_b) { 
                return Object.keys(equipment_slots_divs).indexOf(a.dataset.item_slot) - Object.keys(equipment_slots_divs).indexOf(b.dataset.item_slot);
            }

            //usable
            if(a.classList.contains("character_item_usable") != b.classList.contains("character_item_usable")) {
                return b.classList.contains("character_item_usable") > a.classList.contains("character_item_usable") ? plus : minus;
            }
            if(a.classList.contains("trader_item_usable") != b.classList.contains("trader_item_usable")) {
                return b.classList.contains("trader_item_usable") > a.classList.contains("trader_item_usable") ? plus : minus;
            }
            if(a.classList.contains("storage_item_usable") != b.classList.contains("storage_item_usable")) {
                return b.classList.contains("storage_item_usable") > a.classList.contains("storage_item_usable") ? plus : minus;
            }

            let item_template_a = null;
            let item_template_b = null;

            if (target === inventory_div) {
                item_template_a = item_templates[JSON.parse(a.dataset.character_item).id];
                item_template_b = item_templates[JSON.parse(b.dataset.character_item).id];
            }
            else if (target === trader_inventory_div) {
                item_template_a = item_templates[JSON.parse(a.dataset.trader_item).id];
                item_template_b = item_templates[JSON.parse(b.dataset.trader_item).id];
            }
            else if (target === storage_inventory_div) {
                item_template_a = item_templates[JSON.parse(a.dataset.storage_item).id];
                item_template_b = item_templates[JSON.parse(b.dataset.storage_item).id];
            }

            if (item_template_a && item_template_b) {
                if (item_template_a.material_type != item_template_b.material_type) { 
                    return item_template_a.material_type > item_template_b.material_type ? plus : minus;
                }
                if (item_template_a.component_type != item_template_b.component_type) { 
                    return item_template_a.component_type > item_template_b.component_types ? plus : minus;
                }
                if (item_template_a.component_tier != item_template_b.component_tier) { 
                    return item_template_a.component_tier > item_template_b.component_tier ? plus : minus;
                }
                if (item_template_a.item_tier != item_template_b.item_tier) { 
                    return item_template_a.item_tier > item_template_b.item_tier ? plus : minus;
                }
            }

            //...otherwise, fall back to sorting by name in the parts below
        }

        if(sort_by === "name" || sort_by === "type") {
            const name_a = sortName(a);
            const name_b = sortName(b);
            if(name_a > name_b) {
                return plus;
            } else if(name_a < name_b) {
                return minus;
            } else {
                //if same name, sort based on quality 
                //works similar to sorting by value but is more precise
                //(shouldn't be possible to reach this for quality-less items)
                let value_a = Number.parseInt(a.dataset.item_quality);
                let value_b = Number.parseInt(b.dataset.item_quality);
                
                if(value_a > value_b) {
                    return plus;
                } else {
                    return minus;
                }
            }

        } else if(sort_by === "price") {
            // R18 (CTL13): order by the value the row shows, so sorting never reveals a hidden one.
            // A row that shows no value (unsellable) goes last in either direction; equal shown
            // values fall back to quality, then name, never to the unrounded base value.
            const shown_a = a.dataset.unsellable !== "true", shown_b = b.dataset.unsellable !== "true";
            if(shown_a !== shown_b) {
                return shown_a ? -1 : 1;
            }
            const name_order = () => {
                const name_a = sortName(a);
                const name_b = sortName(b);
                return name_a === name_b ? 0 : (name_a > name_b ? 1 : -1);
            };
            if(!shown_a) {
                return name_order();
            }
            const value_a = round_item_price(Number.parseInt(a.getAttribute(`data-item_value`)));
            const value_b = round_item_price(Number.parseInt(b.getAttribute(`data-item_value`)));
            if(value_a !== value_b) {
                return value_a > value_b ? plus : minus;
            }
            if("item_quality" in a.dataset && "item_quality" in b.dataset && a.dataset.item_quality !== b.dataset.item_quality) {
                return Number.parseInt(a.dataset.item_quality) > Number.parseInt(b.dataset.item_quality) ? plus : minus;
            }
            return name_order() * plus;
        }
    });
    if(target.harvestPack)return target.harvestPack.refresh(ordered);
    // A single new lot should not detach hundreds of retained rows or lose focus.
    let next=target.firstElementChild;
    for(const row of ordered){
        if(row===next)next=row.nextElementSibling;
        else if(target.moveBefore)target.moveBefore(row,next);
        else target.insertBefore(row,next);
    }
}

// Counts can change on either side of a trade, including a partial pick
// of a key already on the shelf. Never force a fresh layout per row.
function updateInventoryCount(row,count) {
    const value=String(count);
    if(row.dataset.item_count!==value)row.dataset.item_count=value;
    const span=row.getElementsByClassName("item_count")[0];
    const text=count===1?'':count===0?' x0':' ×'+count;
    if(span.textContent!==text)span.textContent=text;
}

// A pick can reprice several kinds of goods. Recompute both sides, but
// preserve a focused description and avoid touching unchanged shelf rows.
function updateInventoryTooltip(row,params) {
    const tooltip=row.querySelector(".item_tooltip");
    const html=create_item_tooltip_content(params);
    if(tooltip.__item_tooltip_html===html)return;
    set_HTML(tooltip,html);
    tooltip.__item_tooltip_html=html;
}

function updateInventoryPrice(span,html) {
    if(span.__item_value_html===html && span.innerHTML===span.__item_value_rendered)return;
    set_HTML(span,html);
    span.__item_value_html=html;
    span.__item_value_rendered=span.innerHTML;
}

function update_displayed_trader_inventory({item_key, trader_sorting="name", sorting_direction="asc", was_anything_new_added=false} = {}) {
    const trader = NPCRegistry.get(current_trader).getTraderComponent();
    const inventory = trader.getTradeInventory();

    // A pick can empty a shelf temporarily. Keep that exact row through
    // Undo, Cancel, purchase and resale so its count and status stay together.
    const buying=new Map(to_buy.items.map(row=>[row.item_key,row.count]));
    for(const inventory_key of item_key?[item_key]:Object.keys(inventory)) {
        const entry=inventory[inventory_key];
        if(!entry)continue;
        const {item}=entry;
        const item_count=entry.count-(buying.get(inventory_key)||0);
        if(item_count<0)throw new Error("Something is wrong with trader item count");
        const row=trader_item_divs[inventory_key];
        if(!row) {
            trader_item_divs[inventory_key] = create_inventory_item_div({key: inventory_key, item_count, target: "trader", is_trade: true});
            trader_inventory_div.appendChild(trader_item_divs[inventory_key]);
            was_anything_new_added = true;
        } else {
            updateInventoryCount(row,item_count);
            updateInventoryTooltip(row,{item,options:{trader:true},is_trade:true});
            const price=tradeUnit(item,'buy');
            updateInventoryPrice(row.querySelector('.item_value'),format_money(price,true));
        }
    }

    if(!item_key){
        const selling=new Set(to_sell.items.map(row=>row.item_key));
        for(const key of Object.keys(item_selling_divs)){
            if(selling.has(key))continue;
            item_selling_divs[key].remove();
            delete item_selling_divs[key];
        }
        for(let i = 0; i < to_sell.items.length; i++) {
            const key = to_sell.items[i].item_key;
            if(!item_selling_divs[key]) {
                //item not present - add to display
                item_selling_divs[key] = create_inventory_item_div({target: "trader", trade_index: i, is_trade: true});
                trader_inventory_div.appendChild(item_selling_divs[key]);
            } else {
                updateInventoryCount(item_selling_divs[key],to_sell.items[i].count);
            }
        }
    }
    
    refreshVendorStates();
    if(was_anything_new_added) {
        sort_displayed_inventory({target: "trader", sort_by: trader_sorting, direction: sorting_direction});
    }
}

/**
 * updates displayed inventory of the character (only inventory, worn equipment is managed by separate method)
 * 
 * if item_key/equip_slot is passed, it will instead only update the display of that one item
 * 
 * @param {Object} data
 * @param {Boolean} data.is_trade whethere player is in trade, affecting whether displayed price be basic or trade-specific
 */
// Bumped on every displayed-inventory refresh; native inventory changes all pass
// through here, so pollers can use it as a cheap change token.
let inventory_display_revision = 0;
export function inventoryDisplayRevision() {return inventory_display_revision;}
function update_displayed_character_inventory({item_key, equip_slot, character_sorting, sorting_direction="asc", was_anything_new_added=false, is_trade=false, skip_sorting=false} = {}) {
    if(!ports()) whenPortsReady(update_displayed_character_inventory);
    if(deferSimulationRender(update_displayed_character_inventory, () => update_displayed_character_inventory({character_sorting, sorting_direction, is_trade}))) return;
    inventory_display_revision++; if(!coinPricesHere(currentWorldId())) update_displayed_money(); // PS31: a purse of held stones changes with the pack
    if(quest_entry_divs[FARM_ORDER.quest]) refresh_farm_order();
    if(document.getElementById("crafting_window").style.display === "block") apply_crafting_filter();
    //removal of unneeded divs

    const equipment = character.getEquipment();

    if(!item_key){
        Object.keys(item_divs).forEach(div_key => {
            if(item_divs[div_key].classList.contains("equipped_item_control")) {
                //since equipment is keyed with slots and not item_keys, there might be something different under it, so needs additional check
                //div_key is the slot
                const item_key = item_divs[div_key].dataset.character_item;
                if(!equipment[div_key] || item_key !== equipment[div_key].getInventoryKey()) {
                    //character has nothing in this slot - remove
                    //character has something else in this slot - remove, will be recreated later
                    item_divs[div_key].remove();
                    delete item_divs[div_key];
                }
            } else {
                if(!character.getItems()[div_key]) {
                    item_divs[div_key].remove();
                    delete item_divs[div_key];
                }
            }
        });

        Object.keys(item_buying_divs).forEach(div_key => {
            if(to_buy.items.filter(x => x.item_key === div_key).length === 0){
                //not in trade list - remove
                item_buying_divs[div_key].remove();
                delete item_buying_divs[div_key];
            }
        });
    }
    //creation of missing divs and updating of others
    if(item_key) {
        //specific item to be updated
        let item_count = character.getItems()[item_key].count;

        //find if item is in to_sell, if so then grab the count and subtract it
        for(let i = 0; i < to_sell.items.length; i++) {
            if(item_key === to_sell.items[i].item_key) {
                item_count -= Number(to_sell.items[i].count);
                if(item_count == 0) {
                    item_divs[item_key]?.remove();
                    delete item_divs[item_key];
                    return;
                }
                if(item_count < 0) {
                    //shouldn't be possible to reach but who knows
                    throw new Error('Something is wrong with character item count');
                }
                break;
            }
        }

        was_anything_new_added = trader_item_divs[item_key];
        const item_div = create_inventory_item_div({key: item_key, item_count, target: "character", is_trade: is_trade});

        if(item_divs[item_key]) {
            item_divs[item_key].replaceWith(item_div);
            item_divs[item_key] = item_div;
        } else {
            item_divs[item_key] = item_div;
            inventory_div.appendChild(item_div);
        }

    } else if(equip_slot){
        //specific item slot to be updated
        const equip_div = create_inventory_item_div({key: equip_slot, target: "character", is_equipped: true, is_trade});

        if(item_divs[equip_slot]) {
            item_divs[equip_slot].replaceWith(equip_div);
            item_divs[equip_slot] = equip_div;
        } else {
            item_divs[equip_slot] = equip_div;
            inventory_div.appendChild(equip_div);
        }
    } else {
        //inventory items
        Object.keys(character.getItems()).forEach(inventory_key => {
            let item_count = character.getItems()[inventory_key].count;

            //find if item is in to_sell, if so then grab the count and subtract it
            for(let i = 0; i < to_sell.items.length; i++) {
                if(inventory_key === to_sell.items[i].item_key) {
                    item_count -= Number(to_sell.items[i].count);

                    if(item_count == 0) {
                        item_divs[inventory_key]?.remove();
                        delete item_divs[inventory_key];
                        return;
                    }
                    if(item_count < 0) {
                        //shouldn't be possible to reach but who knows
                        throw new Error('Something is wrong with character item count');
                    }
                    break;
                }
            }

            if(!item_divs[inventory_key]) {
                //not in display, add it
                item_divs[inventory_key] = create_inventory_item_div({key: inventory_key, item_count, target: "character", is_trade});
                inventory_div.appendChild(item_divs[inventory_key]);
                was_anything_new_added = true;
            } else {
                updateInventoryCount(item_divs[inventory_key],item_count);

                // A newly learned identity can change a retained vial row even
                // when its quantity did not change. Keys/counts stay untouched.
                const fieldcraft_view=nativeItemView(character.getItems()[inventory_key].item);
                if(fieldcraft_view.charge!==null){const label=item_divs[inventory_key].querySelector(".item_name");if(label&&label.textContent!==fieldcraft_view.name)label.textContent=fieldcraft_view.name;}
                updateInventoryTooltip(item_divs[inventory_key],{item:character.getItems()[inventory_key].item,is_trade});

                //grab and update price div, do it for all as trading can affect prices of multiple items
                if(!character.getItems()[inventory_key].item.tags.unsellable) {
                    const price_span = item_divs[inventory_key].getElementsByClassName("item_value")[0];
                    const price_html = is_trade
                        ? format_money(tradeUnit(character.getItems()[inventory_key].item,'sell'),true)
                        : (v => v > 0 && coinPricesHere(currentWorldId()) ? `${format_money(v, true)}` : '')(round_item_price(character.getItems()[inventory_key].item.getBaseValue())); // PS31: no known worth, no price
                    updateInventoryPrice(price_span,price_html);
                }
            }
        });

        Object.keys(equipment).forEach(eq_slot => {
            if(!item_divs[eq_slot]) {
                if(equipment[eq_slot]) {
                    item_divs[eq_slot] = create_inventory_item_div({key: eq_slot, target: "character", is_equipped: true,is_trade});
                    inventory_div.appendChild(item_divs[eq_slot]);
                    was_anything_new_added = true;
                }
            }
        });

        for(let i = 0; i < to_buy.items.length; i++) {
            const key = to_buy.items[i].item_key;
            if(!item_buying_divs[key]) {
                item_buying_divs[key] = create_inventory_item_div({target: "character", trade_index: i,is_trade});
                inventory_div.appendChild(item_buying_divs[key]);
            } else {
                updateInventoryCount(item_buying_divs[key],to_buy.items[i].count);
            }
        }
    }
    
    refreshConditionRows();
    positionFocusedItemDetail();
    if(was_anything_new_added && !skip_sorting) {
        sort_displayed_inventory({target: "character", sort_by: character_sorting, direction: sorting_direction});
    } else if(item_key||equip_slot) {
        inventory_div.harvestPack?.refresh();
    }
}

function update_displayed_storage_inventory({item_key, sorting_direction="asc", was_anything_new_added=false} = {}) {
    if(deferSimulationRender(update_displayed_storage_inventory, () => update_displayed_storage_inventory({sorting_direction}))) return;
    const inventory = player_storage.getItems();

    //removal of unneeded divs
    if(!item_key){
        Object.keys(storage_item_divs).forEach(div_key => {
            if(!inventory[div_key]) {
                storage_item_divs[div_key].remove();
                delete storage_item_divs[div_key];
            }
        });
    }

    //creation of missing divs and updating of others
    if(item_key) {
        const item_count = inventory[item_key].count;
        storage_item_divs[item_key].remove();
        delete storage_item_divs[item_key];
        storage_item_divs[item_key] = create_inventory_item_div({key: item_key, item_count, target: "storage"});
        storage_inventory_div.appendChild(storage_item_divs[item_key]);
        was_anything_new_added = true;
    } else {
        Object.keys(inventory).forEach(inventory_key => {
            let item_count = inventory[inventory_key].count;


            if(!storage_item_divs[inventory_key]) {
                //not in display, add it
                storage_item_divs[inventory_key] = create_inventory_item_div({key: inventory_key, item_count, target: "storage"});
                storage_inventory_div.appendChild(storage_item_divs[inventory_key]);
                was_anything_new_added = true;
            } else {
                //in display, just update it
                let div_count = Number.parseInt(storage_item_divs[inventory_key].getElementsByClassName("item_count")[0].innerText.replace(/[x×]/,""));
                if(Number.isNaN(div_count)) {
                    div_count = 0;
                }
                if(div_count != item_count) {
                    if(item_count > 1) {
                        storage_item_divs[inventory_key].getElementsByClassName("item_count")[0].innerText = ` ×${item_count}`;
                    } else {
                        storage_item_divs[inventory_key].getElementsByClassName("item_count")[0].innerText = ``;
                    }
                }
            }
        });

    }
    
    if(!item_key && was_anything_new_added) {
        sort_displayed_inventory({target: "storage", direction: sorting_direction});
    }
}

function exit_displayed_storage() {
    centerModes().close('storage');
}

/**
 * creates a single item div for hero/trader, used to fill displayed inventories
 * @param {Object} params
 * @param {String} params.key inventory key /or/ equip slot if is_equipped
 * @param {Number} params.item_count
 * @param {String} params.target character/trader/storage
 * @param {Boolean} params.is_equipped
 * @param {Number} params.trade_index index in to_buy/to_sell
 * @param {Boolean} params.is_trade true => item is either in trader or being traded (affects display, skipping some elements)
 * @returns 
 */
function create_inventory_item_div({key, item_count, target, is_equipped, trade_index, is_trade = false}) {

    const item_control_div = document.createElement("div");
    item_control_div.tabIndex = 0;
    const item_div = document.createElement("div");
    const item_name_div = document.createElement("div");
    const item_additional = document.createElement("div");
    item_additional.classList.add("item_additional_content");

    let target_item;
    let target_class_name;
    let item_class;
    let options = {};
    if(target === "trader") {
        options.trader = true;
    } else if(target === "storage") {
        options.storage = true;
    }

    if(is_equipped) {
        target_item = character.getEquipment()[key];
        key = target_item.getInventoryKey();
        item_count = item_count ?? 1;
        item_class = "equipped_item";
        target_class_name = "character_item";
    } else {
        item_class = "inventory_item";
        if(target === "character") {
            if(typeof trade_index === "undefined") {
                target_item = character.getItems()[key].item;
                item_count = item_count || character.getItems()[key].count;
            } else {
                const selected = to_buy.items[trade_index].item_key;
                target_item = NPCRegistry.get(current_trader).getTraderComponent().getTradeInventory()[selected]?.item ?? getItemFromKey(selected);
                item_count = item_count || to_buy.items[trade_index].count;
            }
            target_class_name = "character_item";
        } else if(target === "trader") {
            if(typeof trade_index === "undefined") {
                target_item = NPCRegistry.get(current_trader).getTraderComponent().getTradeInventory()[key].item;
                item_count = item_count || NPCRegistry.get(current_trader).getTraderComponent().getTradeInventory()[key].count;
            } else {
                const selected = to_sell.items[trade_index].item_key;
                target_item = character.getItems()[selected]?.item ?? getItemFromKey(selected);
                item_count = item_count || to_sell.items[trade_index].count;
            }
            target_class_name = "trader_item";
        } else if(target === "storage") {
            target_item = player_storage.getItems()[key].item;
            item_count = item_count || player_storage.getItems()[key].count;
            target_class_name = "storage_item";
        } else {
            throw new Error(`"${target}" is not a correct inventory owner`);
        }
    }

    if(target_item.use_quality) {
        item_control_div.dataset.item_quality = target_item.quality;
    }

    clear_HTML_content(item_name_div);
    let name_tag, name_class = "", name_text = nativeItemView(target_item).name; // the row's name line is drawn by src/ui/inventory_row.js (PS292)
    if(is_trade) name_text = datedLotName(name_text, target_item.materialLineage?.history.at(-1)?.at);
    if(target_item.tags?.equippable) {
        name_tag = {className: "item_slot", text: `[${target_item.tags.tool ? "tool" : target_item.equip_slot}]`};
        item_name_div.classList.add(`${item_class}_name`);
        item_div.appendChild(item_name_div);

        item_control_div.classList.add(`${item_class}_control`, `${target_class_name}_control`, `${target_class_name}_equippable`);
        item_control_div.appendChild(item_div);

        if(typeof trade_index !== "undefined") {
            item_div.classList.add(`${item_class}`, `${target_class_name}`, `trade_item_equippable`);
        } else {
            item_div.classList.add(`${item_class}`, `${target_class_name}`, `item_equippable`);
        }
        item_control_div.dataset.item_slot = target_item.equip_slot;
        //
    } else if(target_item.tags.component) {
        //
        name_tag = {className: "item_category", text: "[Comp]"};
        item_name_div.classList.add(`${item_class}_name`);
        item_div.appendChild(item_name_div);

        item_control_div.classList.add(`${item_class}_control`, `${target_class_name}_control`, `${target_class_name}_component`);
        item_control_div.appendChild(item_div);

        item_div.classList.add(`${item_class}`, `${target_class_name}`, "item_component");
        //
    } else if(target_item.tags.book) {
        //
        name_tag = {className: "item_category", text: "[Book]"}; name_class = "book_name"; name_text = `"${target_item.name}"`;
        item_name_div.classList.add(`${item_class}`);

        if(target_item.isFinished()) {
            item_div.classList.add("book_finished");
        } else if(get_current_book() === target_item.name) {
            item_control_div.classList.add("book_active");
        }
        //
    } else {
        //
        name_tag = {className: "item_category", text: ""};
    }

    const item_rarity = target_item.use_quality && target_item.quality ? target_item.getRarity() : null;
    item_name_div.append(...inventoryNameParts({tag: name_tag, name: name_text, nameClass: name_class, count: item_count,
        quality: item_rarity === null ? null : {value: target_item.quality, rarity: item_rarity, outline: rarity_outline(item_rarity), color: rarity_color(item_rarity)}}));

    item_name_div.classList.add(`${item_class}_name`);

    if(target === "character") {
        const item_faving_div = document.createElement("div");
        item_faving_div.classList.add("item_fav_div");
        const icon = document.createElement("i");
        icon.classList.add("material-icons", "item_fav_icon");
        // The ligature word is a glyph, not text; the control carries the name (UR121, element audit UIC108).
        icon.setAttribute("aria-hidden", "true"); item_faving_div.setAttribute("aria-label", "Toggle favorite");
        if(typeof trade_index === "undefined") {
            if(favourite_items[key]) {
                icon.innerText = 'star';
                item_control_div.classList.add("character_item_faved");
            } else {
                icon.innerText = 'star_border';
            }
        }
        item_faving_div.appendChild(icon);

        item_div.appendChild(item_faving_div);
    }

    item_div.appendChild(item_name_div);

    item_div.classList.add(`${item_class}`, `${target_class_name}`, `item_${target_item.item_type.toLowerCase()}`);

    // A pending row is displayed on the opposite side. Its destination's
    // list price would contradict the basket's actual, possibly mixed quote.
    if(trade_index!==undefined)options.pending=target==="trader"?"sale":"purchase";
    item_div.appendChild(create_item_tooltip(target_item, options, is_trade));

    item_control_div.classList.add(`${item_class}_control`, `${target_class_name}_control`, `${target_class_name}_${target_item.item_type.toLowerCase()}`);
    item_control_div.setAttribute(`data-${target_class_name}`, `${target_item.getInventoryKey()}`);
    item_control_div.setAttribute("data-item_count", `${item_count}`);
    if(target==='character'&&!is_equipped&&trade_index===undefined){
        const grade=rawHarvestGrade(target_item);
        if(grade){
            item_control_div.dataset.harvestPart=target_item.id;
            item_control_div.dataset.harvestGrade=grade;
        }
    }
    item_control_div.setAttribute("data-item_value", `${target_item.getBaseValue()}`); //is only used as sorting param
    item_control_div.appendChild(item_div);

    if(target === "character") {
        if(target_item.item_type === "BOOK") item_div.classList.add("item_book");
        const equip_control = typeof trade_index === "undefined" && target_item.tags.equippable ? (is_equipped ? "off" : "on") : null;
        item_additional.append(...inventoryControls({ // the controls are drawn by src/ui/inventory_row.js (PS292)
            usable: target_item.item_type === "USABLE" ? (target_item.tags.food ? "[eat]" : "[use]") : null, // UIC198: food says what using it does
            readable: target_item.item_type === "BOOK", autoActive: !!favourite_consumables[target_item.id],
            // Generated vials and manual-use tools (a lamp toggles) require deliberate use of their exact owned key.
            offerAuto: !target_item.mixture && !target_item.tags.manual_use, equip: equip_control}));
    } 

    let item_value_span = document.createElement("span");
    item_value_span.classList.add("item_value", "item_controls");

    if(!target_item.tags.unsellable) {
        item_additional.appendChild(create_trade_buttons(!!options.pending));
        if(options.pending){
            item_value_span.textContent="Undo";
            item_value_span.title="Remove one from this "+options.pending;
        }else{
            const shown_value = is_trade&&current_trader ? tradeUnit(target_item,options.trader?'buy':'sell') :
                round_item_price(target_item.getBaseValue());
            if(shown_value > 0 && coinPricesHere(currentWorldId()))updateInventoryPrice(item_value_span,format_money(shown_value,true)); // PS31: a thing with no known worth here shows no price
        }
    } else {
        item_control_div.setAttribute("data-unsellable", "true");
        clear_HTML_content(item_value_span);
    }

    item_additional.appendChild(item_value_span);
    item_control_div.appendChild(item_additional);
    if(target==="character" && trade_index===undefined) {
        // Native Gear delegates Take off only for armor and weapons. Keep
        // the inventory action available for occupied tool slots too.
        if(is_equipped&&target_item.tags.tool)item_control_div.dataset.wornTool='';
        const at=target_item.materialLineage?.history.at(-1)?.at;
        item_control_div.packInfo=describePackRow(target_item,name_text,is_equipped,materialStamp(at));
    }

    if(typeof trade_index !== "undefined") {
        item_control_div.classList.add('item_to_trade');
    }

    if(target === "character" && !is_equipped && typeof trade_index === "undefined") {
        apply_inventory_new_marker(item_control_div, key);
    }

    if(is_equipped) {
        const text = conditionText(equipmentDurability, character, target_item);
        if(text) { const label = document.createElement("span"); label.dataset.itemCondition = ""; label.textContent = text; item_control_div.append(label); }
    }
    return item_control_div;
}

/**
 * updates the displayed worn items + attaches tooltips
 */
function update_displayed_equipment() {
    const equipment = character.getEquipment();
    Object.keys(equipment_slots_divs).forEach(function(key) {
        equipment_slots_divs[key].tabIndex = 0;
        let eq_tooltip; 

        if(equipment[key] == null) { //no item in slot
            eq_tooltip = document.createElement("span");
            eq_tooltip.classList.add("item_tooltip");
            set_HTML(equipment_slots_divs[key], `${key.replace("_"," ")} slot`);
            equipment_slots_divs[key].classList.add("equipment_slot_empty");
            set_HTML(eq_tooltip, `Your ${key.replace("_"," ")} slot`);
        } else {
            set_HTML(equipment_slots_divs[key], displayItemName(equipment[key]));
            equipment_slots_divs[key].classList.remove("equipment_slot_empty");
            
            eq_tooltip = create_item_tooltip(equipment[key]);
        }
        equipment_slots_divs[key].appendChild(eq_tooltip);
    });
}

/**
 * updates displayed star icon to match whether target is in favs or not
 * @param {HTMLDivElement} node 
 * @param {Boolean} is_fav 
 */
function update_fav_display(node, is_fav) {
    if(is_fav) {
        node.children[0].innerText = "star";
        node.parentNode.parentNode.classList.add("character_item_faved");
    } else {
        node.children[0].innerText = "star_border";
        node.parentNode.parentNode.classList.remove("character_item_faved");
    }
}

function update_displayed_book(book_id) {
    const book = item_templates[book_id];
    const book_key = book.getInventoryKey();

    if(book.isFinished()) {
        item_divs[book_key].classList.add("book_finished");
        item_divs[book_key].classList.remove("book_active");
    } else if(get_current_book() === book.name) {
        item_divs[book_key].classList.add("book_active");
    } else {
        item_divs[book_key].classList.remove("book_active");
    }

    item_divs[book_key].getElementsByClassName("item_tooltip")[0].remove();
    item_divs[book_key].getElementsByClassName("item_book")[0].appendChild(create_item_tooltip(book));



    const percent = Math.min(book_stats[book_id].accumulated_time / book_stats[book_id].required_time, 1);
    const progressBar = document.getElementById("action_progress_bar");
    if(progressBar) set_bar_fraction(progressBar, percent);
}

function update_displayed_location_identity(location) {
    location_name_span.innerText = location.name;
    document.getElementById("location_description_div").innerText = location.getDescription();
    centerModes().refresh();
}

function update_displayed_normal_location(location) {
    centerModes().local();
    if(centerModes().mode==='crafting')refresh_crafting_detail();
    clear_action_div();
    clear_HTML_content(location_types_div);
    combat_div.style.display = "none";
    location_tooltip.innerText = "";

    document.documentElement.style.setProperty('--location_desc_tooltip_visibility', "hidden");

    enemy_count_div.style.display = "none";
    clear_count_div.style.display = "none";
    document.documentElement.style.setProperty('--actions_div_height', getComputedStyle(document.body).getPropertyValue('--actions_div_height_default'));
    document.documentElement.style.setProperty('--actions_div_top', getComputedStyle(document.body).getPropertyValue('--actions_div_top_default'));
    
    inventory_switch.click();
    combat_switch.style.pointerEvents = "none";
    combat_switch.style.cursor = "default";
    combat_switch.style.color = "gray";

    location_name_span.innerText = current_location.name;
    document.getElementById("location_description_div").innerText = current_location.getDescription();

    update_location_icon(location);

    /////////////////////////////////
    //add butttons to change location

    const available_locations = location.connected_locations.filter(loc => (loc.location.canBeStarted(get_context()) && !loc.location.is_challenge));
    if(available_locations.length > 0) {
        location_choice_divs["locations"] = create_location_choice_dropdown({name: "Move somewhere else", icon: "directions", class_name: "choice_travel"});

        location_choice_divs["locations"].append(...create_location_choices({location: location, category: "travel"}));
    }
    
    /////////////////////////////
    //add buttons for fast travel

    const available_fast_travel = 
    [
        ...Object.keys(favourite_locations).filter(key => (key !== current_location.id)), 
        ...Object.keys(unlocked_beds).filter(key => (key !== current_location.id && locations[key].canBeStarted(get_context())))
    ];

    if((available_fast_travel.length + (last_combat_location?1:0)) > 0) {
        location_choice_divs["fast_travel"] = create_location_choice_dropdown({name: "Fast travel", icon: "directions", class_name: "choice_travel"});

        location_choice_divs["fast_travel"].append(...create_location_choices({location: location, category: "fast_travel"}));
    }

    /////////////////////////////
    //add button to open crafting
    if(global_flags.is_crafting_unlocked) {
        if(Object.keys(accessoryCraftingTiers(location, undefined, global_flags.is_crafting_unlocked)).length) {
            const crafting_button = document.createElement("div");
            crafting_button.classList.add("location_choices", "choice_craft");
            crafting_button.setAttribute("onclick", 'openCraftingWindow()');
            insert_HTML(crafting_button, `<i class="material-icons">construction</i> ${(location.crafting?.use_text && translate(location.crafting.use_text)) || 'Cook with travel hearth'}`);
            location_choice_divs["crafting"] = crafting_button;
            //action_div.appendChild(crafting_button);

            crafting_button.appendChild(create_crafting_station_tooltip(location.crafting));
        }
    }

    ///////////////////////////
    //add button to go to sleep

    if(location.housing?.isUnlocked()) { 
        const start_sleeping_div = document.createElement("div");
        
        insert_HTML(start_sleeping_div, '<i class="material-icons">bed</i>  ' + sleepWords(translate(location.housing.text_to_sleep), config.time_speedup_when_sleeping));
        start_sleeping_div.id = "start_sleeping_div";
        start_sleeping_div.setAttribute('onclick', 'start_sleeping()');

        location_choice_divs["sleeping"] = start_sleeping_div;
        if(location.housing.personal_storage!==false) {
            const open_storage_div = document.createElement("div");
            insert_HTML(open_storage_div, '<i class="material-icons">inventory_2</i>  Open your personal chest');
            open_storage_div.id = "open_storage_div";
            open_storage_div.setAttribute('onclick', 'openStorage()');
            location_choice_divs["storage"] = open_storage_div;
        }
        //action_div.appendChild(start_sleeping_div);
    }
    
    ////////////////////////////////////
    //add buttons for starting dialogues

    const talkable_npcs = location.npcs.filter(npc_id => {
        const npc = NPCRegistry.get(npc_id);
        if(!npc.canBeDisplayed(get_context()) || !npc.getDialogueComponent().canBeDisplayed(get_context())) {
            return false;
        } else {
            let lines_available = Object.keys(npc.getAvailableTextlines(get_context())).length;
            let actions_available = Object.keys(npc.getAvailableActions(get_context())).length;

            return lines_available + actions_available > 0;
        }
    });

    if(talkable_npcs.length > 0) {
        location_choice_divs["dialogues"] = create_location_choice_dropdown({name: "Talk to someone", icon: "question_answer", class_name: "choice_dialogue"});

        location_choice_divs["dialogues"].append(...create_location_choices({location: location, category: "talk"}));
    }

    /////////////////////////
    //add buttons for trading

    const tradeable_npcs = location.npcs.filter(npc_id => {
        const npc = NPCRegistry.get(npc_id);
        return npc.tags.trader && npc.canBeDisplayed(get_context()) && npc.canBeTradedWith(get_context());
    });

    if(tradeable_npcs.length > 0) {
        location_choice_divs["traders"] = create_location_choice_dropdown({name: "Visit a merchant", icon: "storefront", class_name: "choice_trade"});

        location_choice_divs["traders"].append(...create_location_choices({location: location, category: "trade"}));
    }

     ////////////////////////////////////
    //add buttons for using interactables

    const interactables = location.interactables.filter(interactable_id => {
        const interactable = interactableRegistry.get(interactable_id);
        if(!interactable.canBeDisplayed(get_context()) || !interactable.getDialogueComponent().canBeDisplayed(get_context())) {
            return false;
        } else {
            let lines_available = Object.keys(interactable.getAvailableTextlines(get_context())).length;
            let actions_available = Object.keys(interactable.getAvailableActions(get_context())).length;

            return lines_available + actions_available > 0;
        }
    });

    if(interactables.length > 0) {
        location_choice_divs["interactables"] = create_location_choice_dropdown({name: "Interact with something", icon: "question_answer", class_name: "choice_dialogue"});

        location_choice_divs["interactables"].append(...create_location_choices({location: location, category: "interact"}));
    }
    

    ///////////////////////////
    //add buttons to start jobs

    const available_jobs = Object.values(location.activities).filter(activity => activities[activity.activity_name].type === "JOB" 
                                                                    && activities[activity.activity_name].canBeDisplayed(get_context())
                                                                    && activity.canBeDisplayed(get_context())
                                                                    && activities[activity.activity_name].base_skills_names.filter(skill => !skills[skill].isUnlocked()).length == 0);
    
    if(available_jobs.length > 0) {
        location_choice_divs["jobs"] = create_location_choice_dropdown({name: "Find work", icon: "work_outline", class_name: "choice_work"});

        location_choice_divs["jobs"].append(...create_location_choices({location: location, category: "work"}));
    }


    ///////////////////////////////
    //add buttons to start training

    const available_trainings = Object.values(location.activities).filter(activity => activities[activity.activity_name].type === "TRAINING" 
                                                                    && activities[activity.activity_name].canBeDisplayed(get_context())
                                                                    && activity.canBeDisplayed(get_context())
                                                                    && activities[activity.activity_name].base_skills_names.filter(skill => !skills[skill].isUnlocked()).length == 0);
    
    if(available_trainings.length > 0) {
        location_choice_divs["trainings"] = create_location_choice_dropdown({name: "Train", icon: "fitness_center", class_name: "choice_train"});

        location_choice_divs["trainings"].append(...create_location_choices({location: location, category: "train"}));
    }

    ////////////////////////////////
    //add buttons to start gathering

    if(global_flags.is_gathering_unlocked) {
        const available_gatherings = Object.values(location.activities).filter(activity => activities[activity.activity_name].type === "GATHERING" 
                                                                        && activities[activity.activity_name].canBeDisplayed(get_context())
                                                                        && activity.canBeDisplayed(get_context())
                                                                        && activities[activity.activity_name].base_skills_names.filter(skill => !skills[skill].isUnlocked()).length == 0);
        
        
        if(available_gatherings.length > 0) {
            location_choice_divs["gatherings"] = create_location_choice_dropdown({name: "Gather resources", icon: "search", class_name: "choice_gather"});
    
            location_choice_divs["gatherings"].append(...create_location_choices({location: location, category: "gather"}));
        }
        
    }

    const available_actions = Object.values(location.actions).filter(action => action.canBeDisplayed(get_context()));
    if(available_actions.length > 0) {
        location_choice_divs["actions"] = create_location_choice_dropdown({name: "Take an action", icon: "circle", class_name: "choice_action"});

        location_choice_divs["actions"].append(...create_location_choices({location: location, category: "action"}));
    }

    ////////////////////////////
    //add buttons for challenges

    const available_challenges = location.connected_locations.filter(loc => (loc.location.is_challenge && loc.location.canBeStarted(get_context())));
    if(available_challenges.length > 0) {
        location_choice_divs["challenges"] = create_location_choice_dropdown({name: "Take on a challenge", icon: "warning_amber", class_name: "choice_travel"});

        location_choice_divs["challenges"].append(...create_location_choices({location: location, category: "challenge"}));
    }


    // Native choices lead the action flow; fork panels appended later stay after them.
    Object.values(location_choice_divs).forEach(choice => choice.dataset.nativeChoice = "location");
    action_div.append(...Object.values(location_choice_divs));
}

function update_location_icon() {
    if(current_location.housing && current_location.housing.isUnlocked()) {
        set_HTML(location_icon_span, '<i class="material-icons location_bed_icon">bed</i>');
    } else if(favourite_locations[current_location.id]) {
        set_HTML(location_icon_span, '<i class="material-icons">star</i>');
    } else {
        set_HTML(location_icon_span, '<i class="material-icons">star_border</i>');
    }
}

const open_location_dropdowns = new Set(["Move somewhere else"]);
function create_location_choice_dropdown({name, icon, class_name}) {

    const elem = document.createElement("div");
    insert_HTML(elem, `<i class="material-icons">${icon}</i> ${name}`);
    elem.classList.add("location_choice_dropdown", class_name);
    // PX48, UR148: a choice menu keeps the open or shut state the player gave it across moves; travel starts open.
    // Keyed by its name: several menus share a class (Move, Fast travel and challenges are all choice_travel).
    elem.dataset.choiceKey = name;
    if(open_location_dropdowns.has(name)) elem.classList.add("location_choice_dropdown_expanded");
    if(LAYOUT_SPEC.placeList.hideActionGroups && ["Move somewhere else", "Talk to someone"].includes(name)) elem.classList.add("ui-mechanism-only"); // UIC127

    elem.addEventListener("click", (event)=>{
        let target = event.target;
        if(target.classList.contains("material-icons")) {
            target = target.parentNode;
        }

        if(target.classList.contains("location_choice_dropdown")) {
            target.classList.toggle("location_choice_dropdown_expanded");
            if(target.classList.contains("location_choice_dropdown_expanded")) open_location_dropdowns.add(name); else open_location_dropdowns.delete(name);

            //done after toggling class, so it will trigger if class was NOT present when clicked
            if(target.classList.contains("location_choice_dropdown_expanded")) {
                target.scrollIntoView({block: "end", inline: "nearest", behavior: "smooth"});
            }
        }
    });

    return elem;
}

/**
 * 
 * @param {*} location 
 * @param {*} category 
 * @return {Array} an array of html nodes presenting the available choices
 */
function create_location_choices({location, category, is_combat = false}) {
    let choice_list = [];

    if(category === "talk") {
        for(let i = 0; i < location.npcs.length; i++) { 
            const npc = NPCRegistry.get(location.npcs[i]);
            const dialogue = npc.getDialogueComponent();

            if(!npc.canBeDisplayed(get_context()) || !dialogue.canBeDisplayed(get_context())) {
                continue;
            }

            const lines_available = Object.values(dialogue.textlines).filter(textline => {
                return textline.canBeDisplayed(get_context());
            }).length;

            const actions_available = Object.values(dialogue.actions).filter(action => {
                return action.canBeDisplayed(get_context());
            }).length;
            
            if(!lines_available && !actions_available) {
                continue;
            }
            
            const dialogue_div = document.createElement("div");
            
            insert_HTML(dialogue_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + dialogue.getStartingText({is_mofu_mofu_enabled: global_flags.is_mofu_mofu_enabled}));
            dialogue_div.classList.add("start_dialogue", "location_choice");
            dialogue_div.setAttribute("onclick", "start_dialogue(event);");
            dialogue_div_to_talkable.set(dialogue_div, npc);
            choice_list.push(dialogue_div);
        }
    } else if (category === "trade") {
        for(let i = 0; i < location.npcs.length; i++) { 
            const npc = NPCRegistry.get(location.npcs[i]);
            if(!npc.tags.trader) {
                continue;
            }

            const trader = npc.getTraderComponent();
            
            if(!npc.canBeDisplayed(get_context()) || !trader.canBeDisplayed(get_context())) { //skip if trader is not available
                continue;
            }
            
            const trader_div = document.createElement("div");  

            insert_HTML(trader_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + trader.trade_text);
            trader_div.classList.add("start_trade", "location_choice");
            trader_div.setAttribute("data-trader", location.npcs[i]);
            trader_div.setAttribute("onclick", "startTrade(this.getAttribute('data-trader'));");
            choice_list.push(trader_div);
        }
    } else if (category === "interact") {
        for(let i = 0; i < location.interactables.length; i++) { 
            const interactable = interactableRegistry.get(location.interactables[i]);
            const dialogue = interactable.getDialogueComponent();

            if(!interactable.canBeDisplayed(get_context()) || !dialogue.canBeDisplayed(get_context())) {
                continue;
            }

            const lines_available = Object.values(dialogue.textlines).filter(textline => {
                return textline.canBeDisplayed(get_context());
            }).length;

            const actions_available = Object.values(dialogue.actions).filter(action => {
                return action.canBeDisplayed(get_context());
            }).length;
            
            if(!lines_available && !actions_available) {
                continue;
            }
            
            const dialogue_div = document.createElement("div");
            
            insert_HTML(dialogue_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + dialogue.getStartingText({is_mofu_mofu_enabled: global_flags.is_mofu_mofu_enabled}));
            dialogue_div.classList.add("start_dialogue", "location_choice");
            dialogue_div.setAttribute("onclick", "start_dialogue(event);");
            choice_list.push(dialogue_div);
            dialogue_div_to_talkable.set(dialogue_div, interactable);
        }
    } else if (category === "work") {
        Object.keys(location.activities).forEach(key => {
            if(!activities[location.activities[key].activity_name]?.isUnlocked() 
                || !location.activities[key]?.canBeDisplayed(get_context()) 
                || activities[location.activities[key].activity_name].type !== "JOB") 
            {
                return;
            }
            
            const activity_div = document.createElement("div");

            activity_div.classList.add("activity_div", "location_choice");
            activity_div.setAttribute("data-activity", key);
            

            if(can_work(location.activities[key])) {
                activity_div.classList.add("start_activity");
                activity_div.setAttribute("onclick", "start_activity(this.getAttribute('data-activity'));");
            } else {
                activity_div.classList.add("activity_unavailable");
            }

            const job_tooltip = document.createElement("div");
            let job_tooltip_content = "";
            job_tooltip.classList.add("job_tooltip");
            if(!location.activities[key].infinite){
                if(location.activities[key].availability_time) {
                    job_tooltip_content = `Available from ${location.activities[key].availability_time.start} to ${location.activities[key].availability_time.end} <br>`;
                }
                if(location.activities[key].availability_seasons) {
                    if(location.activities[key].availability_seasons.length === 3) {
                        const unavailable_seasons = seasons.filter(x => !location.activities[key].availability_seasons.includes(x));
                        job_tooltip_content += `Not available during ${unavailable_seasons.toString().replaceAll(",",", ")} <br>`;
                    } else {
                        job_tooltip_content += `Available during ${location.activities[key].availability_seasons.toString().replaceAll(",",", ")} <br>`;
                    }
                }
            }
            const job = location.activities[key];
            const {gathering_time_needed} = job.getActivityEfficiency();
            const patrol = location.id === 'Village' && key === 'patrolling' ? get_context().villagePatrol : null;
            const basePay = job.get_payment();
            const duration = format_working_time(gathering_time_needed);
            job_tooltip_content += patrol
                ? 'Leaving before the full round earns no pay.'
                : `Pays ${format_money(basePay)} per every ${duration} worked`;
            insert_HTML(job_tooltip, job_tooltip_content);
            activity_div.appendChild(job_tooltip);
    
            insert_HTML(activity_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + job.starting_text);
            if (patrol) activity_div.append(document.createTextNode(` · ${duration} · ${patrolPayText(basePay, patrol.nextBonus)}${patrol.pathBonus?` · ${patrol.pathBonus} extra from your path`:''}`));
            // Every job says how long a round is and what it pays before you start it.
            else activity_div.append(document.createTextNode(` · ${duration} · ${moneyText(basePay)}${learnedOut(job) ? ' · nothing left to learn here' : ''}`));
            if (patrol?.commitmentReason) {
                activity_div.setAttribute('aria-disabled','true');
                activity_div.append(document.createTextNode(` · ${patrol.commitmentReason}`));
            }
            choice_list.push(activity_div);
        });
    } else if (category === "train") {
        Object.keys(location.activities).forEach(key => {
            if(!activities[location.activities[key].activity_name]?.canBeDisplayed(get_context())
                || !location.activities[key]?.canBeDisplayed(get_context())
                || activities[location.activities[key].activity_name].type !== "TRAINING"
                || activities[location.activities[key].activity_name].base_skills_names.filter(skill => !skills[skill].isUnlocked()).length > 0) 
            {
                return;
            }

            const activity_div = document.createElement("div");

            activity_div.classList.add("activity_div", "start_activity", "location_choice");
            activity_div.setAttribute("data-activity", key);
            activity_div.setAttribute("onclick", "start_activity(this.getAttribute('data-activity'));");

            if(location.activities[key].availability_seasons) {
                const activity_tooltip = document.createElement("div");
                activity_tooltip.classList.add("job_tooltip");
                if(location.activities[key].availability_seasons.length === 3) {
                    const unavailable_seasons = seasons.filter(x => !location.activities[key].availability_seasons.includes(x));
                    insert_HTML(activity_tooltip, `Not available during ${unavailable_seasons.toString().replaceAll(",",", ")} <br>`);
                } else {
                    insert_HTML(activity_tooltip, `Available during ${location.activities[key].availability_seasons.toString().replaceAll(",",", ")} <br>`);
                }
                activity_div.appendChild(activity_tooltip);
            }

            insert_HTML(activity_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + location.activities[key].starting_text);
            choice_list.push(activity_div);
        });
    } else if (category === "gather") {
        Object.keys(location.activities).forEach(key => {
            if(!activities[location.activities[key].activity_name]?.canBeDisplayed(get_context())
                || !location.activities[key]?.canBeDisplayed(get_context())
                || activities[location.activities[key].activity_name].type !== "GATHERING"
                || activities[location.activities[key].activity_name].base_skills_names.filter(skill => !skills[skill].isUnlocked()).length > 0) 
            {
                return;
            }

            const activity_div = document.createElement("div");

            activity_div.classList.add("activity_div", "start_activity", "location_choice");
            activity_div.setAttribute("data-activity", key);
            

            if(can_work(location.activities[key])) {
                activity_div.classList.add("start_activity");
                activity_div.setAttribute("onclick", "start_activity(this.getAttribute('data-activity'));");
            } else {
                activity_div.classList.add("activity_unavailable");
            }

            activity_div.appendChild(create_gathering_tooltip(location.activities[key]));

            insert_HTML(activity_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + location.activities[key].starting_text); const gather_line = document.createElement("span"); gather_line.className = "gather_line"; gather_line.textContent = gatherLine(location.activities[key].getActivityEfficiency(), obscure_name); activity_div.appendChild(gather_line);
            choice_list.push(activity_div);
        });
    } else if (category === "travel") {
        if(!is_combat){
            for(let i = 0; i < location.connected_locations.length; i++) { 
                
                if(!location.connected_locations[i].location.canBeStarted(get_context())) { //skip if not unlocked or if finished
                    continue;
                }
                if(location.connected_locations[i].location.is_challenge) {
                    continue;
                    //challenges displayed separately
                }

                const action = document.createElement("div");
                let action_html_content = "";
                
                const travel_time = quoted_travel_time(action, travel_times[location.id][location.connected_locations[i].location.id]);

                if(location.connected_locations[i].location.tags.safe_zone) {// check again if connected location is normal or combat
                    action.classList.add("travel_normal");
                    if("custom_text" in location.connected_locations[i]) {
                        action_html_content = `<div class='location_choice_icon_box'><i class="material-icons location_choice_icon">check_box_outline_blank</i></div> ` + location.connected_locations[i].custom_text + " [" + travel_time + "]";
                    } else {
                        action_html_content = `<div class='location_choice_icon_box'><i class="material-icons location_choice_icon">check_box_outline_blank</i></div> ` + "Go to [" + location.connected_locations[i].location.name+"]"+" [" + travel_time + "]";
                    }
                } else {
                    action.classList.add("travel_combat");
                    if("custom_text" in location.connected_locations[i]) {
                        action_html_content = `<div class='location_choice_icon_box'><i class="material-icons">warning_amber</i></div> ` + location.connected_locations[i].custom_text + " [" + travel_time + "]";
                    } else {
                        action_html_content = `<div class='location_choice_icon_box'><i class="material-icons">warning_amber</i></div>  ` + "Enter the [" + location.connected_locations[i].location.name+"] [" + travel_time + "]";
                    }
                }

                insert_HTML(action, action_html_content);
            
                action.classList.add("action_travel", "location_choice");
                action.setAttribute("data-travel", location.connected_locations[i].location.id);
                action.setAttribute("onclick", "change_location({location_id: this.getAttribute('data-travel')});");
        
                choice_list.push(action);
            } 
        } else {
            const action = document.createElement("div");
            let action_html_content = "";
            action.classList.add("travel_normal", "action_travel", "location_choice");

            const travel_time = quoted_travel_time(action, travel_times[location.id][location.parent_location.id]);
            let travel_time_text = "";
            if(travel_time) {
                travel_time_text = " [" + travel_time + "]";
            }
            if(location.leave_text) {
                action_html_content = location.leave_text + travel_time_text;
            } else {
                action_html_content = "Go back to [" + location.parent_location.name + "]" + travel_time_text;
            }

            insert_HTML(action, action_html_content);
            action.setAttribute("data-travel", location.parent_location.id);
            action.setAttribute("onclick", "change_location({location_id:this.getAttribute('data-travel')});");

            choice_list.push(action);
        }

        if(last_location_with_bed && location.tags.combat_zone) {
            const last_bed = locations[last_location_with_bed];

            const action = document.createElement("div");
            let action_html_content = "";
            action.classList.add("action_travel", "travel_normal", "location_choice");

            const travel_time = quoted_travel_time(action, travel_times[location.id][last_bed.id]);
            
            if(!is_combat) {
                action_html_content += `<i class="material-icons location_choice_icon">check_box_outline_blank</i> `
            }
            if(travel_time) {
                action_html_content += `Quick return to [${last_bed.name}]` +" [" + travel_time + "]";
            } else {
                action_html_content += `Quick return to [${last_bed.name}]`;
            }

            insert_HTML(action, action_html_content);
            action.setAttribute("data-travel", last_bed.name);
            action.setAttribute("onclick", "change_location({location_id:this.getAttribute('data-travel')});");
    
            choice_list.push(action);
        }

        choice_list.sort((a,b) => b.classList.contains("travel_normal") - a.classList.contains("travel_normal"));
    } else if (category === "challenge") {
        const available_challenges = location.connected_locations.filter(loc => (loc.location.is_challenge && loc.location.canBeDisplayed(get_context())));
       
        for(let i = 0; i < available_challenges.length; i++) { 
            const action = document.createElement("div");
            let action_html_content = "";
            action.classList.add("travel_combat", "location_choice");
            if("custom_text" in available_challenges[i]) {
                action_html_content = `<i class="material-icons">warning_amber</i>  ` + available_challenges[i].custom_text;
            } else {
                action_html_content = `<i class="material-icons">warning_amber</i>  ` + "Enter the " + available_challenges[i].location.name;
            }
            
            insert_HTML(action, action_html_content);
            action.classList.add("action_travel");
            action.setAttribute("data-travel", available_challenges[i].location.id);
            action.setAttribute("onclick", "change_location({location_id:this.getAttribute('data-travel')});");
    
            choice_list.push(action);
        }
    } else if (category === "action") {
        Object.keys(location.actions).forEach(key => {
            if(!location.actions[key].canBeDisplayed(get_context())) {
                return;
            }

            const location_action_div = document.createElement("div");

            location_action_div.classList.add("location_action_div", "start_game_action", "location_choice");
            location_action_div.setAttribute("data-location_action", key);
            location_action_div.setAttribute("onclick", "start_game_action(this.getAttribute('data-location_action'));");

            location_action_div.appendChild(create_location_action_tooltip(location.actions[key]));
    
            // Kuroiteiken/yairp 4b3b2ae (MIT): the label agrees with unlock messages.
            insert_HTML(location_action_div, `<i class="material-icons location_choice_icon">check_box_outline_blank</i> ` + location.actions[key].action_name);
            choice_list.push(location_action_div);
        });
    } else if (category === "fast_travel") {
        choice_list = create_fast_travel_choices();
    }

    return choice_list;
}

function create_fast_travel_choices() {
    let choice_list = [];

    let available_fast_travel = 
    [
        ...Object.keys(favourite_locations).filter(key => (key !== current_location.id)),
        ...Object.keys(unlocked_beds).filter(key => (key !== current_location.id && locations[key].canBeStarted(get_context())))
    ];

    if(last_combat_location && !available_fast_travel.includes(last_combat_location)) {
        available_fast_travel.push(last_combat_location);
    }

    available_fast_travel = available_fast_travel.filter(id => locations[id]).sort((a,b) => { // a remembered place this copy lacks
        if(locations[a].housing?.isUnlocked() && !locations[b].housing?.isUnlocked()) {
            return -1;
        } else if(!locations[a].housing?.isUnlocked() && locations[b].housing?.isUnlocked()) {
            return 1;
        } else {
            if(locations[a].tags.safe_zone && !locations[b].tags.safe_zone) {
                return -1;
            } else if(!locations[a].tags.safe_zone && locations[b].tags.safe_zone) {
                return 1;
            } else {
                return 0;
            }
        }
    });

    for(let i = 0; i < available_fast_travel.length; i++) { 
        if(!locations[available_fast_travel[i]].canBeStarted(get_context())) { //skip if not unlocked or if finished
            continue;
        }
        if(available_fast_travel[i] === current_location.id) { //do not show current location as a valid destination
            continue;
        }

        const action = document.createElement("div");
        let action_html_content = "";
        const travel_time = quoted_travel_time(action, travel_times[current_location.id][available_fast_travel[i]]);

        if(locations[available_fast_travel[i]].tags.safe_zone) {
        
            action.classList.add("travel_normal");

            if(locations[available_fast_travel[i]].housing?.isUnlocked()) {
                action_html_content = `<i class="material-icons">bed</i> <span class="fast_travel_name">` + "Travel to [" + locations[available_fast_travel[i]].name+"] [" + travel_time + "]</span>";
            } else {
                action_html_content = `<i class="material-icons location_choice_icon">check_box_outline_blank</i> <span class="fast_travel_name">` + "Travel to [" + locations[available_fast_travel[i]].name+"] [" + travel_time + "]</span>";
            }
            
            action.classList.add("action_travel", "location_choice");
            action.setAttribute("data-travel", locations[available_fast_travel[i]].id);
            action.setAttribute("onclick", "change_location({location_id:this.getAttribute('data-travel'), event});");
        } else {            
            action.classList.add("travel_combat");
            
            action_html_content = `<i class="material-icons">warning_amber</i> <span class="fast_travel_name">Travel to [${locations[available_fast_travel[i]].name}] [${travel_time}] </span>`;
            
            action.classList.add("action_travel", "location_choice");
            action.setAttribute("data-travel", locations[available_fast_travel[i]].id);
            action.setAttribute("onclick", "change_location({location_id: this.getAttribute('data-travel'), event});");
        }

        insert_HTML(action, action_html_content);

        if(!locations[available_fast_travel[i]].housing?.isUnlocked() && locations[available_fast_travel[i]].id !== last_combat_location) {
            const removal_button = document.createElement("span");
            insert_HTML(removal_button, `<i class="material-icons fast_travel_removal_button">close</i>`);
            removal_button.setAttribute("onclick","remove_location_from_favourites({location_id:this.parentNode.getAttribute('data-travel')})");
            action.appendChild(removal_button);
        }

        choice_list.push(action);
    }
    const context = get_context(), hereId = current_location.id;
    const distances = travel_times[hereId] || {};
    const neighbors = id => (locations[id].parent_location ? [locations[id].parent_location] :
        (locations[id].connected_locations || []).map(route => route.location)).map(place => place.id);
    const known = id => !!locations[id]?.canBeStarted?.(context);
    if (Object.keys(distances).some(id => known(id) && !locations[id].mapPosition)) placeMapPositions(locations);
    const describe = id => ({
        position: locations[id].mapPosition,
        marks: locationMapMarks(locations[id], {
            activities, available: entry => entry.isUnlocked(),
            trader: id => {const npc = NPCRegistry.get(id); return npc.tags.trader && npc.canBeDisplayed(context);},
        }),
        danger: locationMapDanger(locations[id], enemy_templates, id => enemy_killcount[id] > 0),
    });
    const map = fastTravelMapBlock({hereId, distances, neighbors, describe, known,
        exits: neighbors(hereId).map(id => ({id, minutes: distances[id]})),
        label: id => locations[id]?.name ?? id, onGo: id => window.change_location({location_id:id})});
    if (map) {
        const routes = routeControls();
        if (routes) map.append(routes);
        choice_list.push(map);
    }
    return choice_list;
}

// AK17: travel rows show the quoted walk (what change_location charges), with its causes and arrival in the hover.
function quoted_travel_time(action, base_minutes) {
    const label = walkLabel(base_minutes, {now: current_game_time, format: walk_minutes});
    if(!label) return walk_minutes(base_minutes);
    action.title = label.title;
    return `<span data-walk-base="${base_minutes}">${label.text}</span>`;
}
const walk_minutes = minutes => format_time({time: {minutes}});

function remove_fast_travel_choice({location_id}) {
    if(!location_choice_divs["fast_travel"]) {
        return;
    }
    
    const element = location_choice_divs["fast_travel"].querySelector(`[data-travel="${location_id}"`);

    if(!element) {
        return;
    }

    if(location_id === last_combat_location || locations[location_id].housing?.isUnlocked()) {
        //remove only button
        element.getElementsByClassName("fast_travel_removal_button")[0].parentNode.remove();
    } else {
        //remove full element
        element.remove();
    }
}

let knownClearReader=location=>'Clears: ['+Math.floor(location.enemy_groups_killed/location.enemy_count)+']';
export function setKnownClearTextReader(reader){knownClearReader=reader;}
function update_displayed_combat_location(location) {

    document.documentElement.style.setProperty('--location_desc_tooltip_visibility', "visible");
    clear_action_div();
    clear_HTML_content(location_types_div);
    let action;

    update_location_icon(location);

    clear_count_div.style.display = "block";
    enemy_count_div.style.display = "block";
    combat_div.style.display = "block"; notePractice(location.name, ["Iron skin", "Evasion", "Fortitude"], {fight: true, get isConnected() {return current_location?.id === location.id;}}, learning_readers.now()); // PS168: a fight is a practice for the skills its gates decide

    if(!game_options.disable_combat_autoswitch) {
        combat_switch.click();
        combat_switch.classList.add("active_selection_button");
        inventory_switch.classList.remove("active_selection_button");
    } 
    combat_switch.style.pointerEvents = "auto";
    combat_switch.style.cursor = "pointer";
    combat_switch.style.color = "white";

    document.documentElement.style.setProperty('--actions_div_height', getComputedStyle(document.body).getPropertyValue('--actions_div_height_combat'));
    document.documentElement.style.setProperty('--actions_div_top', getComputedStyle(document.body).getPropertyValue('--actions_div_top_combat'));


    enemy_count_div.children[0].children[1].innerText = location.enemy_groups_killed % location.enemy_count + " of " + location.enemy_count + " cleared";
    clear_count_div.children[0].children[0].innerText = [knownClearReader(location), pressureText(location)].filter(Boolean).join(" ");

    action = create_location_choices({location: location, category: "travel", is_combat: true});
    action.forEach(choice => choice.dataset.nativeChoice = "combat");

    action_div.append(...action);

    location_name_span.innerText = current_location.name;
    if(current_location.types.length == 0) {
        document.documentElement.style.setProperty('--location_name_div_width', '390px');
    } else {
        document.documentElement.style.setProperty('--location_name_div_width', '250px');
    }

    location_tooltip.innerText = current_location.getDescription();
    location_tooltip.classList.add("location_tooltip");
    
    document.getElementById("location_description_div").innerText = current_location.getDescription();
    create_location_types_display(current_location);
}

function update_location_kill_count(location) {
    enemy_count_div.children[0].children[1].innerText = location.enemy_groups_killed % location.enemy_count + " of " + location.enemy_count + " cleared";
    clear_count_div.children[0].children[0].innerText = [knownClearReader(location), pressureText(location)].filter(Boolean).join(" ");
}

function create_location_types_display(current_location){
    for(let i = 0; i < current_location.types?.length; i++) {
        const type_div = document.createElement("div");

        insert_HTML(type_div, current_location.types[i].type + (current_location.types[i].stage>1?` ${"I".repeat(current_location.types[i].stage)}`:""));
        type_div.classList.add("location_type_div");

        const type_tooltip = document.createElement("div");
        let type_tooltip_html_content = translate(location_types[current_location.types[i].type].stages[current_location.types[i].stage].description);
        type_tooltip.classList.add("location_type_tooltip");

        const {type, stage} = current_location.types[i];
        const {effects} = location_types[type].stages[stage];
        if(Object.keys(effects || {}).some(feltInFights)) {
            type_tooltip_html_content += `<br>`;

            Object.keys(effects).filter(feltInFights).forEach(stat => {
                if(effects[stat].multiplier) {
                    const base = effects[stat].multiplier;
                    const actual = get_location_type_penalty(type, stage, stat, "multiplier");
                    type_tooltip_html_content += `<br>${stat_names[stat]} ×${Math.round(1000*actual)/1000}`;
                    if(base != actual) {
                        type_tooltip_html_content += ` [base: ×${effects[stat].multiplier}]`;
                    }
                }
                if(effects[stat].flat) {
                    const base = effects[stat].flat;
                    const actual = get_location_type_penalty(type, stage, stat, "flat");
                    type_tooltip_html_content += `<br>${stat_names[stat]}: ${Math.round(1000*actual)/1000}`;
                    if(base != actual) {
                        type_tooltip_html_content += ` [base: ${effects[stat].flat}]`;
                    }
                }
                
            });

        } //other effects to be done when/if they are added

        insert_HTML(type_tooltip, type_tooltip_html_content);
        type_div.appendChild(type_tooltip);
        location_types_div.appendChild(type_div);
    }
}

function update_displayed_location_types(current_location) {
    clear_HTML_content(location_types_div);
    create_location_types_display(current_location);
}

function open_crafting_window() {
    centerModes().open('crafting', () => window.closeCraftingWindow());
    if(!crafting_filter_bound) {
        document.getElementById("crafting_makeable_filter").addEventListener("change", apply_crafting_filter);
        crafting_filter_bound = true;
    }

    //only show available categories
    let first_available_category = null;

    const elements = document.getElementById('crafting_mainpage_buttons').children;
    for (let i = 0; i < elements.length; i++) {
        let is_available = accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked)[elements[i].dataset.crafting_category]

        const known = known_recipe_variants().some(v=>v.category===elements[i].dataset.crafting_category);
        elements[i].style.display = is_available || known ? "" : "none";
        elements[i].title = is_available ? 'Station available here' : global_flags.is_crafting_unlocked ? 'Known recipes; no station here' : craftingLockWords(false);

        if ((is_available || known) && !first_available_category) {
            first_available_category = elements[i];
        }
        if (!is_available && !known && selected_crafting_category == elements[i].dataset.crafting_category) {
            selected_crafting_category = null;
        }
    }

    if (!selected_crafting_category || !selected_crafting_subcategory) {
        if (!first_available_category) {
            throw new Error(`${current_location} has crafting enabled but no available crafting stations!`);
        }

        first_available_category.click();
    }
    open_on_something_to_make();

    update_displayed_crafting_recipes();
    // A replenished recipe can move back under Ready while the station is
    // closed. Bring its row into the list viewport without stealing focus.
    if(selected_crafting_subcategory==="items"){
        const page=crafting_pages[selected_crafting_category]?.items;
        page?.querySelector('.recipe_div[aria-selected="true"]')?.scrollIntoView?.({block:"nearest",inline:"nearest"});
    }
}

// The first thing Wend's lesson is for, until it is made; otherwise, on the first look of a sitting, whatever this life can
// make or nearly make. After that the page stays where the player left it.
function open_on_something_to_make() {
    const part = readPort('firstMake') || '';
    if(part ? part === opened_on : selected_item_recipe) return;
    opened_on = part;
    const tiers = accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked);
    const target = firstRecipe(part) || openingRecipe(Object.keys(recipes).filter(category => tiers[category] > 0).flatMap(category =>
        Object.entries(recipes[category].items || {}).map(([recipe_id, recipe]) => {
            const state = item_recipe_state(category, recipe);
            return {category, subcategory: 'items', recipe_id, state: recipeStateWord(state), known: state.requirements.every(r => r.known), chance: recipe.get_success_chance(tiers[category])};
        })));
    if(!target || !(tiers[target.category] > 0)) return;
    visit_recipe(target);
}

function close_crafting_window() {
    centerModes().close('crafting');
    // A job still running keeps its own view: drawing the place over it took its Stop button away while the work went on.
    if(!document.getElementById('action_end_div')) update_displayed_normal_location(current_location);
}

function create_crafting_station_tooltip(location_crafting) {
    const tooltip = document.createElement("div");
    let html_content = "";
    Object.keys(location_crafting.tiers).forEach(crafting_category => {
        html_content += capitalize_first_letter(translate("ui " + crafting_category)) + " " + translate("word tier") + ": " + location_crafting.tiers[crafting_category] +"<br>";
    });
    tooltip.classList.add("crafting_station_tooltip");
    insert_HTML(tooltip, html_content);
    return tooltip;
}

/**
 * switches between main pages of crafting menu (crafting, alchemy, cooking, etc)
 * @param {String} category 
 */
function switch_crafting_recipes_page(category) {
    selected_crafting_category = category;
    // Opened by a link or by Right now, no press lights the tab.
    for(const tab of document.getElementById('crafting_mainpage_buttons').children)
        tab.classList.toggle('active_selection_button', tab.dataset.crafting_category === category);

    //only show buttons for subcategories that exist
    const elements = document.getElementById('crafting_subpage_buttons').children;
    for (let i = 0; i < elements.length; i++) {
        elements[i].style.display = recipes[category][elements[i].dataset.crafting_subcategory] ? "" : "none";
    }
    // R12: a single subpage offers no choice; the workspace hides that row to give the recipe detail room.
    document.getElementById('crafting_subpage_buttons').dataset.choices = String([...elements].filter(e => e.style.display !== "none").length);

    elements[0].click();

    unexpand_displayed_recipes();
}

/**
 * switches between subpages of a crafting page (items-components-equipment)
 * @param {String} category 
 * @param {String} subcategory 
 */
function switch_crafting_recipes_subpage(subcategory) {
    selected_crafting_subcategory = subcategory;
    // Direct recipe links bypass the strip's click handler.
    for(const button of document.getElementById('crafting_subpage_buttons').children)
        button.classList.toggle('active_selection_button',button.dataset.crafting_subcategory===subcategory);

    const elements = document.querySelectorAll(`[data-crafting_category][data-crafting_subcategory]`);
    for (let i = 0; i < elements.length; i++) {
        if (elements[i].dataset.crafting_category == selected_crafting_category && elements[i].dataset.crafting_subcategory == selected_crafting_subcategory) {
            elements[i].style.display = "";
        }
        else {
            elements[i].style.display = "none";
        }
    }

    unexpand_displayed_recipes();
}

function unexpand_displayed_recipes() {
    const classes = ["selected_recipe", "selected_component_list", "selected_component_category"];
    for(let i = 0; i < classes.length; i++) {
        const elements = document.getElementsByClassName(classes[i]);
        for(let j = 0 ; j < elements.length; j++) {
            elements[j].classList.remove(classes[i]);
        }
    }
    apply_crafting_filter();
}

function apply_crafting_filter() {
    const filtered = document.getElementById("crafting_makeable_filter").checked;
    const empty = document.getElementById("crafting_filter_empty");
    if(!filtered && !crafting_filter_applied) {
        empty.hidden = true;
        refresh_crafting_detail();
        return;
    }
    const inventory = character.getItems();
    // Same station source as the window, the detail and the craft (was location tiers only).
    const tiers = accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked);
    let makeable_in_current_page = 0;
    for(const [category, pages] of Object.entries(crafting_pages)) {
        for(const [subcategory, page] of Object.entries(pages)) {
            // Only already-created, unlocked native recipe rows are considered.
            for(const row of page.querySelectorAll(".recipe_div[data-recipe_id]")) {
                const recipe = recipes[category][subcategory][row.dataset.recipe_id];
                const makeable = !filtered || (subcategory === "items"
                    ? item_recipe_state(category, recipe).available
                    : recipeMakeableNow({recipe,
                    stationTier: tiers[category], inventory, world:get_context().worldId,
                    itemTemplates: item_templates, isMaterialKnown: id => item_log.is_known(id),
                    canConsume: canConsumeNativeCraftingItem}));
                if(makeable && category === selected_crafting_category && subcategory === selected_crafting_subcategory) {
                    makeable_in_current_page++;
                }
                // Keep an open/focused recipe stable while its last material is consumed.
                // Items rows are never retained: Makeable now shows exactly the craftable rows.
                const retained = (subcategory !== "items" && (row.classList.contains("selected_recipe") || row.contains(document.activeElement))) || (item_recipe_return && is_selected_item_recipe(category,subcategory,row.dataset.recipe_id));
                const hidden = filtered && !makeable && !retained;
                if(row.hidden !== hidden) {
                    row.hidden = hidden;
                    row.style.display = hidden ? "none" : "";
                }
            }
        }
    }
    empty.hidden = !filtered || !selected_crafting_category || makeable_in_current_page > 0;
    crafting_filter_applied = filtered;
    refresh_crafting_detail();
}

// ---- Crafting screen detail (2026-10-13) ----
/** Why nothing can be made this moment though the recipes can be read: a job at the bench, or other work in hand; '' when free. */
const working_hold = () => !readPort('working') ? '' : `${readPort('doing') ? `Stop ${activityWords(readPort('doing'))}` : 'Finish what you are doing'} first.`;
const craft_hold = () => domainRegistry.project('making','occupation') || working_hold();
// Read during work, a recipe counts what you carry as it will count once your hands are free. Only the buttons wait.
const craft_spendable = key => readPort('working') ? craftingItemOnceFree(key) : canConsumeNativeCraftingItem(key);

// One status per items recipe drives the row, Makeable now, the detail and its Craft button.
function item_recipe_state(category, recipe) {
    const state = item_recipe_materials(category, recipe);
    return state.available && readPort('working') ? {...state, available: false, waiting: true, reasons: ['your hands are busy']} : state;
}
function item_recipe_materials(category, recipe) {
    return itemRecipeStatus({recipe,
        stationTier: accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked)[category], taught: global_flags.is_crafting_unlocked,
        findMaterial: find_recipe_material,
        isMaterialKnown: heard_of, isTypeKnown: type => material_type_known(type),
        canConsume: key => { try { return craft_spendable(key); } catch { return true; } }});
}

function is_selected_item_recipe(category, subcategory, recipe_id) {
    return !!selected_item_recipe && selected_item_recipe.category === category
        && selected_item_recipe.subcategory === subcategory && selected_item_recipe.recipe_id === recipe_id;
}

function item_recipe_key({category, subcategory, recipe_id}) {
    return `${category}/${subcategory}/${recipe_id}`;
}

function sync_item_recipe_tabstops(page) {
    const rows = [...page.querySelectorAll(".recipe_div[data-recipe_id]")];
    const current = rows.find(r => r.getAttribute("aria-selected") === "true" && !r.hidden) || rows.find(r => !r.hidden);
    for(const row of rows) row.tabIndex = row === current ? 0 : -1;
}

function select_item_recipe(selection) {
    selected_item_recipe = selection;
    item_recipe_return = null;
    refresh_crafting_detail();
}

// R12: follow a related recipe on the same station page, keeping one local way back.
function show_item_recipe_row(selection, scroll) {
    const page = crafting_pages[selection.category]?.[selection.subcategory];
    const row = page?.querySelector(`.recipe_div[data-recipe_id="${selection.recipe_id}"]`);
    if(scroll != null && page) page.scrollTop = scroll;
    else row?.scrollIntoView({block: "nearest"});
    row?.focus({preventScroll: true});
}

function known_recipe_variants() {
    return knownRecipeVariants(recipes, id => item_log.is_known(id), item_templates);
}
function capture_recipe_return(selection) {
    const page = crafting_pages[selection.category]?.[selection.subcategory];
    const row = page?.querySelector(`[data-recipe_id="${selection.recipe_id}"]`);
    return {selection: {...selection}, title: recipes[selection.category][selection.subcategory][selection.recipe_id].name,
        scroll: page?.scrollTop, outerScroll: document.getElementById('recipe_categories').scrollTop,
        filter: document.getElementById('crafting_makeable_filter').checked,
        components: [...(row?.querySelectorAll('.selected_component') || [])].map(n=>n.dataset.item_key), focusKey:document.activeElement?.closest?.('[data-item_key]')?.dataset.item_key, parent: item_recipe_return};
}
function visit_recipe(selection) {
    if(!known_recipe_variants().some(v=>v.category===selection.category && v.subcategory===selection.subcategory && v.recipe_id===selection.recipe_id && (!selection.material_id||v.material_id===selection.material_id))) return;
    switch_crafting_recipes_page(selection.category);
    switch_crafting_recipes_subpage(selection.subcategory);
    selected_item_recipe = selection;
    const row = crafting_pages[selection.category]?.[selection.subcategory]?.querySelector(`[data-recipe_id="${selection.recipe_id}"]`);
    if(selection.subcategory !== 'items') {
        row?.querySelector('.recipe_name')?.click();
        if(selection.material_id) [...(row?.querySelectorAll('.selectable_material')||[])].find(n=>selection.material_key ? n.dataset.item_key===selection.material_key : JSON.parse(n.dataset.item_key).id===selection.material_id)?.classList.add('selected_material');
    }
    selected_item_recipe = selection;
    if(row) {row.hidden=false;row.style.display='';row.classList.remove('recipe_hidden');}
    refresh_crafting_detail();show_item_recipe_row(selection);
}
function follow_related_item_recipe(target) {
    const selection = typeof target === 'string' ? {...selected_item_recipe, recipe_id:target} : target;
    const back = selected_item_recipe ? capture_recipe_return(selected_item_recipe) : null;
    item_recipe_return = back;
    visit_recipe(selection);
}
function return_from_related_item_recipe() {
    const back = item_recipe_return;
    if(!back) return;
    document.getElementById('crafting_makeable_filter').checked = back.filter;
    item_recipe_return = back.parent;
    visit_recipe(back.selection);
    if(back.components.length) update_displayed_component_choice({...back.selection,component_keys:Object.fromEntries(back.components.map(k=>[k,true]))});
    show_item_recipe_row(back.selection, back.scroll);
    document.getElementById('recipe_categories').scrollTop = back.outerScroll;
    if(back.focusKey){const row=crafting_pages[back.selection.category]?.[back.selection.subcategory]?.querySelector(`[data-item_key="${CSS.escape(back.focusKey)}"]`);(row?.querySelector('.recipe_comp_name') || row)?.focus({preventScroll:true});}
}
installKnownRecipeLinks(document, selection => {
    const inside=centerModes().mode==='crafting';
    open_crafting_window();
    if(inside)follow_related_item_recipe(selection);
    else {item_recipe_return=null;visit_recipe(selection);}
});

// Known effects of a usable result: the same item.effects/effect_templates data its Result details tooltip shows.
function item_recipe_result_effects(item) {
    if(item.item_type !== "USABLE" || !item.effects?.length) return [];
    return item.effects.map(({effect, duration}) => {
        const template = effect_templates[effect];
        if(!template) return null;
        return {name: template.name, duration: duration == null ? "until resolved" : format_time({time: {minutes: duration}}),
            kind: template.tags?.debuff ? "debuff" : template.tags?.buff ? "buff" : "condition", details_html: create_effect_tooltip({effect_name: effect, duration, add_bonus: true}).outerHTML};
    }).filter(Boolean);
}

// Other unlocked recipes on this station page sharing a known, named ingredient or using this result.
// Built only from rows the list already shows; unknown or "any type" materials never create links.
function item_recipe_related_uses(selection) {
    return relatedKnownRecipes(selection, known_recipe_variants(), item_templates).map(v=>({...v,outputMaterialType:item_templates[v.outputId]?.material_type??null,target:{category:v.category,subcategory:v.subcategory,recipe_id:v.recipe_id,material_id:v.material_id},
        available: recipeMakeableNow({recipe:recipes[v.category][v.subcategory][v.recipe_id],stationTier:accessoryCraftingTiers(current_location,undefined,global_flags.is_crafting_unlocked)[v.category],inventory:character.getItems(),world:get_context().worldId,itemTemplates:item_templates,isMaterialKnown:id=>item_log.is_known(id),canConsume:canConsumeNativeCraftingItem})}));
}

function handle_item_recipe_key(event, recipe_div, selection) {
    if(event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select_item_recipe(selection);
        return;
    }
    const moves = {ArrowDown: 1, ArrowUp: -1};
    if(!(event.key in moves) && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const rows = [...recipe_div.parentNode.querySelectorAll(".recipe_div[data-recipe_id]")].filter(r => !r.hidden && r.offsetParent);
    const index = rows.indexOf(recipe_div);
    const next = event.key === "Home" ? rows[0] : event.key === "End" ? rows.at(-1) : rows[index + moves[event.key]];
    if(!next) return;
    select_item_recipe({category: selection.category, subcategory: selection.subcategory, recipe_id: next.dataset.recipe_id});
    next.focus();
    next.scrollIntoView({block: "nearest"});
}

function material_type_known(material_type) {
    return material_type === "fuel" || Object.values(item_templates).some(t => t.material_type === material_type && item_log.is_known(t.id));
}

// PS100: the bestiary lists both direct drops and parts now obtained by
// processing. Only point at a species and a material this life has met.
function knownInputSources(material) {
    const ids=material.material_type
        ? Object.keys(item_log.items).filter(id=>item_templates[id]?.material_type===material.material_type)
        : [material.material_id];
    const from=new Set(),harvests=[];
    for(const id of ids){
        const sources=knownBestiarySources(id,{knownItems:item_log.items,kills:enemy_killcount,enemies:enemy_templates});
        const species=[];
        for(const name of sources){
            if(replacedHarvestDrop(name,id))species.push(name);
            else from.add(name);
        }
        // The rats Hesk told them about count too, by the same rule as the place list. Without it a life that skinned
        // the count's rats at the well was told no source was met, with the field named beside it.
        if(item_log.items[id]?.number>0)for(const {name,place} of toldFoes(Object.values(locations)))
            if(replacedHarvestDrop(name,id))species.push(`${name} (${place})`);
        if(species.length){
            const part=Object.keys(HARVEST_PARTS).find(p=>HARVEST_PARTS[p].id===id);
            harvests.push({name:displayItemName(item_templates[id]),species:species.slice(0,4),
                count:harvestPartCount(part,character.getTotalSkillLevel('Butchering'))});
        }
    }
    return {from:[...from].slice(0,4),harvests};
}

// The level cap applies before the quarter award for a failed attempt.
// Quote the next attempt only. A batch can cross a level and change the award.
function itemPractice(skill,selection,canFail) {
    const success=nativeCraftXP(skill,selection);
    if(!success)return 'None at present';
    return canFail ? `+${success} if made · +${nativeCraftXP(skill,selection,0.25)} on miss` : `+${success}`;
}

function build_item_recipe_model(selection) {
    const {category, subcategory, recipe_id} = selection;
    const recipe = recipes[category][subcategory][recipe_id];
    const state = item_recipe_state(category, recipe);
    const station_tier = accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked)[category] || 0;
    const {result_id, count} = recipe.getResult();
    const requirements = state.requirements.map(req => {
        const m = req.material;
        // Unknown ingredients stay unnamed: no item name and no material type (CP2).
        const unknown = m.material_type ? !material_type_known(m.material_type) : !req.known;
        const label = unknown ? UNKNOWN_MATERIAL_LABEL : m.material_type ? `Any ${m.material_type}` : displayItemName(item_templates[m.material_id]);
        const pen=!unknown && req.missing && m.material_id==='Wool' && domainRegistry.project('meadow_pen','weaving');
        const source=pen?.collected ? {name:'Meadow pen',location:pen.location,available:pen.available} : null;
        // Availability is the native material-stop group. Only the selected
        // recipe needs the whole-pack count and its public name.
        const all=unknown?null:find_recipe_material({material:m,ignore_stop:true});
        const first=all?.items[0]?.item;
        const common=first&&m.material_type&&all.items.every(row=>row.item.id===first.id)&&item_log.is_known(first.id)
            ? displayItemName(item_templates[first.id]) : null;
        return {source,label: req.heat ? `${label} (${req.heat.note})` : label, heat_reason: req.heat?.ok === false ? req.heat.reason : "",
            have:req.have,owned:all?.count??req.owned,usable:req.usable,blocked:req.blocked,stockKnown:req.stockKnown,
            stock:all?.count,common,variants:unknown ? [] : req.items.map(({item,count})=>({
            name:displayItemName(item), quality:item.quality, count, batch:item.materialLineage?.history.at(-1)?.at,
        })), need:req.need, missing:req.missing, unknown, held_back:req.held_back,
            inspect:!unknown && m.material_id ? {id:m.material_id,name:label} : null, makesType:m.material_type ?? null,
            ...(!unknown && req.missing ? knownInputSources(m) : {})};
    });
    const station_name = document.querySelector(`.crafting_mainpage_button[data-crafting_category="${category}"]`)?.textContent.trim() || category;
    const chanceRate = nativeWorkLedgerChance(recipe.get_success_chance(station_tier || 1), category, subcategory);
    const chance = Math.round(100*chanceRate);
    const skill = skills[recipe.recipe_skill];
    const practice = itemPractice(skill,selection,chanceRate<1);
    const xp = practice+(recipe.recipe_level[1]<skill.getCurrentLvl() ? '. You are past what this recipe teaches.' : '');
    const known_ids = state.requirements.filter(req => req.material.material_id && !req.material.material_type && req.known).map(req => req.material.material_id);
    const intent=craftBatchGoal.read();
    const goal=intent?.key===item_recipe_key(selection)?intent:null;
    let blocked_reason = "";
    if(!state.available) {
        const missing = requirements.filter(r => r.missing);
        if(!global_flags.is_crafting_unlocked) blocked_reason = craftingLockWords(false);
        else if(!(station_tier > 0)) blocked_reason = `Can't craft here: no ${station_name.toLowerCase()} station.`;
        else if(requirements.some(r => r.heat_reason)) blocked_reason = `Can't craft yet: ${requirements.find(r => r.heat_reason).heat_reason}`;
        else if(goal && goal.attempted<goal.target && missing.length===1 && missing[0].makesType && !missing[0].unknown)
            blocked_reason = `${missing[0].label} · missing ${missing[0].need - missing[0].have}`;
        else if(missing.length) blocked_reason = `Can't craft yet: missing ${missing.map(r => `${r.need - r.have} ${r.label}`).join(", ")}.`;
        else if(state.waiting) blocked_reason = `${working_hold()} You can craft once your hands are free.`;
        else if(requirements.some(r => r.held_back)) blocked_reason = "Can't craft now: a material is reserved, or you are busy elsewhere.";
        else blocked_reason = "Can't craft this right now.";
    }
    const last = crafting_receipt?.key === item_recipe_key(selection) ? crafting_receipt : null;
    const receipt = last?.text || "";
    const cue = last ? craftCue(last.skill_id, last.skill_level, last)
        : craftCue(recipe.recipe_skill, skill.getCurrentLvl(), {count});
    const back = item_recipe_return && item_recipe_key(item_recipe_return.selection) !== item_recipe_key(selection) ? item_recipe_return.title : "";
    return {title: recipe.name, description: nativeItemView(item_templates[result_id]).description, requirements, attempts: state.amount,
        delivery: result_id===FARM_ORDER.item ? current_farm_order() : null,
        effects: item_recipe_result_effects(item_templates[result_id]),
        related: item_recipe_related_uses(selection, known_ids, result_id), back,
        output: {name: displayItemName(item_templates[result_id]), count, scaled: !!recipe.scale_results && count > 1, owned: Object.values(character.getItems() || {}).reduce((n, e) => n + (e?.item?.id === result_id ? e.count : 0), 0)},
        chance, chance_parts: craftChanceParts({floor: recipe.success_chance[0], ceiling: recipe.success_chance[1], range: recipe.recipe_level, level: character.getTotalSkillLevel(recipe.recipe_skill), tier: station_tier || 1, skill: nativeSkillDiscovery(skill, character) ? skill.getName() : '', total: chance}), time: "Instant", when: "instant", spendsOnFailure: true, station: station_tier > 0 ? `${station_name}, tier ${station_tier}` : `${station_name}: not available here`,
        practice, xp, policy: materialPolicyText(game_options.stop_crafting_on_material_change), available: state.available, blocked_reason,
        receipt,spentLots:last?.spentLots,made:last?.made,cue,goal:craft_hold() ? null : goal,keep:readPort('homeNeeds'),
        result_details: create_item_tooltip_content({item: item_templates[result_id], options: {skip_quality: true, anchor_tooltip: true}})};
}

// UIC275: Ready now reads recipe readiness from the status the rows paint, so a fresh Village lists it before Crafting opens.
setCraftingReader(craftingReadyReader({recipes: () => recipes, unlocked: () => global_flags.is_crafting_unlocked, status: item_recipe_state, open: selection => { window.openCraftingWindow?.(); select_item_recipe(selection); requestAnimationFrame(() => show_item_recipe_row(selection)); }}));
// R14: one observer-safe row summary from the same native status as the detail/guard.
function update_item_recipe_row_status(row, category, recipe) {
    const state = item_recipe_state(category, recipe);
    row.classList.toggle("recipe_unavailable", !state.available);
    let summary = row.querySelector(".recipe_readiness");
    if(!summary) {
        summary = document.createElement("span");
        summary.className = "recipe_readiness";
        row.append(summary);
    }
    const {short, explanation} = recipeRowSummary(state);
    if(summary.textContent!==short)summary.textContent=short;
    if(summary.title!==explanation)summary.title=explanation;
    const ready=String(state.available),word=recipeStateWord(state);
    if(summary.dataset.ready!==ready)summary.dataset.ready=ready;
    if(row.dataset.craftState!==word)row.dataset.craftState=word;
    if(!summary.hasAttribute("aria-hidden"))summary.setAttribute("aria-hidden", "true");
    const count = recipe.getResult().count;
    const label=`${recipe.name}${count > 1 ? `; output ×${count}` : ""}; ${explanation}`;
    if(row.getAttribute("aria-label")!==label)row.setAttribute("aria-label",label);
    paintRecipeTabCounts(document);
}

function sync_create_button(create) {
    const why=craft_hold();let line=create.nextElementSibling?.matches('.craft_hold')?create.nextElementSibling:null;
    for(const part of [create,...create.querySelectorAll('.craft_ammount_button')])if((part.getAttribute('aria-disabled')==='true')!==!!why){if(why)part.setAttribute('aria-disabled','true');else part.removeAttribute('aria-disabled');}
    if(why&&!line){line=document.createElement('p');line.className='craft_hold ui-action-reason';create.after(line);}
    if(line&&!why)line.remove();else if(line&&line.textContent!==why)line.textContent=why;
}

let shown_craft_hold='';
function refresh_crafting_detail() {
    // Work that starts or ends under an open recipe turns its buttons off or on again.
    const hold=craft_hold();
    if(hold!==shown_craft_hold){
        shown_craft_hold=hold;
        const selection=selected_item_recipe;
        if(selection?.material_id&&crafting_pages[selection.category]?.[selection.subcategory]?.querySelector(`[data-recipe_id="${CSS.escape(selection.recipe_id)}"] .selectable_material`))update_displayed_material_choice({...selection,refreshing:true});
    }
    const root = document.getElementById("crafting_detail");
    const win = document.getElementById("crafting_window");
    if(!root || !win) return;
    const items_page = selected_crafting_subcategory === "items";
    const view=items_page?"items":"other";
    if(win.dataset.craftView!==view)win.dataset.craftView=view;
    if(root.hidden)root.hidden=false;
    if(!items_page) {
        item_detail_signature=null;
        const selection = selected_item_recipe?.category === selected_crafting_category && selected_item_recipe?.subcategory === selected_crafting_subcategory ? selected_item_recipe : null;
        const page = crafting_pages[selected_crafting_category]?.[selected_crafting_subcategory];
        // Create waits for free hands like every other craft button, and says so where it is pressed.
        for(const create of page?.querySelectorAll('.recipe_creation_button')||[]) sync_create_button(create);
        const products=selection?.products?.filter(p=>character.getItems()[p.key]?.count>0);
        renderCraftingSelection(root, {selection, products, title: selection && recipes[selection.category]?.[selection.subcategory]?.[selection.recipe_id]?.name, row: selection && page?.querySelector(`[data-recipe_id="${CSS.escape(selection.recipe_id)}"]`)});
        if(selection && page) renderRecipeConnections(page, {selection, links:item_recipe_related_uses(selection), back:item_recipe_return?.title,
            follow:follow_related_item_recipe,goBack:return_from_related_item_recipe,policy:selection.material_id?'':'Select a material or part to inspect. Craft buttons commit; quality ranges describe possible outcomes.'});
        return;
    }
    const page = crafting_pages[selected_crafting_category]?.items;
    if(page) {
        let selectedRow=null;
        for(const row of page.querySelectorAll(".recipe_div[data-recipe_id]")) {
            const recipe = recipes[selected_crafting_category].items[row.dataset.recipe_id];
            update_item_recipe_row_status(row, selected_crafting_category, recipe);
            const selected=is_selected_item_recipe(selected_crafting_category, "items", row.dataset.recipe_id);
            if(selected)selectedRow=row;
            if(row.getAttribute("aria-selected")!==String(selected))row.setAttribute("aria-selected",String(selected));
        }
        // Travel hides the whole station, even as new stock reorders its rows.
        // Only the row's own filter or a missing selection calls for a fallback.
        const first=groupRecipeRows(page);
        if(first && (!selectedRow||selectedRow.hidden||selectedRow.style.display==='none')){
            selectedRow?.setAttribute("aria-selected","false");
            selected_item_recipe={category:selected_crafting_category,subcategory:"items",recipe_id:first.dataset.recipe_id};
            first.setAttribute("aria-selected","true");
            first.removeAttribute("data-craft-folded");
        }
        sync_item_recipe_tabstops(page);
    }
    const visible = selected_item_recipe && selected_item_recipe.category === selected_crafting_category
        && selected_item_recipe.subcategory === "items" && page?.querySelector(`[data-recipe_id="${selected_item_recipe.recipe_id}"]`);
    // A clock tick can republish an unchanged inventory. Keep the actual
    // focused button, preview and open lot list until the quote changes.
    // The handlers below read the current selection and recheck before paying.
    const model=visible?build_item_recipe_model(selected_item_recipe):null;
    if(model&&!model.singleAttempt){model.minutes=craftMinutes(selected_item_recipe);if(model.minutes){model.when=formatDuration(model.minutes);model.time=`${model.when} (about ${realTime(model.minutes)} real)`;}
        const making=domainRegistry.project('making','occupation');if(making&&model.available){model.available=false;model.blocked_reason=making;}}
    const signature=JSON.stringify([visible?item_recipe_key(selected_item_recipe):null,model]);
    if(root.firstElementChild && item_detail_signature===signature)return;
    renderCraftingDetail(root, model, {
        onCommit: amount => commit_selected_item_recipe(amount),
        onContinue:()=>commit_selected_item_recipe(null),
        onCancelGoal:()=>{craftBatchGoal.clear();refresh_crafting_detail();},
        onBlocked: focusFirstBlocker,
        onSource:()=>{
            if(!domainRegistry.project('meadow_pen','weaving')?.available)return;
            // Return out of Crafting first so another round of gathering
            // and weaving does not add another copy of Projects to Back.
            if(centerModes().mode==='crafting')centerModes().back();
            domainRegistry.command('meadow_pen','visit')?.();
        },
        onRelated: recipe_id => follow_related_item_recipe(recipe_id),
        onBack: () => return_from_related_item_recipe(),
    });
    item_detail_signature=signature;
}

// Crafts the selected recipe through the existing native path, then reports measured changes.
function commit_selected_item_recipe(amount) {
    const selection = selected_item_recipe;
    if(!selection) return;
    const {category, subcategory, recipe_id} = selection;
    const recipe = recipes[category][subcategory][recipe_id];
    const row = crafting_pages[category][subcategory].querySelector(`[data-recipe_id="${recipe_id}"]`);
    if(!row || !item_recipe_state(category, recipe).available) { focusFirstBlocker(document.getElementById("crafting_detail")); return; }
    const goalKey=item_recipe_key(selection), oldGoal=craftBatchGoal.read();
    if(amount==null && (!oldGoal||oldGoal.key!==goalKey||oldGoal.attempted>=oldGoal.target))return;
    if(amount!=null)craftBatchGoal.start(goalKey,Number.isFinite(amount)?amount:item_recipe_state(category,recipe).amount);
    const goal=craftBatchGoal.read();amount=goal.target-goal.attempted;
    const list = row.parentNode, scroll = list.scrollTop;
    const bounds=list.getBoundingClientRect?.(), place=row.getBoundingClientRect?.();
    const inView=bounds && place && place.top>=bounds.top-1 && place.bottom<=bounds.bottom+1;
    // Work that takes time has made nothing yet: each piece is measured when it is finished.
    const measure=measure_item_craft(selection);
    if(window.useRecipe(row.querySelector(".recipe_item_name"), amount)?.started) crafting_receipt = null;
    else measure();
    refresh_crafting_detail();
    list.scrollTop = scroll;
    if(inView)row.scrollIntoView?.({block:"nearest",inline:"nearest"});
}

/** Note the stock before a craft. Calling what this returns afterwards counts the goal and writes the result line. */
function measure_item_craft(selection) {
    const recipe = recipes[selection.category][selection.subcategory][selection.recipe_id], goalKey=item_recipe_key(selection);
    const result_id=recipe.getResult().result_id;
    const result_key = item_templates[result_id].getInventoryKey();
    const resultCount=()=>GRADED_IDS.includes(result_id)?Object.values(character.getItems()).filter(row=>row.item.id===result_id).reduce((n,row)=>n+row.count,0):(character.getItems()[result_key]?.count||0);
    const inputs = {};
    for(const material of recipe.materials) {
        for(const entry of find_recipe_material({material, ignore_stop: true}).items) {
            inputs[entry.item.getInventoryKey()] = {id:entry.item.id, name: displayItemName(entry.item), batch: entry.item.materialLineage?.history.at(-1)?.at, before: entry.count};
        }
    }
    const skill = skills[recipe.recipe_skill];
    const skill_level = skill.getCurrentLvl(); // Capture before craft XP can level the skill.
    const made_before = resultCount(), xp_before = skill.getTotalXP();
    const attempts_before = readPort('gameStats')?.total_crafting_attempts, successes_before = readPort('gameStats')?.total_crafting_successes;
    return () => {
    const items = character.getItems();
    const used = Object.entries(inputs).map(([key, v]) => ({id:v.id, name: v.name, batch: v.batch, count: v.before - (items[key]?.count || 0)})).filter(u => u.count > 0);
    const made = resultCount() - made_before;
    const attempted = readPort('gameStats')?.total_crafting_attempts - attempts_before, successful = readPort('gameStats')?.total_crafting_successes - successes_before;
    if(craftBatchGoal.read()?.key===goalKey)craftBatchGoal.settle(goalKey,{attempted,successful,made});
    const xp=skill.getTotalXP()-xp_before, new_level=skill.getCurrentLvl()>skill_level?skill.getCurrentLvl():0;
    crafting_receipt = {key: item_recipe_key(selection), skill_id: recipe.recipe_skill, skill_level, made,
        spentLots:used.length>3?{used,xp,new_level,attempted,successful}:null, text: craftReceiptText({
        skill_id: recipe.recipe_skill, skill_level, made, result_name: displayItemName(item_templates[recipe.getResult().result_id]),
        used, xp, new_level, attempted, successful})};
    };
}
/** One piece of a timed job: make it, then show its result line like any other craft. */
export function finish_timed_craft(selection, make) {
    if(selection.subcategory !== "items") return make();
    const measure = measure_item_craft(selection);
    make(); measure(); refresh_crafting_detail();
}

function get_recipe_page(category, subcategory) {
    if (!crafting_pages[category]) {
        crafting_pages[category] = {};
    }
    if (!crafting_pages[category][subcategory]) {
        crafting_pages[category][subcategory] = document.querySelector(`[data-crafting_category="${category}"][data-crafting_subcategory="${subcategory}"]`);
    }
    if (!crafting_pages[category][subcategory]) {
        let new_category = document.createElement('div');
        new_category.classList.add("crafting_category");
        new_category.classList.add("crafting_recipe_list");
        new_category.dataset.crafting_category = category;
        new_category.dataset.crafting_subcategory = subcategory;


        crafting_pages[category][subcategory] = document.getElementById("recipe_categories").appendChild(new_category);
    }

    return crafting_pages[category][subcategory];
}

function create_displayed_crafting_recipes() {
    Object.keys(recipes).forEach(recipe_category => {
        Object.keys(recipes[recipe_category]).forEach(recipe_subcategory => {
            if(recipe_subcategory === "items") {
                clear_HTML_content(get_recipe_page(recipe_category, recipe_subcategory));
            }
            Object.keys(recipes[recipe_category][recipe_subcategory]).forEach(recipe => {
                add_crafting_recipe_to_display({category: recipe_category, subcategory: recipe_subcategory, recipe_id: recipe});
            });
        });
    });

    update_item_recipe_visibility();
}

function add_crafting_recipe_to_display({ category, subcategory, recipe_id }) {
    if (!recipes[category] || !recipes[category][subcategory] || !recipes[category][subcategory][recipe_id]) {
        throw new Error(`No such recipe as "${subcategory}/${subcategory}/${recipe_id}"`);
    }

    const recipe = recipes[category][subcategory][recipe_id];
    if(!recipe.canBeDisplayed(get_context())) {
        return;
    }
    const recipe_div = document.createElement("div");

    const recipe_name_span = document.createElement("span");
    recipe_name_span.innerText = recipe.name;

    recipe_div.append(recipe_name_span);
    recipe_div.tabIndex=-1;
    if(subcategory!=='items'){recipe_name_span.tabIndex=0;recipe_name_span.setAttribute('role','button');recipe_name_span.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();recipe_name_span.click();}});}
    recipe_div.classList.add("recipe_div");
    recipe_div.dataset.recipe_id = recipe_id;

    if(subcategory === "items") {
        recipe_name_span.classList.add("recipe_item_name");
        const result_count = recipe.getResult().count;
        // The name span holds only the recipe name; the result count sits beside it.
        if(result_count > 1) {
            const count_span = document.createElement("span");
            count_span.classList.add("recipe_item_count");
            count_span.innerText = ` ×${result_count}`;
            recipe_name_span.after(count_span);
        }
        update_item_recipe_row_status(recipe_div, category, recipe);

        // Crafting screen: a click or Enter selects; crafting happens only from the detail's Craft button.
        recipe_div.setAttribute("role", "option");
        recipe_div.tabIndex = -1;
        recipe_div.setAttribute("aria-selected", String(is_selected_item_recipe(category, subcategory, recipe_id)));
        recipe_div.addEventListener("click", ()=>select_item_recipe({category, subcategory, recipe_id}));
        recipe_div.addEventListener("keydown", (event)=>handle_item_recipe_key(event, recipe_div, {category, subcategory, recipe_id}));
        // No hover tooltip: the detail region replaces it and never names unknown ingredients.
    } else if(subcategory === "components") {
        recipe_name_span.classList.add("recipe_name");
        set_HTML(recipe_div.children[0], '<i class="material-icons icon crafting_dropdown_icon"> keyboard_double_arrow_down </i>' + recipe_div.children[0].innerText);
        const material_selection = document.createElement("div");
        material_selection.classList.add("folded_material_list");
        recipe_div.addEventListener("click", (event)=>{
            if(event.target.classList.contains("recipe_name") || event.target.classList.contains("crafting_dropdown_icon")) {
                selected_item_recipe = {category, subcategory, recipe_id};
                window.updateDisplayedMaterialChoice({category, subcategory, recipe_id});
                refresh_crafting_detail();
                toggle_exclusive_class({element: recipe_div, class_name: "selected_recipe"});
            } 
        });

        recipe_div.append(material_selection);
    } else if(recipe.recipe_type === "component" || recipe.recipe_type === "componentless") {
        //component but from other category, which generally means clothing, or componentless, which currently means only capes
        
        recipe_name_span.classList.add("recipe_name");
        
        if(recipe.item_type === "Armor") {
            recipe_div.classList.add("clothing_recipe");
        }

        set_HTML(recipe_div.children[0], '<i class="material-icons icon crafting_dropdown_icon"> keyboard_double_arrow_down </i>' + recipe_div.children[0].innerText);
        const material_selection = document.createElement("div");
        material_selection.classList.add("folded_material_list");
        recipe_div.addEventListener("click", (event)=>{
            if(event.target.classList.contains("recipe_name") || event.target.classList.contains("crafting_dropdown_icon")) {

                remove_class_from_all("selected_component_list");
                remove_class_from_all("selected_component_category");
                
                selected_item_recipe = {category, subcategory, recipe_id};
                window.updateDisplayedMaterialChoice({category, subcategory, recipe_id});
                refresh_crafting_detail();
                toggle_exclusive_class({element: recipe_div, class_name: "selected_recipe"});
            } 
        });

        recipe_div.append(material_selection);
    } else if(subcategory === "equipment") {
        if(recipe.item_type === "Armor") {
            recipe_div.classList.add("armor_recipe");
        } else if(recipe.item_type === "Weapon") {
            recipe_div.classList.add("weapon_recipe");
        } else if(recipe.item_type === "Shield") {
            recipe_div.classList.add("shield_recipe");
        } else {
            console.warn(`Recipe "${category}" -> "${subcategory}" -> "${recipe_id}" has wrong type of resulting item ("${recipe.item_type}")`)
        }

        recipe_name_span.classList.add("recipe_name");
        
        set_HTML(recipe_div.children[0], '<i class="material-icons icon crafting_dropdown_icon"> keyboard_double_arrow_down </i>' +  recipe_div.children[0].innerText);

        const component_selections = document.createElement("div");

        for (var i = 0; i < recipe.components.length; i++) {
            const component_selection = document.createElement("div");

            set_HTML(component_selection, `<span class="crafting_selection"><i class="material-icons icon subcrafting_dropdown_icon"> keyboard_double_arrow_down </i>Select a [${recipe.components[i]}]</span>`);
        
            const component_list = document.createElement("div");
            component_selection.appendChild(component_list);

            component_selections.append(component_selection);
        }

        recipe_div.addEventListener("click", (event)=>{
            if(event.target.classList.contains("recipe_name") || event.target.classList.contains("crafting_dropdown_icon")) {

                remove_class_from_all("selected_component_list");
                remove_class_from_all("selected_component_category");

                toggle_exclusive_class({element: recipe_div, class_name: "selected_recipe"});

                selected_item_recipe = {category, subcategory, recipe_id};
                window.updateDisplayedComponentChoice({category, subcategory, recipe_id});
                refresh_crafting_detail();

                update_recipe_tooltip({category, subcategory, recipe_id, components: []});
            }
        });

        const accept_recipe_button = document.createElement("div");
        insert_HTML(accept_recipe_button, `<span class='recipe_creation_span'>Create · ${formatDuration(craftMinutes({category, subcategory}))} each</span>`);

        accept_recipe_button.classList.add("recipe_creation_button");
        accept_recipe_button.append(create_craft_amount_buttons());

        bindSubjectGesture(accept_recipe_button, ()=>JSON.stringify([...recipe_div.querySelectorAll('.selected_component')].map(n=>n.dataset.item_key)), (event)=>{
            if(craft_hold()) return;
            if(event.target.classList.contains("recipe_creation_button")) {
                window.useRecipe(event.target);
            } else if(!event.target.classList.contains("craft_ammount_button")) {
                window.useRecipe(event.target.parentNode);
            } else {
                window.useRecipe(event.target.parentNode.parentNode, Number(event.target.dataset.craft_ammount));
            }
        });

        recipe_div.append(component_selections);
        recipe_div.append(accept_recipe_button);
        accept_recipe_button.append(create_recipe_tooltip({category, subcategory, recipe_id, components: []}));
    } else {
        throw new Error(`No such crafting subcategory as "${subcategory}"`);
    }

    const page = get_recipe_page(category, subcategory);
    if(subcategory === "items") {
        page.setAttribute("role", "listbox");
        page.setAttribute("aria-label", "Recipes");
    }
    page.appendChild(recipe_div);
    if(subcategory === "items") sync_item_recipe_tabstops(page);
}

function create_craft_amount_buttons() {
    const craft_amount_buttons = document.createElement("div");
    craft_amount_buttons.classList.add("craft_ammount_buttons");
        
    const button_5 = document.createElement("div");
    button_5.innerText = "5";
    button_5.dataset.craft_ammount = 5;
    button_5.classList.add("craft_ammount_button");
    craft_amount_buttons.append(button_5);

    const button_10 = document.createElement("div");
    button_10.innerText = "10";
    button_10.dataset.craft_ammount = 10;
    button_10.classList.add("craft_ammount_button");
    craft_amount_buttons.append(button_10);

    const button_all = document.createElement("div");
    button_all.innerText = "all";
    button_all.dataset.craft_ammount = Infinity;
    button_all.classList.add("craft_ammount_button");

    craft_amount_buttons.append(button_all);

    return craft_amount_buttons;
}

/**
 * updates all displayed recipes; 
 * needs to be called whenever something is crafted (in case some recipe became unavailable due to lack of materials) and/or whenever a crafting-related skill levels up
 */
function update_displayed_crafting_recipes() {
    Object.keys(recipes).forEach(recipe_category => {
        Object.keys(recipes[recipe_category]).forEach(recipe_subcategory => {
            Object.keys(recipes[recipe_category][recipe_subcategory]).forEach(recipe => {
                if(recipes[recipe_category][recipe_subcategory][recipe].canBeDisplayed(get_context())){
                    // Save restoration can refresh recipes before initial page creation.
                    if(get_recipe_page(recipe_category, recipe_subcategory).querySelector(`[data-recipe_id="${recipe}"]`)) {
                        update_displayed_crafting_recipe({category: recipe_category, subcategory: recipe_subcategory, recipe_id: recipe});
                    } else {
                        add_crafting_recipe_to_display({category: recipe_category, subcategory: recipe_subcategory, recipe_id: recipe});
                    }
                } else {
                    if(crafting_pages[recipe_category][recipe_subcategory].querySelector(`[data-recipe_id="${recipe}"]`)) {
                        crafting_pages[recipe_category][recipe_subcategory].querySelector(`[data-recipe_id="${recipe}"]`).remove();
                    }
                }
            });
        });
    });
    apply_crafting_filter();
}

/**
 * updates description and display color, based on resource availability and skill lvl
 */
function update_displayed_crafting_recipe({category, subcategory, recipe_id}) {
    const recipe_div = crafting_pages[category][subcategory].querySelector(`[data-recipe_id="${recipe_id}"]`);
    const recipe = recipes[category][subcategory][recipe_id];

    if(subcategory === "items") {
        update_item_recipe_row_status(recipe_div, category, recipe);
        update_recipe_tooltip({category, subcategory, recipe_id});
    } else if (subcategory === "components" || recipe.recipe_type === "component") {
        //if(recipe.get_availability().available_ammount) {
        //    recipe_div.classList.remove("recipe_unavailable");
        //} else {
        //    recipe_div.classList.add("recipe_unavailable");
        //}
        update_recipe_tooltip({category, subcategory, recipe_id});
    } else if (subcategory === "equipment") {
        //if(recipe.get_availability().available_ammount) {
        //    recipe_div.classList.remove("recipe_unavailable");
        //} else {
        //    recipe_div.classList.add("recipe_unavailable");
        //}
        //update_recipe_tooltip({category, subcategory, recipe_id, material: null, components: []});
        //shouldn't actually be needed as tooltip already updates when opening recipe and when selecting components
    } else {
        console.error(`No such crafting subcategory as "${subcategory}"`);
    }
}

/**
 * creates a tooltip for the >final result<
 */
function create_recipe_tooltip({category, subcategory, recipe_id, material, components}) {
    const recipe = recipes[category][subcategory][recipe_id];
    const tooltip = document.createElement("div");
    tooltip.classList.add("recipe_tooltip");
    if(subcategory === "items") {
        set_HTML(tooltip, create_recipe_tooltip_content({category, subcategory, recipe_id}));
        tooltip.classList.add("items_recipe_tooltip");
    } else if(subcategory === "components" || recipe.recipe_type === "component") {
        if(!material) {
            throw new Error(`Component recipes require passing a material, but recipe "${category}" -> "${subcategory}" -> "${recipe_id}" had none!`);
        }
        set_HTML(tooltip, create_recipe_tooltip_content({category, subcategory, recipe_id, material}));
        tooltip.classList.add("component_recipe_tooltip");
    } else if(subcategory === "equipment") {
        set_HTML(tooltip, create_recipe_tooltip_content({category, subcategory, recipe_id, material, components}));
        tooltip.classList.add("equipment_recipe_tooltip");
    } else {
        console.error(`No such crafting subcategory as "${subcategory}"`);
    }
    return tooltip;
}

function update_item_recipe_tooltips() {
    Object.keys(recipes).forEach(recipe_category => {
        Object.keys(recipes[recipe_category]).forEach(recipe_subcategory => {
            if(recipe_subcategory === "items") {
                Object.keys(recipes[recipe_category][recipe_subcategory]).forEach(recipe => {
                    if(recipes[recipe_category][recipe_subcategory][recipe].isUnlocked()){
                        update_recipe_tooltip({category: recipe_category, subcategory: "items", recipe_id: recipe});
                    }
                });
            }
        });
    });
}

function update_recipe_tooltip({category, subcategory, recipe_id, components}) {
    const recipe = recipes[category][subcategory][recipe_id];
    if(subcategory === "items") {
        // Item recipes show their quote in the crafting detail region (refreshed by apply_crafting_filter).
        return;
    } else if(subcategory === "components" || recipe.recipe_type === "component" || recipe.recipe_type === "componentless") {
        const material_selections_div = crafting_pages[category][subcategory].querySelector(`[data-recipe_id='${recipe_id}']`).children[1];
        for(let i = 0; i < material_selections_div.children.length; i++) {
            const tooltip = material_selections_div.children[i].querySelector(`[data-recipe_id="${recipe_id}"]`)?.querySelector(`.${subcategory}_recipe_tooltip`);
            if(!tooltip) {
                return;
            }
            const material_key = material_selections_div.children[i].dataset.item_key;
            const {id} = JSON.parse(material_key);
            const material_recipe = recipe.materials.filter(material => material.material_id === id);
            
            set_HTML(tooltip, create_recipe_tooltip_content({category, subcategory, recipe_id, material: {...material_recipe[0],item_key:material_key}}));
        }
    } else if(subcategory === "equipment") {
        const tooltip = crafting_pages[category][subcategory].querySelector(`[data-recipe_id="${recipe_id}"]`)?.querySelector(`.${subcategory}_recipe_tooltip`);
        if(!tooltip) {
            return;
        }
        set_HTML(tooltip, create_recipe_tooltip_content({category, subcategory, recipe_id, components}));
    } else {
        console.error(`No such crafting subcategory as "${subcategory}"`);
    }
}

function create_recipe_tooltip_content({category, subcategory, recipe_id, material, components}) {
    const recipe = recipes[category][subcategory][recipe_id];
    const station_tier = accessoryCraftingTiers(current_location, undefined, global_flags.is_crafting_unlocked)[category] || 1;
    let tooltip = "";

    if(subcategory === "items") {   //TODO base on result present? class?
        const chanceRate = nativeWorkLedgerChance(recipe.get_success_chance(station_tier),category,subcategory);
        const success_chance = Math.round(100*chanceRate);
        tooltip += `Success rate: <b><span style="color:${success_chance > 74?"lime":success_chance>49?"yellow":success_chance>24?"orange":"red"}">${success_chance}%</span></b><br><br>Materials required:<br>`;
        for (let i = 0; i < recipe.materials.length; i++) {
            const material = find_recipe_material({material: recipe.materials[i], ignore_stop: true});

            //base type
            let main_name = recipe.materials[i].material_type ? "Any " + recipe.materials[i].material_type + ":" : obscure_name_to_type(recipe.materials[i].material_id);
            let any_available = (material.need ?? recipe.materials[i].count) <= material.count;

            tooltip += `<span style="color:${any_available?"lime":"red"}"><b>${main_name} ×${material.count}/${material.need ?? recipe.materials[i].count}</b></span><br>${material.heat ? `<i>${material.heat.note}</i><br>` : ""}`;

            //specific items - either material type, or materials with quality
            if (recipe.materials[i].material_type || (material.items.length > 0 && material.items[0].quality)) {
                let mat_list = "";
                for (let j = 0; j < material.items.length; j++) {
                    let sub_name = displayItemName(material.items[j].item);
                    mat_list += `<span style="color:${material.items[j].count >= recipe.materials[i].count?"lime":"red"}"><b>${sub_name} ×${material.items[j].count || 0}/${recipe.materials[i].count}</b></span><br>`;
                }

                tooltip+=`<div class="crafting_tooltip_mat_list">${mat_list}</div>`;
            }
        }
        tooltip += `<br>Craft 1 · XP ${itemPractice(skills[recipe.recipe_skill],{category,subcategory,recipe_id},chanceRate<1)}`;
        tooltip += `<br>Result: <br><div class="recipe_result">${create_item_tooltip_content({item: item_templates[recipe.getResult().result_id], options: {skip_quality: true, anchor_tooltip: true}})}</div>`;
    } else if(!components) {
        //some component
        let name = obscure_name_to_type(material.material_id);

        const selectedKey=material.item_key || item_templates[material.material_id].getInventoryKey();
        const lots=componentInputLots(character.getItems(),selectedKey,material.result_id,get_context().worldId,craft_spendable);
        const count=lots.reduce((sum,row)=>sum+row.count,0);
        const cut=cutHistory(selectedKey);
        if(cut){
            const grade=Number.isFinite(cut.quality)?cut.quality+'% ':'';
            tooltip+=count>=material.count?`Use ${material.count} pieces of ${grade}leather · ${count-material.count} left.<br>`:
                `${material.count-count} more pieces of ${grade}leather short.<br>`;
        }else tooltip += `Material required:<br><span style="color:${count>=material.count?'lime':'red'}"><b>${name} ×${count}/${material.count}</b></span>${lots.length===1&&Object.values(character.getItems()).some(e=>e.item.id===material.material_id&&e.item.getInventoryKey()!==selectedKey)?' in this pile':''}<br>`;
        if(lots.length && leatherOrigin(selectedKey)) {
            const inputs=allocateComponentLots(lots,Math.min(count,material.count)).map(row=>{
                const source=leatherOrigin(row.item_key);
                return row.count+' from '+(source?source.id+' · copy '+source.copy:'other stock');
            });
            tooltip+=inputs.join('<br>')+'<br>';
        } else if(!cut&&lots.length>1) tooltip += 'Uses the selected lot first, then other available lots of the same grade.<br>';

        const result_tier = item_templates[material.result_id].component_tier ?? item_templates[material.result_id].item_tier;
        const quality_range = recipe.get_quality_range(station_tier - result_tier).map(q=>nativeWorkLedgerQuality(q,category,subcategory,recipe.get_quality_cap()));

        const skill=skills[recipe.recipe_skill];
        const xp=quality_range.map(quality=>nativeCraftXP(skill,{category,subcategory,recipe_id,
            material_count:material.count,result_tier,rarity_multiplier:rarity_multipliers[getItemRarity(quality)]}));
        tooltip += `${cut?'':'<br>'}Craft 1 · +${resultRange(...xp)} XP<br>`;
        tooltip += `${cut?'':'<br>Result:<br>'}<div class="recipe_result">${create_item_tooltip_content({item: item_templates[material.result_id], options: {quality: quality_range}})}</div>`;
    } else {
        if (components.length < recipe.components.length) {
            tooltip += `Result:<br><div class="recipe_result">Select one component from each category</div>`;
        } else if(components.length == recipe.components.length) {
            let item = "";
            
            if(recipe.item_type === "Weapon") {
                item = new Weapon(
                    {
                        components: {
                            head: components[0].item.id,
                            handle: components[1].item.id,
                        },
                    }
                );
            } else if(recipe.item_type === "Armor") {
                item = new Armor(
                    {
                        components: {
                            internal: components[0].item.id,
                            external: components[1].item.id,
                        },
                    }
                );
            } else if(recipe.item_type === "Shield") {
                item = new Shield(
                    {
                        components: {
                            shield_base: components[0].item.id,
                            handle: components[1].item.id,
                        },
                    }
                );
            } else {
                throw new Error(`Recipe "${category}" -> "${subcategory}" -> "${recipe_id}" has an incorrect item type "${recipe.item_type}"`)
            }

            const component_stats = get_component_stats(components);
            const quality_range = recipe.get_quality_range(station_tier - component_stats.max_tier, component_stats.weighted_quality);

            const xp_val_1 = get_recipe_xp_value({category, subcategory, recipe_id, selected_components: components, rarity_multiplier: rarity_multipliers[getItemRarity(quality_range[0])]});
            const xp_val_2 = get_recipe_xp_value({category, subcategory, recipe_id, selected_components: components, rarity_multiplier: rarity_multipliers[getItemRarity(quality_range[1])]});
            tooltip += `<br>XP value: ${xp_val_1} - ${xp_val_2}<br>`;
            tooltip += `Result:<br><div class="recipe_result">${create_item_tooltip_content({item, options: {quality: quality_range}})}</div>`;
        } else {
            throw new Error(`Somehow recipe "${category}" -> "${subcategory}" -> "${recipe_id}" received more components than there should be (${components.length} instead of ${recipe.components.length})`)
        }
    }

    return tooltip;
}


/**
 * 
 * updates the list of selectable components for equipment crafting;
 * generally called for the recipe that was just used
 * @param {Object} data
 * @param {Object} data.category
 * @param {Object} data.subcategory
 * @param {Object} data.recipe_id
 * @param {Object} data.component_keys used to automatically select components with passed keys (to keep them selected after crafting was performed and display was reloaded)
 * 
 * @returns 
 */
function update_displayed_component_choice({category, subcategory, recipe_id, component_keys = {}}) {
    const recipe_div = crafting_pages[category][subcategory].querySelector(`[data-recipe_id="${recipe_id}"]`);
    const recipe = recipes[category][subcategory][recipe_id];

    if (!recipe.components) {
        return;
    }

    const component_selections_div = crafting_pages[category][subcategory].querySelector(`[data-recipe_id='${recipe_id}']`).children[1].children;

    for (let i = 0; i < recipe.components.length; i++) {
        const retained_key = component_selections_div[i].children[1].querySelector('.selected_component')?.dataset.item_key;
        clear_HTML_content(component_selections_div[i].children[1]);

        const components = Object.values(character.getItems())
            .filter(item => recipe.components[i] === item.item.component_type)
            .sort((a, b) => {
                if (a.item.component_tier != b.item.component_tier) {
                    return b.item.component_tier - a.item.component_tier;
                } else if (displayItemName(a.item) !== displayItemName(b.item)) {
                    return String(displayItemName(a.item)).localeCompare(String(displayItemName(b.item)));
                } else {
                    return b.item.quality - a.item.quality || a.item.getInventoryKey().localeCompare(b.item.getInventoryKey());
                }
        });

        for(let j = 0; j < components.length; j++) {
            const item_div = document.createElement("div");
            insert_HTML(item_div, `<i class="material-icons icon selected_component_icon"> check </i>${components[j].item.name}, ${components[j].item.quality}%, ×${components[j].count}`);
            item_div.classList.add("selectable_component");
            item_div.dataset.item_key = components[j].item.getInventoryKey();
            item_div.dataset.item_quality = components[j].item.quality;
            item_div.dataset.item_name = displayItemName(components[j].item);
            item_div.dataset.component_tier = components[j].item.component_tier;
            item_div.appendChild(create_item_tooltip(components[j].item, {class_name: "recipe_tooltip", comparisonBaseline:character.getItems()[retained_key]?.item}));
            
            item_div.addEventListener("click", () => {
                toggle_exclusive_class({element: item_div, siblings_only: true, class_name: "selected_component"});
                const components = [];
                const component_1_key = recipe_div.children[1].children[0].children[1].querySelector(".selected_component")?.dataset.item_key;
                if(component_1_key && character.getItems()[component_1_key]) {
                    components.push(character.getItems()[component_1_key]);
                }

                const component_2_key = recipe_div.children[1].children[1].children[1].querySelector(".selected_component")?.dataset.item_key;
                if(component_2_key && character.getItems()[component_2_key]) {
                    components.push(character.getItems()[component_2_key]);
                }
                const baseline=character.getItems()[item_div.dataset.item_key]?.item;
                for(const option of component_selections_div[i].children[1].children) {
                    const candidate=character.getItems()[option.dataset.item_key]?.item;
                    if(candidate)set_HTML(option.querySelector('.recipe_tooltip'),create_item_tooltip_content({item:candidate,options:{comparisonBaseline:baseline}}));
                }
                update_recipe_tooltip({category, subcategory, recipe_id, components});
                refresh_crafting_detail();
            });
                
            component_selections_div[i].children[1].appendChild(item_div);

            if(component_keys[item_div.dataset.item_key] || item_div.dataset.item_key===retained_key) {
                item_div.click();
            }
        }
    }

    if(!is_element_above_x(recipe_div.querySelector(".recipe_creation_button"), document.getElementById("exit_crafting_button"))) {
        recipe_div.querySelector(".recipe_creation_button").scrollIntoView({block: "end", inline: "nearest"});
    }
}

/**
 * updates the list of selectable materials for component crafting;
 * displays only the materials available in inventory; those that are in too low number are grayed out and unselectable
 */
function update_displayed_material_choice({category, subcategory, recipe_id, refreshing}) {
    const recipe = recipes[category][subcategory][recipe_id];

    const material_selections_div = crafting_pages[category][subcategory].querySelector(`[data-recipe_id='${recipe_id}']`).children[1];
    
    const retained_key = material_selections_div.querySelector('.selected_material')?.dataset.item_key || selected_item_recipe?.material_key;
    clear_HTML_content(material_selections_div);

    if (!recipe.materials) {
        return;
    }

    for(const material_recipe of recipe.materials) {
        if(!item_log.is_known(material_recipe.material_id)) continue;
        const entries = Object.values(character.getItems()).filter(e=>e.item.id===material_recipe.material_id).sort((a,b)=>b.item.quality-a.item.quality || a.item.getInventoryKey().localeCompare(b.item.getInventoryKey()));
        if(!entries.length) entries.push({item:item_templates[material_recipe.material_id],count:0});
        const world=get_context().worldId;
        const choices=componentChoices(entries,material_recipe.result_id,world,craft_spendable,retained_key);
        const piles=choices.some(c=>c.cuts)?[]:entries.filter(e=>e.count>0&&craft_spendable(e.item.getInventoryKey())).map(e=>componentInputLots(character.getItems(),e.item.getInventoryKey(),material_recipe.result_id,world,craft_spendable));
        const pooled=piles.some(lots=>lots.length>1)||choices.some(c=>c.cuts);
        const short=pooled?'':pileWords({need:material_recipe.count,name:displayItemName(item_templates[material_recipe.material_id]),piles:piles.length,
            total:piles.reduce((n,lots)=>n+lots[0].count,0),best:Math.max(0,...piles.map(lots=>lots[0].count)),perTry:pileFromOneTry(material_recipe.material_id,material_recipe.result_id,world)});
        if(short){const line=document.createElement('p');line.className='material_piles';line.textContent=short;material_selections_div.append(line);}
        for(const {entry,cuts,held} of choices) {
            const item_div=document.createElement('div'), name_span=document.createElement('span');
            const name=displayItemName(item_templates[material_recipe.result_id]);
            const variant=name+(Number.isFinite(entry.item.quality)?` · input ${entry.item.quality}%`:'');
            name_span.textContent=cuts?name:variant;
            const origin=leatherOrigin(entry.item.getInventoryKey());
            if(origin && entries.length>1)name_span.textContent+=' · '+origin.id+' #'+origin.copy;
            name_span.classList.add('recipe_comp_name');item_div.append(name_span);item_div.classList.add('selectable_material');
            item_div.dataset.item_key=entry.item.getInventoryKey();
            const available=craft_spendable(item_div.dataset.item_key) && !craft_hold() && accessoryCraftingTiers(current_location,undefined,global_flags.is_crafting_unlocked)[category]>0;
            const liveLots=()=>componentInputLots(character.getItems(),item_div.dataset.item_key,material_recipe.result_id,world,craft_spendable);
            const count=liveLots().reduce((sum,row)=>sum+row.count,0);
            if(count<material_recipe.count||!available)item_div.classList.add('recipe_unavailable');
            const tip=()=>create_recipe_tooltip({category,subcategory,recipe_id,material:{...material_recipe,item_key:item_div.dataset.item_key}});
            // A beginner's piece is often worth less than what goes into it. Say so before the hours are spent.
            const tier=accessoryCraftingTiers(current_location,undefined,global_flags.is_crafting_unlocked)[category]||1, made_of=item_templates[material_recipe.result_id];
            const grades=recipe.get_quality_range(tier-(made_of.component_tier??made_of.item_tier)).map(q=>nativeWorkLedgerQuality(q,category,subcategory,recipe.get_quality_cap()));
            const note=coinPricesHere(currentWorldId())?lossWords({sells:round_item_price(made_of.getBaseValue({quality:(grades[0]+grades[1])/2})),
                inputs:round_item_price(entry.item.getBaseValue({quality:entry.item.quality}))*material_recipe.count,count:material_recipe.count,name:displayItemName(entry.item),money:moneyText}):'';
            mountMaterialChoice(item_div,{key:item_div.dataset.item_key,count,note,onePile:!pooled&&piles.length>1,need:material_recipe.count,minutes:craftMinutes({category,subcategory,material:material_recipe}),reason:craft_hold()||undefined,name:cuts?variant:name_span.textContent,grade:entry.item.quality,allowed:available,cuts,held,
                select:key=>{
                    for(const other of material_selections_div.children)other.classList.remove('selected_material');
                    if(item_div.dataset.item_key!==key){
                        item_div.dataset.item_key=key;
                        item_div.querySelector('.recipe_tooltip').replaceWith(tip());
                    }
                    selected_item_recipe={category,subcategory,recipe_id,material_id:material_recipe.material_id,material_key:key};
                    refresh_crafting_detail();
                },
                commit:amount=>{
                    if(cuts){
                        const live=liveLots(),keys=new Map(cuts.map(r=>[r.item_key,r.count]));
                        if(live.length!==keys.size||live.some(r=>r.count!==keys.get(r.item_key))){
                            update_displayed_material_choice({category,subcategory,recipe_id,refreshing:true});
                            selected_item_recipe.stockChanged=true;
                            refresh_crafting_detail();
                            return;
                        }
                    }
                    const made=window.useRecipe(material_selections_div,amount);
                    if(!Array.isArray(made))return;
                    const products=made.flatMap(({item_key:key,count})=>{
                        const item=character.getItems()[key]?.item;
                        return item?.materialLineage?.family==='leather-clothing'?[{key,count,name:item.id,quality:item.quality}]:[];
                    });
                    if(products.length){
                        selected_item_recipe.products=products;
                        refresh_crafting_detail();
                        document.querySelector('#crafting_detail [data-inspect-carried]')?.focus();
                    }
                }});
            item_div.append(tip());
            if(item_div.dataset.item_key===retained_key)item_div.classList.add('selected_material');
            material_selections_div.append(item_div);
        }
    }
    if(!refreshing) {
        material_selections_div.lastChild?.scrollIntoView();
    }
}

function update_item_recipe_visibility() {
    Object.keys(recipes).forEach(recipe_category => {
        Object.keys(recipes[recipe_category]).forEach(recipe_subcategory => {
            if(recipe_subcategory !== "items") {
                //no need to deal with other recipe types as they would be folded and will be reloaded on unfolding
                return;
            }
            Object.keys(recipes[recipe_category][recipe_subcategory]).forEach(recipe => {
                if(!recipes[recipe_category][recipe_subcategory][recipe].canBeDisplayed(get_context())) {

                    if(crafting_pages[recipe_category][recipe_subcategory].querySelector(`[data-recipe_id="${recipe}"]`)) {
                        crafting_pages[recipe_category][recipe_subcategory].querySelector(`[data-recipe_id="${recipe}"]`).remove();
                    }

                    return;
                }
                const recipe_div = crafting_pages[recipe_category][recipe_subcategory].querySelector(`[data-recipe_id="${recipe}"]`);
                update_item_recipe_row_status(recipe_div, recipe_category, recipes[recipe_category][recipe_subcategory][recipe]);
            });
        })
    });
    apply_crafting_filter();
}

function create_location_action_tooltip(location_action) {
    const action_tooltip = document.createElement("div");
    action_tooltip.classList.add("job_tooltip","location_action_tooltip");
    action_tooltip.innerText = location_action.description;
    if(location_action.keep_progress) {
        action_tooltip.innerText += "\n\nPausing this task will not waste your progress";
    }

    return action_tooltip;
}

/**
 * 
 * @param {LocationActivity} location_activity 
 */
function create_gathering_tooltip(location_activity) {
    const gathering_tooltip = document.createElement("div");
    gathering_tooltip.classList.add("job_tooltip");
    gathering_tooltip.dataset.job_tooltip = location_activity.activity_id;
    
    const {gathering_time_needed, gained_resources} = location_activity.getActivityEfficiency();

    let skill_names = "";
    let tooltip_content = "";

    //TODO mayhap extract to its own method
    if(location_activity.availability_seasons) {
        if(location_activity.availability_seasons.length === 3) {
            const unavailable_seasons = seasons.filter(x => !location_activity.availability_seasons.includes(x));
            tooltip_content += `Not available during ${unavailable_seasons.join(", ")} <br>`;
        } else {
            tooltip_content += `Available during ${location_activity.availability_seasons.join(", ")} <br>`;
        }
    }

    for(let i = 0; i < activities[location_activity.activity_name].base_skills_names.length; i++) {
        skill_names += skills[activities[location_activity.activity_name].base_skills_names[i]].getName();
    }

    if(location_activity.gained_resources.skill_required) {
        tooltip_content += `<span class="activity_efficiency_info">Efficiency scaling:<br>"${skill_names}" skill lvl ${location_activity.gained_resources.skill_required[0]} to ${location_activity.gained_resources.skill_required[1]}</span><br><br>`;
    }

    tooltip_content += `Every ${format_working_time(gathering_time_needed)}, chance to find:`;
    for(let i = 0; i < gained_resources.length; i++) {
        const count = gained_resources[i].count;
        tooltip_content += `<br>×${count[0]===count[1]?count[0]:`${count[0]}-${count[1]}`} "${obscure_name(gained_resources[i].name)}" at ${Math.round(100*gained_resources[i].chance)}%`;
    }

    tooltip_content += tool_tooltip_line(location_activity);
    set_HTML(gathering_tooltip, tooltip_content);
    return gathering_tooltip;
}

// IP1: the tools domain projects the equipped tool's verb numbers for this activity.
function tool_tooltip_line(activity) {
    const type = activities[activity.activity_name].required_tool_type;
    const line = type && domainRegistry.project('tools', 'tooltip', {item: character.getEquipment()[type], gained: activity.gained_resources, workingPeriod: activity.working_period,
        levels: activities[activity.activity_name].base_skills_names.map(skill => character.getTotalSkillLevel(skill)), rates: activity.tool_rates});
    return line ? `<br><br><span class="activity_tool_info">${line}</span>` : "";
}

/**
 * Updates gathering tooltip, both for location view and for an ongoing gathering
 * @param {LocationActivity} activity 
 * @returns 
 */
function update_gathering_tooltip(activity) {
    // Skill-name refreshes include jobs and training, which have no gathering projection.
    if(!activity.gained_resources) return;
    if(deferSimulationRender(update_gathering_tooltip, () => update_gathering_tooltip(...arguments))) return;
    let parent = document.querySelector(`[data-activity="${activity.activity_id}"]`);
    let gathering_tooltip;
    if(parent) {
        gathering_tooltip = parent.getElementsByClassName("job_tooltip")[0];
    } else {
        gathering_tooltip = document.getElementById("gathering_progress_bar_max")?.querySelector(`[data-job_tooltip="${activity.activity_id}"]`);
    }

    if(!gathering_tooltip) {
        return;
    }
    
    const {gathering_time_needed, gained_resources} = activity.getActivityEfficiency();

    let skill_names = "";
    let tooltip_content = "";
    for(let i = 0; i < activities[activity.activity_name].base_skills_names.length; i++) {
        skill_names += skills[activities[activity.activity_name].base_skills_names[i]].getName();
    }

    if(activity.gained_resources.skill_required) {
        tooltip_content = `<span class="activity_efficiency_info">Efficiency scaling:<br>"${skill_names}" skill lvl ${activity.gained_resources.skill_required[0]} to ${activity.gained_resources.skill_required[1]}</span><br><br>`;
    }
    tooltip_content += `Every ${format_working_time(gathering_time_needed)}, chance to find:`;
    for (let i = 0; i < gained_resources.length; i++) {
        tooltip_content += `<br>×${gained_resources[i].count[0] === gained_resources[i].count[1] ? gained_resources[i].count[0] : `${gained_resources[i].count[0]}-${gained_resources[i].count[1]}`} "${obscure_name(gained_resources[i].name)} " at ${Math.round(100*gained_resources[i].chance)}%`;
    }
    tooltip_content += tool_tooltip_line(activity);
    set_HTML(gathering_tooltip, tooltip_content); const gather_line = parent?.querySelector(".gather_line"); if(gather_line) gather_line.textContent = gatherLine({gathering_time_needed, gained_resources}, obscure_name);
}

function update_displayed_health() {
    if(deferSimulationRender(update_displayed_health, () => update_displayed_health(...arguments))) return; //call it when using healing items, resting or getting hit
    refreshConditionRows();
    const full_stats = character.getFullStats();

    const total_regen = character.getHealthRegenerationTotal() + character.getHealthLossTotal();
    const sign = total_regen > 0 ? "+":"";
    current_health_value_div.innerText = Math.ceil(full_stats.health) + "/" + Math.ceil(full_stats.max_health)
        + (total_regen != 0 ? " ("+ sign + expo({number: total_regen, precision: 1}) + "/s) " : "")
        + " hp";
    current_health_bar.style.width = (full_stats.health*100/full_stats.max_health).toString() +"%";
    mark_vital_meter(document.getElementById("character_health_div"), {label: "Health", value: full_stats.health, max: full_stats.max_health, unit: "hp", low: .25});
}
function update_displayed_stamina() {
    if(deferSimulationRender(update_displayed_stamina, () => update_displayed_stamina(...arguments))) return; //call it when eating, resting or fighting
    const full_stats = character.getFullStats();

    const total_regen = character.getStaminaRegenerationTotal();
    const sign = total_regen > 0 ? "+":"";
    current_stamina_value_div.innerText = Math.round(full_stats.stamina) + "/" + Math.round(full_stats.max_stamina)
        + (total_regen != 0 ? " (" + sign + expo({number: total_regen, precision: 1}) + "/s) " : " ")
        + "stamina";
    current_stamina_bar.style.width = (full_stats.stamina*100/full_stats.max_stamina).toString() +"%";
    mark_vital_meter(document.getElementById("character_stamina_div"), {label: "Stamina", value: full_stats.stamina, max: full_stats.max_stamina, unit: "stamina", low: .2});
}

/**
 * updates displayed stats and their breakdowns (including health and stamina)
 */
function update_displayed_stats() {
    if(deferSimulationRender(update_displayed_stats, () => update_displayed_stats(...arguments))) return;
    const full_stats = character.getFullStats();
    const equipment = character.getEquipment();
    Object.keys(stats_divs).forEach(function(key){
        // Same format as the Stats panel (UR117, element audit UIC102): chance as a percent, damage as a multiplier.
        if(key === "crit_rate") {
            stats_divs[key].innerText = formatPercent(full_stats[key]);
        }
        else if(key === "crit_multiplier") {
            stats_divs[key].innerText = formatMultiplier(full_stats[key]);
        } 
        else if(key === "attack_speed") {
            stats_divs[key].innerText = `${(character.getAttackSpeed()).toFixed(1)}`;
        }
        else if(key === "attack_power") {
            stats_divs[key].innerText = `${(character.getAttackPower()).toFixed(1)}`;
        }
        else {
            stats_divs[key].innerText = `${(full_stats[key]).toFixed(1)}`;
        }
        update_stat_description(key);
    });

    const attack_stats = document.querySelector?.("[data-character_attack_div]")?.getElementById?.("attack_stats");

    const ap = Math.round(full_stats.attack_points);
    const standingRow = document.getElementById("world_standing");
    if (standingRow) {
        const standing = worldStanding(get_context?.()?.worldId, ap);
        standingRow.hidden = !standing;
        if (standing) standingRow.textContent = `Estimated standing in ${standing.population}: top ${standing.topPercent}% (attack rating ${ap}).`;
    }
    other_combat_divs.attack_points.innerText = `${ap}`;

    if(equipment["off-hand"] != null && equipment["off-hand"].offhand_type === "shield") { //HAS SHIELD
        const dp = (full_stats.block_chance*100).toFixed(1)
        other_combat_divs.defensive_action.classList.remove("stat_name");
        other_combat_divs.defensive_action.classList.add("stat_name_short");
        other_combat_divs.defensive_points.classList.remove("stat_value");
        other_combat_divs.defensive_points.classList.add("stat_value_long");
        other_combat_divs.defensive_action.innerText = "Block:";
        other_combat_divs.defensive_points.innerText = `${dp}% / ${expo({number: character.getBlockStrength()})}`;
        other_combat_divs.defensive_points.parentNode.children[2].children[0].innerText = "Chance to block an attack";
    }
    else { //NO SHIELD
        const ep = Math.round(full_stats.evasion_points);
        other_combat_divs.defensive_action.classList.remove("stat_name_short");
        other_combat_divs.defensive_action.classList.add("stat_name");
        other_combat_divs.defensive_points.classList.remove("stat_value_long");
        other_combat_divs.defensive_points.classList.add("stat_value");
        other_combat_divs.defensive_action.innerText = "EP : ";
        other_combat_divs.defensive_points.innerText = `${ep}`;
        other_combat_divs.defensive_points.parentNode.children[2].children[0].innerText = 
        "How hard you are to hit, from your agility and intuition. A crowd makes it harder to dodge";

        if(attack_stats) attack_stats.children[3].innerText = `EP: ${Math.round(ep)} `;
    }

    update_stat_description("defensive_points");
    update_stat_description("attack_points");
    update_bar_tooltips();

    let atk = character.getAttackPower();
    if(atk > 100) {
        atk = Math.round(atk);
    } else {
        atk = Math.round(10*atk)/10;
    }
    if(attack_stats) {
        attack_stats.children[0].innerText = `Atk: ${atk}`;
        attack_stats.children[1].innerText = `Spd: ${Math.round(character.getAttackSpeed()*100)/100}`;
        attack_stats.children[2].innerText = `AP:  ${Math.round(ap)}`;
        attack_stats.children[4].innerText = `Def: ${Math.round(full_stats.defense)} `;
    }
}

function update_stat_description(stat) {
    let target;

    if(stats_divs[stat]){
        target = stats_divs[stat].parentNode.children[2].children[1];
    } else if(other_combat_divs[stat] && stat !== "defensive_action") {
        target = other_combat_divs[stat].parentNode.children[2].children[1]; 
    } else {
        return;
    }

    if(ATTRIBUTE_DESCRIPTIONS[stat]) target.previousElementSibling.textContent = ATTRIBUTE_DESCRIPTIONS[stat];
    set_HTML(target, create_stat_breakdown(stat));
    
    return;
}

function update_bar_tooltips(){
    update_health_bar_tooltip();
    update_stamina_bar_tooltip();
    update_xp_bar_tooltip();
}

/**
 * health bar tooltip, max health only
 */
function update_health_bar_tooltip() {
    const full_stats = character.getFullStats();

    let html_content = "<b>Max health:</b> " + Math.ceil(full_stats.max_health) + "<br>";
    html_content += create_stat_breakdown("max_health");

    if(full_stats.health_regeneration_flat) {
        html_content += "<br>------------------------<br><b>Health regen (flat):</b> " + Math.round(10*full_stats.health_regeneration_flat)/10 + "<br>";
        html_content += create_stat_breakdown("health_regeneration_flat");
    }

    if(full_stats.health_regeneration_percent) {
        html_content += "<br>------------------------<br><b>Health regen (%):</b> " + Math.round(10*full_stats.health_regeneration_percent)/10 + "<br>";
        html_content += create_stat_breakdown("health_regeneration_percent");
    }

    if(full_stats.health_loss_flat) {
        html_content += "<br>------------------------<br><b>Health loss (flat):</b> " + Math.round(10*full_stats.health_loss_flat)/10 + "<br>";
        html_content += create_stat_breakdown("health_loss_flat");
    }

    if(full_stats.health_loss_percent) {
        html_content += "<br>------------------------<br><b>Health loss (%):</b> " + Math.round(10*full_stats.health_loss_percent)/10 + "<br>";
        html_content += create_stat_breakdown("health_loss_percent");
    }

    const health_recovery_balance = full_stats.health_regeneration_flat + full_stats.health_loss_flat + full_stats.max_health * (full_stats.health_regeneration_percent + full_stats.health_loss_percent)/100;

    html_content += "<br>------------------------<br><b>Total health balance:</b> " + (health_recovery_balance>0?"+":"") + Math.round(10*health_recovery_balance)/10 + "<br>";

    set_HTML(health_tooltip_div, html_content);
}

/**
 * stamina bar tooltip, max and efficiency only
 */
function update_stamina_bar_tooltip() {
    const full_stats = character.getFullStats();
    let html_content;
    html_content = "<b>Max stamina:</b> " + Math.round(full_stats.max_stamina) + "<br>";
    html_content += create_stat_breakdown("max_stamina");

    if(full_stats.stamina_efficiency != 1) {
        html_content += "<br>------------------------<br><b>Stamina efficiency:</b> " + Math.round(100*full_stats.stamina_efficiency)/100 + "<br>";
        html_content += create_stat_breakdown("stamina_efficiency");
    }

    if(full_stats.stamina_regeneration_flat) {
        html_content += "<br>------------------------<br><b>Stamina regen (flat):</b> " + Math.round(10*full_stats.stamina_regeneration_flat)/10 + "<br>";
        html_content += create_stat_breakdown("stamina_regeneration_flat");
    }

    if(full_stats.stamina_regeneration_percent) {
        html_content += "<br>------------------------<br><b>Stamina regen (%):</b> " + Math.round(10*full_stats.stamina_regeneration_percent)/10 + "<br>";
        html_content += create_stat_breakdown("stamina_regeneration_percent");
    }

    set_HTML(stamina_tooltip_div, html_content);
}

function update_xp_bar_tooltip() {

    const total_multiplier = character.getTotalXPMultipliers();

    let html_content = "";
    if(total_multiplier.all != 1) {
        html_content += "<b>Global xp multiplier:</b> " + Math.round(100*total_multiplier.all)/100 + "<br>";
        html_content += create_xp_bonus_breakdown("all", false);
    } else {
        html_content += "<b>No global xp multipliers</b><br>";
    }

    if(total_multiplier.hero != 1) {
        html_content += "<br>------------------------<br><b>Hero xp multiplier:</b> " + Math.round(100*total_multiplier.hero)/100 
                                        + " (with global: " + Math.round(character.getMainXPGain()*100)/100 +")<br>";
        html_content += create_xp_bonus_breakdown("hero", false);
    }

    if(total_multiplier.all_skill != 1) {
        html_content += "<br>------------------------<br><b>Skill xp multiplier:</b> " + Math.round(100*total_multiplier.all_skill)/100
                                        + " (with global: " + Math.round(character.getSkillsOveralXPGain()*100)/100 +")<br>";
        html_content += create_xp_bonus_breakdown("all_skill", false);
    }

    set_HTML(xp_bar_tooltip_div, html_content);
}

// Read-only current-player projection. Keep this whitelist separate from enemy appraisal.

const playerAttributeSourceLabels = {
    race:'Race', height:'Height', level:'Level', levels:'Level', skills:'Skills',
    equipment:'Equipment', skill_milestones:'Skill milestones', books:'Books',
    titles:'Titles', light_level:'Light', environment:'Environment', stance:'Stance',
    active_effects:'Active effects',
    vow_oath:'Kept vows',tempering:'Tempering',heart_demon:'Heart-demon strain',talisman:'Worn talisman',
    herbal_conditioning:'Herbal conditioning',inherited_qualities:'Inherited qualities',dojo_insight:'Reed-circle insight',
};

// AP drops at nightfall, so the stat says why and what helps.
const darkWords = factor => `In the dark: ×${Math.round(100*factor)/100}. The Night vision skill makes this better.`;

export function readPlayerAttributeInspector() {
    const stats = character.getStats();
    const full = character.getFullStats();
    const base = character.getBaseStats();
    const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
    const number = value => value == null ? 'Unavailable' : String(Number(value.toFixed(value !== 0 && Math.abs(value) < .01 ? 6 : 3)));
    const format = (value, unit, key) => {
        if(value == null) return 'Unavailable';
        if(PERCENT_ATTRIBUTES.has(key)) return formatPercent(value, 3);
        if(unit === '×') return formatMultiplier(value, 3);
        return formatGlance(value, unit);
    };
    const sourcesFor = (flat, multiplier, key, includeFlat = true) => {
        const sources = [];
        if(feltInFights(key)) for(const [category, label] of Object.entries(playerAttributeSourceLabels)) {
            const additive = includeFlat ? finite(flat?.[category]?.[key]) : null;
            const factor = finite(multiplier?.[category]?.[key]);
            if((additive != null && additive !== 0) || (factor != null && factor !== 1)) {
                sources.push({label, flat:additive ?? 0, multiplier:factor ?? 1});
            }
        }
        return sources;
    };
    // Native attack getters probe Persistence only at zero stamina. Avoid their lazy
    // progress initialization on an exceptional player whose entry is not yet present.
    const levelable = character.getLevelableComponent();
    const persistence = levelable.skill_progress?.Persistence;
    const canReadEffectiveAttack = full.stamina !== 0 || !!persistence;
    const exhaustion = full.stamina === 0
        ? 0.5 + skills.Persistence.get_level_bonus((persistence?.current_level ?? 0) + (levelable.bonus_skill_levels?.full?.Persistence ?? 0))
        : 1;
    const hasShield = character.hasShield();
    const shield = hasShield ? character.getEquipment()['off-hand'] : null;
    const formulaNotes = {
        attack_power:'Strength / 10 × weapon power (or unarmed base power), then attack-power multipliers and the stamina condition.',
        attack_speed:'Attack rate × the current stamina condition, in attacks per second.',
        attack_points:'Attack rating, not a hit percentage. Native pre-multiplier total derives from dexterity, square root of intuition and Combat skill, plus the native base. Target-specific hit chance belongs to the selected combat matchup.',
        evasion_points:'Evasion rating, not a dodge percentage. It is agility times the square root of intuition, the number each blow is rolled against. The Evasion skill, light, stance, ground and gear do not change it. A shield replaces dodging with blocking.',
        block_chance:'Native base plus configured block chance and Shield blocking skill, followed by applicable multipliers. Requires an equipped shield; this is not evasion chance.',
        block_strength:'Equipped shield base strength multiplied by applicable native block-strength factors. The raw block_strength model field is not the shield damage limit.',
        stamina_efficiency:'Native stamina costs are divided by this factor. ×2 means half the base stamina cost, not a 200% cost reduction.',
        unarmed_power:'Base power used in the unarmed strength-scaling formula. This is not an additive bonus to every equipped weapon.',
        attack_count:'Number of damage hits rolled per native attack, not the number of enemies selected by a stance.',
        crit_rate:'Native chance that a combat attack is critical.',
        ...GEAR_DIMENSION_NOTES,
        crit_multiplier:'Damage multiplier applied when the native critical roll succeeds.',
        cold_tolerance:'Temperature difference added to the cold threshold comparison. This is a Celsius difference, not an absolute temperature.',
    };
    const referenceNotes = {
        magic:'No magic-based attack or ability uses this value here.',
        armor_penetration:'Each point bypasses one point of nonnegative flat armor on a landed hit, up to the target’s armor. Shields, guard modifiers, minimum damage and percent resistance still apply.',
        mana_efficiency:'No active mana-cost reduction is available here.',
        heat_tolerance:'No active heat protection is available here.',
    };
    const rows = playerAttributeDefinitions.map(([id,label,group,unit]) => {
        const mutable = ['health','stamina','mana'].includes(id);
        const specialFormula = ['attack_power','attack_points','evasion_points','block_chance'].includes(id);
        let value = finite(full[id]);
        let baseValue = mutable ? null : finite(base[id]);
        let preMultiplier = mutable ? null : finite(stats.total_flat?.[id]);
        let totalMultiplier = mutable ? null : finite(stats.total_multiplier?.[id]);
        let sources = mutable ? [] : [...sourcesFor(stats.flat, stats.multiplier, id, !specialFormula), ...affixSourceRows(character.getEquipment(), id)];
        let calculation = formulaNotes[id] || 'Additive bonuses combine before multiplicative factors.';
        let status = 'active';
        let note = '';
        if(mutable) calculation = 'Current balance, rather than a value reconstructed from base and modifiers.';
        if(id === 'attack_power' || id === 'attack_speed') {
            value = finite(canReadEffectiveAttack
                ? (id === 'attack_power' ? character.getAttackPower() : character.getAttackSpeed())
                : full[id] * exhaustion);
            if(exhaustion !== 1) sources.push({label:'Current stamina condition',flat:0,multiplier:exhaustion});
        }
        if(id === 'damage_taken' && value != null && value < DAMAGE_TAKEN_FLOOR) {
            sources.push({label:'Default floor',flat:0,multiplier:DAMAGE_TAKEN_FLOOR / value});
            value = DAMAGE_TAKEN_FLOOR;
        }
        if(id === 'toughness') {
            const worn = Object.values(character.getEquipment()).filter(item => item?.getWearProfile?.());
            sources = [];
            for(const item of worn) for(const part of item.getWearProfile().parts) {
                sources.push({label:`${displayItemName(item)}: ${part.material} ${part.slot} (${part.source})`,flat:part.toughness,multiplier:1});
            }
            value = worn.length ? finite(worn.reduce((sum,item) => sum + item.getWearProfile().toughness,0) / worn.length) : null;
            baseValue = preMultiplier = value;
            totalMultiplier = 1;
            if(!worn.length) { status = 'unavailable'; note = 'Material toughness is unavailable for your equipped gear.'; }
            else note = `Wear per landed hit ×${worn.map(item => `${displayItemName(item)} ${item.getWearScale()}`).join(', ')}. Only applies when equipment durability is enabled.`;
        }
        if(id === 'block_strength') {
            if(hasShield) {
                value = finite(character.getBlockStrength());
                baseValue = finite(shield.getShieldStrength());
                preMultiplier = baseValue;
                totalMultiplier = shield.tags?.ignore_skill ? 1 : finite(stats.total_multiplier?.block_strength) ?? 1;
                sources = shield.tags?.ignore_skill ? [] : sourcesFor(null,stats.multiplier,id,false);
                if(shield.tags?.ignore_skill) note = 'This shield ignores skill-based block-strength factors.';
            } else {
                value = baseValue = preMultiplier = totalMultiplier = null;
                sources = [];
                status = 'unavailable';
                note = 'Equip a shield to use shield blocking.';
            }
        }
        if(id === 'block_chance' && !hasShield) {
            status = 'conditional';
            note = 'Equip a shield to use shield blocking.';
        }
        if(id.includes('regeneration')) {
            calculation = id.endsWith('_percent')
                ? 'Percentage of the corresponding maximum resource per native recovery tick, using the native UI /s convention. Separate from flat recovery.'
                : 'Flat resource change per native recovery tick, using the native UI /s convention. Separate from percentage-of-maximum recovery.';
            note = 'Recovery can differ during special activities.';
        }
        if(id === 'health_loss_flat') {
            calculation = 'Signed flat health-loss component. Negative values represent health loss in the native tick. This is not a combined net recovery rate.';
        }
        if(id === 'health_loss_percent') {
            status = 'reference';
            note = 'This component is shown separately; it cannot reliably be combined into an overall recovery rate here.';
            calculation = 'Raw percentage-of-maximum health-loss component. Its sign must not be inferred from the flat-loss convention.';
        }
        if(group === 'mana') note = `${note}${note ? ' ' : ''}Mana recovery is tracked, but a usable mana-spending ability is not established here.`;
        const dark = id === 'attack_points' ? finite(stats.multiplier?.light_level?.[id]) ?? 1 : 1;
        if(dark !== 1) note = darkWords(dark);
        if(referenceNotes[id]) { status = id === 'armor_penetration' ? 'active' : 'reference'; note = referenceNotes[id]; }
        return {id,label,group,unit,value,formatted:id === 'block_strength' && !hasShield ? 'No shield' : format(value,unit,id),
            base:baseValue,baseFormatted:baseValue == null ? (mutable ? 'Current balance' : 'Unavailable') : format(baseValue,unit,id),
            preMultiplier,totalMultiplier,sources,description:ATTRIBUTE_DESCRIPTIONS[id],calculation,availability:{status,note},
            hasModifiers:sources.some(source => source.flat !== 0 || source.multiplier !== 1)};
    });
    const xp = character.getXPBonuses();
    const totals = character.getTotalXPMultipliers();
    for(const [key,label] of [['all','Global personal XP factor'],['hero','Hero XP factor'],['all_skill','Skill-wide XP factor']]) {
        const value = finite(key === 'hero' ? character.getMainXPGain() : key === 'all_skill' ? character.getSkillsOveralXPGain() : totals.all);
        const sources = sourcesFor(null,xp.multiplier,key,false);
        if(key !== 'all' && finite(totals.all) != null && totals.all !== 1) sources.push({label:'Global personal XP factor',flat:0,multiplier:totals.all});
        if(key === 'hero' && finite(character.xp_multiplier) != null && character.xp_multiplier !== 1) sources.push({label:'Personal hero XP factor',flat:0,multiplier:character.xp_multiplier});
        rows.push({id:`xp_${key}`,label,group:'learning',unit:'×',value,formatted:format(value,'×'),
            base:1,baseFormatted:'×1',preMultiplier:1,totalMultiplier:value,sources,
            description:ATTRIBUTE_DESCRIPTIONS[`xp_${key}`],calculation:'The personal global factor combines with the factors listed below.',
            availability:{status:'active',note:'The activity and its bonuses can change the experience you actually receive.'},
            hasModifiers:sources.some(source => source.flat !== 0 || source.multiplier !== 1)});
    }
    return {rows};
}

/**
 * creates full breakdown for provided stat
 * @param {} stat 
 * @returns 
 */
function create_stat_breakdown(stat) {
    const stats = character.getStats();
    const base_stats = character.getBaseStats();
    const equipment = character.getEquipment();

    let html_string = "";

    if(stat === "attack_power") {
        html_string += 
        `<br>Breakdown:
        <br>Base value (weapon * str/10): ${Math.round(100 * stats.total_flat.attack_power)/100}`;
    } else if (stat === "attack_points"){
        html_string += 
        `<br>Breakdown:
        <br>Base value: ${Math.round(100* stats.total_flat.attack_points)/100}`;
    } else if(stat === "defensive_points"){
        if(equipment["off-hand"] != null && equipment["off-hand"].offhand_type === "shield") {
            stat = "block_chance";
        } else {
            stat = "evasion_points";
        }
        html_string += 
            `<br>Breakdown:
            <br>Base value: ${Math.round(100 * stats.total_flat[stat])/100}`;
    } else {
       html_string += 
        `<br>Breakdown:
        <br>Base value: ${Math.round(100*base_stats[stat])/100}`;
    }

    Object.keys(stats.flat).forEach(stat_type => {
        if(stats.flat[stat_type][stat] && stats.flat[stat_type][stat] !== 0) {
            const sign = stats.flat[stat_type][stat]>=0?"+":"";
            html_string +=  `<br>${capitalize_first_letter(stat_type.replace("_"," "))}: ${sign}${Math.round(100*stats.flat[stat_type][stat])/100}`;
        }
    });

    Object.keys(stats.multiplier).forEach(stat_type => {
        if(feltInFights(stat) && stats.multiplier[stat_type][stat] && stats.multiplier[stat_type][stat] !== 1) {
            html_string +=  `<br>${stat_type === 'light_level' ? darkWords(stats.multiplier[stat_type][stat]) : `${capitalize_first_letter(stat_type.replace("_"," "))}: ×${Math.round(100*stats.multiplier[stat_type][stat])/100}`}`;
        }
    });

    return html_string;
}

/**
 * creates full breakdown for provided bonus category (skill id, skill category, all, all skill, hero)
 * @param {String} bonus xp category 
 * @param {*} include_multipliers 
 * @returns 
 */
function create_xp_bonus_breakdown(bonus, include_multipliers) {
    let html_string = "";
    let xp_bonus_value = 1;

    if(include_multipliers) {
        if(bonus !== "all") {
            if(bonus !== "all_skill" && bonus !== "hero") {
                xp_bonus_value = character.getSkillXPGainBonus(bonus);
            } else {
                xp_bonus_value *= (character.getTotalXPMultipliers().all || 1);
            }
        }
    }

    html_string += `<br>Breakdown:
        <br>Base value: ${Math.round(100*xp_bonus_value)/100}`;
    
    const xp_bonuses = character.getXPBonuses();
    Object.keys(xp_bonuses.multiplier).forEach(bonus_type => {
        if(xp_bonuses.multiplier[bonus_type]?.[bonus] && xp_bonuses.multiplier[bonus_type]?.[bonus] !== 1) {
            html_string +=  `<br>${capitalize_first_letter(bonus_type.replace("_"," "))}: ×${Math.round(100*xp_bonuses.multiplier[bonus_type][bonus])/100}`;
        }
    });

    return html_string;
}

function displayedEffects() {return Object.fromEntries(Object.entries({...active_effects,...character.getSimulationEffects()}).filter(([,e])=>e.duration==null||e.duration>0));}
function update_displayed_effects() {
    if(deferSimulationRender(update_displayed_effects, () => update_displayed_effects(...arguments))) return;
    const effects = displayedEffects();
    let buffCount = Object.values(effects).reduce((total, effect) => {
        if (effect.tags?.buff) {
            total.buffs++;
            total.lowestBuff = Math.min(effect.duration, total.lowestBuff);
        }
        else {
            total.debuffs++;
            total.lowestDebuff = Math.min(effect.duration, total.lowestDebuff);
        }
        return total;
    }, { buffs: 0, debuffs: 0, lowestBuff: Infinity, lowestDebuff: Infinity });

    let displayText = "";
    if (buffCount.buffs > 0) {
        displayText += `<b class="comparison_better">${buffCount.buffs} buff${buffCount.buffs > 1 ? "s" : ""} (${format_time({time: {minutes: buffCount.lowestBuff}})})</b> `;
    }
    if (buffCount.debuffs > 0) {
        displayText += `<b class="comparison_worse">${buffCount.debuffs} debuff${buffCount.debuffs > 1 ? "s" : ""} (${format_time({time: {minutes: buffCount.lowestDebuff}})})</b> `;
    }
    if (!displayText) {
        displayText = "No active effects";
    }

    set_HTML(active_effect_count, displayText);
    clear_HTML_content(active_effects_tooltip);
    effect_divs = {};
    if(!Object.keys(effects).length) set_HTML(active_effects_tooltip, 'No active effects');
    for(const [key,effect] of Object.entries(effects)) {
        effect_divs[key] = create_effect_tooltip({effect_name:effect.name,duration:effect.duration,add_bonus:true,descriptor:effect});
        effect_divs[key].dataset.effectId = key;
        active_effects_tooltip.appendChild(effect_divs[key]);
    }
    update_displayed_effect_durations();
}
function update_displayed_effect_durations() {
    if(deferSimulationRender(update_displayed_effect_durations, () => update_displayed_effect_durations(...arguments))) return;
    const effects = displayedEffects();
    if(Object.keys(effects).some(key=>!effect_divs[key])) {update_displayed_effects();return;}
    for(const [key,row] of Object.entries(effect_divs)) {
        const effect = effects[key];
        if(!effect || effect.duration === 0) {row.remove();delete effect_divs[key];}
        else row.querySelector(".active_effect_duration").innerText = effect.duration == null ? "Until resolved" : format_time({time:{minutes:effect.duration}}); // same rounding as when the row is first drawn (UIC102)
    }
    active_effect_count.innerText = Object.keys(effects).length;
    if(!Object.keys(effects).length && !active_effects_tooltip.textContent) set_HTML(active_effects_tooltip,'No active effects');
}

function update_displayed_time() {
    if(deferSimulationRender(update_displayed_time, () => update_displayed_time(...arguments))) return;
    let time_of_the_day = current_game_time.getTimeOfDaySimple();

    //color coding like it used to be done with icon?

    set_HTML(time_field, current_game_time.toString() + ", <b>" + time_of_the_day + "</b>");
    refreshWalkLabels(document.querySelectorAll('[data-walk-base]'), {now: current_game_time, format: walk_minutes}); if(skill_list) renderRecentLearning(skill_list, character.getLevelableComponent(), learning_readers);
}

function update_displayed_temperature(optionalWeather = {}) {
    if(deferSimulationRender(update_displayed_temperature, () => update_displayed_temperature(...arguments))) return;
    const localWords = readLocalWeatherWords();
    if (localWords !== null) {
        clear_HTML_content(weather_field);
        weather_field.textContent = localWords;
        delete weather_field.dataset.temperatureC;
        weather_field.title = 'Display only; local climate proposals do not change weather effects.';
        return;
    }
    weather_field.removeAttribute('title');
    const temperature = get_current_temperature_smoothed() + (optionalWeather.temperatureOffset || 0);
    let displayed_temperature = Math.round(10*(game_options.use_uncivilised_temperature_scale?celsius_to_fahrenheit(temperature):temperature))/10;
    let html_content;
    const temperature_unit = game_options.use_uncivilised_temperature_scale?"°F":"°C";
    // UIL8 public native weather read model, including the actual optional weather offset.
    Object.assign(weather_field.dataset, {temperatureC:String(temperature), coldTolerance:String(character.getColdTolerance()), coldThreshold:String(cold_status_temperatures[0]), temperatureLabel:`${displayed_temperature.toFixed(1)} ${temperature_unit}`});

    //whether temperature is low enough to give any cold effect
    const is_cold = temperature < (cold_status_temperatures[0]-character.getColdTolerance())?true:false;
    let temperature_class = "normal_temperature";
    if(is_cold) {
        temperature_class = "cold_temperature";
    }

    displayed_temperature = displayed_temperature.toString();
    if(!displayed_temperature.includes(".")) {
        //checks if there's a decimal, adds a trailing zero if not
        displayed_temperature += ".0";
    }

    clear_HTML_content(weather_field);

    if(current_location.is_under_roof) {
        html_content = displayed_temperature + temperature_unit;
    } else {
        if(is_raining()) {
            if(temperature > 0) {
                //rain/clouds
                html_content = `<span class="material-icons icon">cloud</span><span class="${temperature_class}">` + displayed_temperature + temperature_unit+"</span>";
            } else {
                //snow
                html_content =  `<span class="material-icons icon">ac_unit</span><span class="${temperature_class}">` + displayed_temperature + temperature_unit+"</span>";
            }
        } else {
            //normal weather, no icon
            html_content =  `<span class="${temperature_class}">` + displayed_temperature + temperature_unit+"</span>";
        }
    }

    insert_HTML(weather_field, html_content);

    if(optionalWeather.active && optionalWeather.remaining != null) {
        const summary = document.createElement('span');
        summary.dataset.weatherConsequence = '';
        // Disabled weather has zero offset and no weather multiplier; only show when enabled.
        if(optionalWeather.enabled) {
            summary.textContent = ` · ${optionalWeather.weatherLabel} · ${Math.ceil(optionalWeather.remaining)}m · Weather XP ×${optionalWeather.weatherEfficiency}`;
            summary.title = current_location.is_under_roof ? 'Sheltered: outdoor weather consequences do not apply.' : `Outdoor temperature offset ${optionalWeather.temperatureOffset >= 0 ? '+' : ''}${optionalWeather.temperatureOffset}°C. Rain can cause Wet.`;
            weather_field.append(summary);
        }
    }
    weather_field.appendChild(create_temperature_tooltip());
}

function create_temperature_tooltip() {
    const tooltip = document.createElement("div");
    
    const cold_tolerance = character.getColdTolerance();

    tooltip.id = "temperature_tooltip";
    clear_HTML_content(tooltip);
    let html_content = "";
    if(!game_options.use_uncivilised_temperature_scale) {
        html_content = `Lowest tolerable temperature: <strong>${Math.round(10*(lowest_tolerable_temperature - cold_tolerance))/10}</strong>`;
        html_content += `<br>(<strong>${lowest_tolerable_temperature}</strong> base minus <strong>${Math.round(10*cold_tolerance)/10}</strong> cold protection)<br>`;
        html_content += create_stat_breakdown("cold_tolerance");
    } else {
        html_content = `Lowest tolerable temperature: <strong>${Math.round(10*(celsius_to_fahrenheit(lowest_tolerable_temperature - cold_tolerance)))/10}</strong>`;
        html_content += `<br>(<strong>${Math.round(10*celsius_to_fahrenheit(lowest_tolerable_temperature))/10}</strong> base minus <strong>${Math.round(10*celsius_to_fahrenheit(cold_tolerance)-320)/10}</strong> cold protection)<br>`;
        html_content += create_stat_breakdown("cold_tolerance");
        html_content += `<br>Scale conversion: x1.8`;
    }

    insert_HTML(tooltip, html_content);

    return tooltip;
}

/** 
 * formats money to a nice string in form x..x G xx S xx C (gold/silver/copper) 
 * @param {Number} num value to be formatted
 * @param {Boolean} round if the value should be rounded a bit
 */
function format_money(num) {
    const local=localMoneyLabel(num,currentWorldId());if(local!==null)return local;
    if(!denominationsKnown())return `${num} coins`;
    if(!num)return 'nothing';
    // The denominations come from number_format.js, so text copies (formatMoneyText) match this purse (UIC102).
    const coin={G:'coin_gold',S:'coin_silver',C:'coin_copper',W:'coin_wood'},word={G:'gold',S:'silver',C:'copper',W:'wooden'};
    return (num < 0 ? '-' : '') + moneyParts(num).map(([amount, unit]) => `${amount}<span class="coin ${coin[unit]}" title="${word[unit]} coins">${unit}</span>`).join(' ');
}

function update_displayed_character_xp(did_level = false) {
    if(deferSimulationRender(update_displayed_character_xp, () => update_displayed_character_xp(...arguments))) return;
    /*
    character_xp_div
        character_xp_bar_max
            character_xp_bar_current
        charaxter_xp_value
    */

    const levelable = character.getLevelableComponent();
    character_xp_div.children[0].children[0].style.width = `${100*levelable.current_xp/levelable.xp_to_next_lvl}%`;
    character_xp_div.children[1].innerText = formatRatio(expo({number: levelable.current_xp}), expo({number: levelable.xp_to_next_lvl}), "xp");
    mark_vital_meter(character_xp_div, {label: "Experience to the next level", value: levelable.current_xp, max: levelable.xp_to_next_lvl, unit: "xp"});
    document.getElementById("character_vitals_level").textContent = `Lv ${levelable.current_level}`;

    if(did_level) {
        character_level_div.innerText = `Level: ${levelable.current_level}`;
        update_displayed_health();
    }
}

function update_displayed_xp_bonuses() {
    if(deferSimulationRender(update_displayed_xp_bonuses, () => update_displayed_xp_bonuses(...arguments))) return;
    update_xp_bar_tooltip();
}

function update_displayed_stamina_efficiency() {
    if(deferSimulationRender(update_displayed_stamina_efficiency, () => update_displayed_stamina_efficiency(...arguments))) return;
    update_stamina_bar_tooltip();
}

/**
 * updates displayed reputation, only showing regions where value is > 0
 */
function update_displayed_reputation() {
    clear_HTML_content(data_entry_divs.reputation);

    Object.keys(character.reputation).forEach(reputation_region => {
        if(character.reputation[reputation_region] > 0) {
            const rep_div = document.createElement("div");
            const rep_name_span = document.createElement("span");
            const rep_value_span = document.createElement("span");
            rep_div.classList.add("data_entry");
            rep_name_span.classList.add("data_entry_name");
            rep_value_span.classList.add("data_entry_value");

            clear_HTML_content(rep_name_span);
            clear_HTML_content(rep_value_span);

            insert_HTML(rep_name_span, capitalize_first_letter(reputation_region) + " reputation");
            const rank = rankOf(reputation_region, character.reputation[reputation_region]);
            insert_HTML(rep_value_span, `${rank.name} (${character.reputation[reputation_region]})`);
            rep_div.title = `${rank.feeling} ${rank.next ? `Next: ${rank.next.name} at ${rank.next.at}.` : "Highest rank."}`;

            rep_div.appendChild(rep_name_span);
            rep_div.appendChild(rep_value_span);

            data_entry_divs.reputation.appendChild(rep_div);
            const rep_feeling = document.createElement("div");
            rep_feeling.classList.add("data_entry_feeling");
            rep_feeling.textContent = rank.feeling;
            data_entry_divs.reputation.appendChild(rep_feeling);
        }
    });
}

function update_displayed_item_log() {
    if(deferSimulationRender(update_displayed_item_log, () => update_displayed_item_log(...arguments))) return;

    let html_content = "<table id='item_log_table'><tr><th>Item</th><th>Best</th><th>Total</th><th>Known bestiary sources</th></tr>";

    Object.values(item_log.items).forEach(item => {
        if(!item_templates[item.id] || item_templates[item.id].components) {
            return;
            /*
            skip stuff with components 
                bundling things with same name but different composition seems like a bad approach,
                and so does keeping each combination separate since it would potentially create way too many options
            */
        }

        const name = item_templates[item.id]?nativeItemView(item_templates[item.id]).name:item.id;

        html_content += `<tr><td>${name}</td ><td>`;

        if(item.quality_highest > 0 && item_templates[item.id].use_quality) {
            const highest_rarity = getItemRarity(item.quality_highest);
            const color = rarity_color(highest_rarity);
            const outline_class = select_outline_class(color);
            //html_content += `${item.quality_lowest}-${item.quality_highest}%`;
            html_content += `<span class="${outline_class}" data-rarity="${highest_rarity}" style="color: ${color}">${item.quality_highest}%</span>`; 
            //skip the lowest and show just the highest, seems better for display purposes?
        }

        const sources = knownBestiarySources(item.id, {knownItems: item_log.items, kills: enemy_killcount, enemies: enemy_templates});
        html_content += `</td><td>${item.number < 1e6? item.number : expo({number: item.number, precision: 2, treshold: 6})}</td><td>${sources.join(", ")}</td></tr>`;
        //html_content += `</td><td>${item.number}</td>${create_item_tooltip(item_templates[item.id]).outerHTML}</tr>`;
    });

    html_content += "</table>";

    // An unchanged log keeps its nodes; a change rebuilds the same markup as before.
    const log_div = items_list;
    if(log_div.__item_log_html === html_content && log_div.childNodes.length === 2 && log_div.lastChild === log_div.__item_log_table) return;
    set_HTML(log_div,`<div id='item_log_header'>Item log</div>`)
    insert_HTML(log_div, html_content);
    log_div.__item_log_html = html_content;
    log_div.__item_log_table = log_div.lastChild;
}


/**
 * 
 * @param {String} npc_id 
 * @param {Object} textlines that still belong to the dialogue, but are to be displayed alone for some reason (i.e. because they are from dialogue branching)
 * @param {String} branching_textline - the key of textline that created a dialogue branch, ignored if textlines is not passed
 */
function update_displayed_dialogue({npc_id, interactable_id, textlines, branching_textline}) {
    // Native dialogue actions return directly to the conversation. Their
    // consumed result screen must not become its next Back destination.
    if(centerModes().mode==='action')centerModes().close('action');
    const target_id = npc_id || interactable_id;
    const target = npc_id ? NPCRegistry.get(npc_id) : interactableRegistry.get(interactable_id);
    // Topic lines shown alone sit on top of the talk, so Back returns to the person, not the place.
    centerModes().open('dialogue', () => window.end_dialogue(), textlines ? capitalize_first_letter(target.getName({is_mofu_mofu_enabled: global_flags.is_mofu_mofu_enabled})) : undefined);
    const dialogue = target.getDialogueComponent();
    
    clear_action_div();
    const dialogue_name_div = document.createElement("div");
    insert_HTML(dialogue_name_div, capitalize_first_letter(target.getName({is_mofu_mofu_enabled: global_flags.is_mofu_mofu_enabled})));
    dialogue_name_div.id = "dialogue_name_div";
    action_div.appendChild(dialogue_name_div);

    const dialogue_answer_div = document.createElement("div");
    dialogue_answer_div.id = "dialogue_answer_div";
    action_div.appendChild(dialogue_answer_div);
    if(!textlines) {
        //no textlines specified => show all available + trade option (if npc and a trader)
        Object.keys(dialogue.textlines).forEach(key => { //add buttons for textlines
            if(dialogue.textlines[key].canBeDisplayed(get_context()) && !dialogue.textlines[key].is_branch_only) { 
                //do only if text_line is not unavailable and not a branch
                if(dialogue.textlines[key].required_flags) {
                    if(dialogue.textlines[key].required_flags.yes && !Array.isArray(dialogue.textlines[key].required_flags.yes) || dialogue.textlines[key].required_flags.no && !Array.isArray(dialogue.textlines[key].required_flags.no)) {
                        console.error(`Textline "${key}" in dialogue with "${target_id}" (${target.tags.npc?"npc":"interactable"}) has required flag passed as a single value but it should be an array!`)
                    }
                    if(dialogue.textlines[key].required_flags.yes) {
                        for(let i = 0; i < dialogue.textlines[key].required_flags.yes.length; i++) {
                            
                            if(!global_flags[dialogue.textlines[key].required_flags.yes[i]]) {
                                return;
                            }
                        }
                    }
                    if(dialogue.textlines[key].required_flags.no) {
                        for(let i = 0; i < dialogue.textlines[key].required_flags.no.length; i++) {
                            if(global_flags[dialogue.textlines[key].required_flags.no[i]]) {
                                return;
                            }
                        }
                    }
                }
                
                const textline_div = document.createElement("div");
                insert_HTML(textline_div, `"${translate(dialogue.textlines[key].name)}"`);
                textline_div.classList.add("dialogue_textline");
                textline_div.setAttribute("data-textline", key);
                textline_div.setAttribute("onclick", `start_textline(this.getAttribute('data-textline'))`);
                action_div.appendChild(textline_div);
            }
        });

        Object.keys(dialogue.actions).forEach(key => { //add buttons for actions
            if(dialogue.actions[key].canBeDisplayed(get_context())) { 
                const order=npc_id===FARM_ORDER.giver ? current_farm_order(key) : null;
                const dialogue_action_div = document.createElement(order?"button":"div");
                if(order){
                    dialogue_action_div.type="button";
                    dialogue_action_div.dataset.farmDelivery=key;
                    show_farm_delivery(dialogue_action_div,order);
                } else insert_HTML(dialogue_action_div, `${translate(dialogue.actions[key].starting_text)}`);
                dialogue_action_div.classList.add("dialogue_textline");
                dialogue_action_div.setAttribute("data-location_action", key);
                dialogue_action_div.setAttribute("onclick", `start_game_action(this.getAttribute('data-location_action'), event)`);
                action_div.appendChild(dialogue_action_div);
                
            }
        });

        if(target.tags.trader) {
            const trader = target.getTraderComponent();
            if(trader.canBeDisplayed(get_context())) {
                const trade_div = document.createElement("div");
                insert_HTML(trade_div, `<i class="material-icons">storefront</i>  ` + trader.trade_from_dialogue_text);
                trade_div.classList.add("dialogue_trade")
                trade_div.setAttribute("data-trader", target_id);
                trade_div.setAttribute("onclick", "startTrade(this.getAttribute('data-trader'))")
                action_div.appendChild(trade_div);
            }
        }

        const end_dialogue_div = document.createElement("div");

        insert_HTML(end_dialogue_div, "<i class='material-icons'>arrow_back</i> " + dialogue.ending_text);
        end_dialogue_div.classList.add("end_dialogue_button");
        end_dialogue_div.setAttribute("onclick", "end_dialogue()");

        action_div.appendChild(end_dialogue_div);
        if(npc_id)mountTalkView({actionDiv: action_div, npcId: npc_id, name: capitalize_first_letter(target.getName({is_mofu_mofu_enabled: global_flags.is_mofu_mofu_enabled})), place: current_location?.name, dialogue, translate, choose: key => window.start_textline(key)});
        // Keep the native action and its eligibility. Only move the current
        // handover beside the answer, ahead of topics and recalled history.
        const handover=action_div.querySelector('[data-farm-delivery]');
        if(handover)action_div.querySelector('.talk-answer')?.after(handover);
    } else {
        //textlines are passed, use only them instead of all the dialogue has (minus branches)
        for(let i = 0; i < textlines.length; i++) {
            const key = textlines[i];
            //get key from passed array, read relevant entry from dialogue
            if(dialogue.textlines[key].canBeDisplayed(get_context())) { //do only if text_line is not unavailable
                if(dialogue.textlines[key].required_flags) {
                    if(dialogue.textlines[key].required_flags.yes && !Array.isArray(dialogue.textlines[key].required_flags.yes) || dialogue.textlines[key].required_flags.no && !Array.isArray(dialogue.textlines[key].required_flags.no)) {
                        console.error(`Textline "${key}" in dialogue with "${target_id}" (${target.tags.npc?"npc":"interactable"}) has required flag passed as a single value but it should be an array!`)
                    }
                    if(dialogue.textlines[key].required_flags.yes) {
                        for(let i = 0; i < dialogue.textlines[key].required_flags.yes.length; i++) {
                            
                            if(!global_flags[dialogue.textlines[key].required_flags.yes[i]]) {
                                return;
                            }
                        }
                    }
                    if(dialogue.textlines[key].required_flags.no) {
                        for(let i = 0; i < dialogue.textlines[key].required_flags.no.length; i++) {
                            if(global_flags[dialogue.textlines[key].required_flags.no[i]]) {
                                return;
                            }
                        }
                    }
                }
                
                const textline_div = document.createElement("div");
                insert_HTML(textline_div, `"${translate(dialogue.textlines[key].name)}"`);
                textline_div.classList.add("dialogue_textline");
                textline_div.setAttribute("data-textline", key);
                textline_div.setAttribute("onclick", `start_textline(this.getAttribute('data-textline'), "${branching_textline}")`); //additional param compared to when there's no textlines passed
                action_div.appendChild(textline_div);
            }
        }

        const backstep_dialogue_div = document.createElement("div");

        insert_HTML(backstep_dialogue_div, "<i class='material-icons'>arrow_back</i> " + default_dialogue_return_text);
        backstep_dialogue_div.classList.add("backstep_dialogue_button");
        backstep_dialogue_div.setAttribute("onclick", `remove_from_content_stack("${content_stack_removal_options.TOP}")`);

        dialogue_div_to_talkable.set(backstep_dialogue_div, target);

        action_div.appendChild(backstep_dialogue_div);
    }

}

function update_displayed_textline_answer({text, is_description}) {
    text = translate(text);

    //a very stupid easter egg that totally won't be annoying - 1% chance to have a random word in dialogue replaced with "rat" if your hero's name contains that word
    if(character.isRat()) {
        if(Math.random() <= 1) {
            const words = text.split(" ");
            const index = Math.floor(words.length * Math.random());
            if(words[index].length === 3) {
                words[index] === "rat";
            } else if(words[index].length > 3){
                let index_to_cut = 0;
                if(words[index][0] === words[index][0].toUpperCase()) {
                    index_to_cut = 1;
                }
                words[index] = words[index].slice(0, index_to_cut) + "rat" + words[index].slice(index_to_cut + 3);
            }

            text = words.join(" ");
        }
    }
    
    if(is_description) {
        document.getElementById("dialogue_answer_div").innerText = plainAnswer(text);
        document.getElementById("dialogue_answer_div").classList.remove("italic");
    } else {
        document.getElementById("dialogue_answer_div").innerText = plainAnswer(text);
        document.getElementById("dialogue_answer_div").classList.add("italic");
    }
}

function exit_displayed_trade() {
    centerModes().close('trade');
}

function start_activity_display(current_activity) {
    centerModes().open('activity', () => document.getElementById('action_end_div')?.click());
    const base_activity = activities[current_activity.activity_name];
    const is_job = base_activity.type === "JOB";

    clear_action_div();
    const action_status_div = document.createElement("div");
    action_status_div.innerText = base_activity.action_text;
    action_status_div.id = "action_status_div";

    const action_xp_div = document.createElement("div");
    action_xp_div.id = "action_xp_div";
    if (!base_activity.base_skills_names) {
        console.warn(`Activity "${current_activity.activity_name}" has no skills assigned!`);
    }

    const action_end_div = document.createElement("div");
    action_end_div.setAttribute("onclick", "end_activity()");
    action_end_div.id = "action_end_div"; notePractice(current_activity.activity_name, base_activity.base_skills_names, action_end_div, learning_readers.now());

    const action_end_text = document.createElement("div");
    action_end_text.innerText = `Stop ${activityWords(current_activity.activity_name)}`;
    action_end_text.id = "action_end_text"; const stop_outcome = stopOutcome(base_activity.type, current_activity.gathering_time_needed || current_activity.working_period); if(stop_outcome) { action_end_div.title = stop_outcome; action_end_text.append(Object.assign(document.createElement("span"), {className: "stop_outcome", textContent: stop_outcome})); }

    action_end_div.appendChild(action_end_text);

    if(is_job) {
        const action_end_earnings = document.createElement("div");        
        action_end_earnings.innerText = `(pay accrued on stopping: ${format_money(0)})`;
        action_end_earnings.id = "action_end_earnings";

        action_end_div.appendChild(action_end_earnings);
    }

    const activityDetails = document.createDocumentFragment();
    activityDetails.append(action_xp_div);
    if (['meditating','patrolling'].includes(current_activity.id) && get_context().villagePatrol) {
        const watchcraft = document.createElement('div');
        watchcraft.id = 'village_watchcraft_activity';
        watchcraft.hidden = true;
        activityDetails.append(watchcraft);
    }
    action_div.replaceChildren(action_status_div, activityDetails);

    if(current_activity.gathering_time_needed != 1) {
        const action_progress_bar_max = document.createElement("div");
        const action_progress_bar = document.createElement("div");
        action_progress_bar_max.appendChild(action_progress_bar);
        action_progress_bar.id = "gathering_progress_bar";
        set_bar_fraction(action_progress_bar, current_activity.gathering_time/current_activity.gathering_time_needed);
        action_progress_bar_max.id = "gathering_progress_bar_max";
        action_div.appendChild(action_progress_bar_max);
        if (current_activity.gained_resources) {
            action_progress_bar_max.appendChild(create_gathering_tooltip(current_activity));
        }
    }
    
    action_div.appendChild(action_end_div);

    if(is_job) 
    {
        const time_info_div = document.createElement("div");
        time_info_div.id = "time_for_earnings_div";
        action_div.insertBefore(time_info_div, action_div.children[2]);
    }

    start_activity_animation();
    update_displayed_ongoing_activity(current_activity);
}

function updateVillageWatchcraftActivity(current_activity) {
    const line = document.getElementById('village_watchcraft_activity');
    if (!line) return;
    const patrol = get_context().villagePatrol;
    if (!patrol) return;
    if (current_activity.id === 'patrolling') {
        const base = current_activity.get_payment();
        const total = Math.max(0, base + patrol.activeBonus + patrol.teachingAdjustment);
        const pay = patrol.activeBonus
            ? `Watchcraft · Sector scanning in use · Full round: ${patrolPayText(base, patrol.activeBonus, total)}.`
            : `Full round: ${patrolPayText(base, 0)}.`;
        const text = patrol.activePathBonus?`${pay} Your path pays ${patrol.activePathBonus} extra coins.`:pay;
        if (line.textContent !== text) line.textContent = text;
        line.hidden = false;
        return;
    }
    line.hidden = !patrol.showHandoff;
    if (!patrol.showHandoff || line.firstChild) return;
    const earned = document.createElement('p');
    earned.textContent = `Watchcraft earned · Sector scanning rehearsed ${WATCHCRAFT_PRACTICE}/${WATCHCRAFT_PRACTICE}`;
    earned.setAttribute('role','status');
    const next = document.createElement('button');
    next.type = 'button';
    next.id = 'village_watchcraft_handoff';
    next.textContent = patrol.kitDue ? 'Finish rehearsal and open Patrol & custody' : 'Finish rehearsal and find work';
    next.onclick = () => {
        if (!patrol.kitDue) open_location_dropdowns.add('Find work');
        window.end_activity();
        if (patrol.kitDue) openWorkspaceModule('patrol');
        else {
            expandWorkspaceModule('local-actions');
            document.querySelector('[data-activity="patrolling"]')?.focus();
        }
    };
    line.replaceChildren(earned,next);
}

/** Has this work taught all it can? Only work with a `teaches_to` ever runs out. */
const learnedOut = work => activities[work.activity_name].base_skills_names.some(id => skills[id].getCurrentLvl() >= work.teaches_to);

function update_displayed_ongoing_activity(current_activity) {
    if(deferSimulationRender(update_displayed_ongoing_activity, () => {if(document.getElementById('action_xp_div')) update_displayed_ongoing_activity(...arguments);})) return;
    const base_activity = activities[current_activity.activity_name];

    updateVillageWatchcraftActivity(current_activity);
    if(base_activity.type === "JOB") {
        set_HTML(document.getElementById("action_end_earnings"), `(pay accrued on stopping: ${format_money(current_activity.earnings)})`);
        const time_info_div = document.getElementById("time_for_earnings_div");
        
        if(!enough_time_for_earnings(current_activity)) {
            time_info_div.innerText = `No time for another full paid round. Stopping pays accrued earnings only; ${character.name} can still learn.`;
        } else {
            time_info_div.innerText = `Full-round pay in: ${format_working_time(current_activity.gathering_time_needed - current_activity.gathering_time%current_activity.gathering_time_needed)}. Stop early: no pay for the unfinished round.`;
        }
    }

    const action_xp_div = document.getElementById("action_xp_div");
    if(!action_xp_div) {
        console.warn(`Failed to find htmlElement with id "action_xp_div" for activity "${current_activity.activity_id}"`);
        return;
    }

    const is_obj = typeof current_activity.gained_skills === "object";

    const skill_names = is_obj ? Object.keys(current_activity.gained_skills) : base_activity.base_skills_names;
    const xp_rates = is_obj ? Object.values(current_activity.gained_skills) : current_activity.skill_xp_per_tick;
    for(let i = 0; i < skill_names.length; i++) {
        if(i > 0) {
            insert_HTML(action_xp_div, "<br><br>");
        } else {
            action_xp_div.innerText = "";
        }

        const skill = skills[skill_names[i]];
        const xp_rate = xp_rates[i];
        const is_maxed = character.getTotalSkillLevel(skill.skill_id) == skill.max_level;

        if (base_activity.type !== "GATHERING") {
            action_xp_div.innerText += `Getting ${xp_rate} base xp per in-game minute to `;
        } else {
            action_xp_div.innerText += `Getting ${xp_rate} base xp per gathering cycle to `;
        }

        if (learnedOut(current_activity)) {
            action_xp_div.innerText = "There's nothing left in this basket to teach you. It still pays.";
        } else if (is_maxed) {
            action_xp_div.innerText += ` ${skill.getName()} (Maxed out!)`;
        } else {
            const percent_xp = is_maxed ? "Max" : `${Math.floor(10000 * skill.getCurrentXP() / skill.getXPToNextLvl()) / 100}%`
            const curr_xp = is_maxed ? "Max" : `${Math.floor(skill.getCurrentXP())}`;
            const needed_xp = is_maxed ? "Max" : `${Math.ceil(skill.getXPToNextLvl())}`;
            const time_needed = Math.ceil((needed_xp - curr_xp) / (xp_rate * character.getSkillXPGain(skill.skill_id))) * (current_activity.xp_given_per_working_period?current_activity.gathering_time_needed:1);

            action_xp_div.innerText += ` ${skill.getName()} (${percent_xp}  [${expo({number: curr_xp})} / ${expo({number: needed_xp})}])`;
            insert_HTML(action_xp_div, `<br>Next level in ${format_reading_time(time_needed)} (${format_time({ time: { minutes: time_needed / 60 }, long_names: true })}realtime)`);
        }
    }

    if(current_activity.gathering_time_needed != 1) {
        set_bar_fraction(document.getElementById("gathering_progress_bar"), current_activity.gathering_time/current_activity.gathering_time_needed);
    }
}

function start_game_action_display({npc_id, interactable_id, action_key}) {
    centerModes().open('action', () => document.getElementById('action_end_div')?.click());
    clear_action_div();

    let action;
    if(npc_id) {
        action = NPCRegistry.get(npc_id).getDialogueComponent().actions[action_key];
    } else if(interactable_id) {
        action = interactableRegistry.get(interactable_id).getDialogueComponent().actions[action_key];
    } else {
        action = current_location.actions[action_key];
    }
    const action_status_div = document.createElement("div");
    action_status_div.innerText = action.action_text;
    action_status_div.id = "action_status_div";
    action_div.appendChild(action_status_div);

    const action_progress_bar_max = document.createElement("div");
    const action_progress_bar = document.createElement("div");
    action_progress_bar_max.appendChild(action_progress_bar);
    action_progress_bar.id = "action_progress_bar";
    action_progress_bar.style.width = "0px";
    action_progress_bar_max.id = "action_progress_bar_max";
    action_div.appendChild(action_progress_bar_max);

    const action_end_div = document.createElement("div");
    action_end_div.setAttribute("onclick", "end_game_action()");
    action_end_div.id = "action_end_div";


    const action_end_text = document.createElement("div");
    action_end_text.innerText = `Give up for now`;
    action_end_text.id = "action_end_text";


    action_end_div.appendChild(action_end_text);
    action_div.appendChild(action_end_div);


    start_activity_animation();
}

function update_game_action_progress_bar(percent) {
    if(deferSimulationRender(update_game_action_progress_bar, () => update_game_action_progress_bar(...arguments))) return;
    set_bar_fraction(document.getElementById("action_progress_bar"), percent);
}

function set_game_action_finish_text(text) {
    document.getElementById("action_status_div").innerText = text;
}

function update_game_action_finish_button() {
    document.getElementById("action_end_div").innerText = "Finish";
}

/**
 * Pseudo-generalized function for updating displayed content
 * @param {*} param0 
 */
function fill_action_box({content_type, data}) {

    let text = '';
    if(data.special?.upstack_result_message) {
        text = data.special.upstack_result_message;
    }

    if(content_type === "dialogue") {
        update_displayed_dialogue({npc_id: data.npc_id, interactable_id: data.interactable_id});
        update_displayed_textline_answer(dialogueBoxText({message: text, reply: data.text, description: () => {
            if(!data.npc_id) return interactableRegistry.get(data.interactable_id).getDescription();
            const npc = NPCRegistry.get(data.npc_id), about = npc.getDescription();
            // A4 (2026-12-13): a trader with no lines of its own showed "text not found"; say what opens the stall.
            if(about || !npc.tags?.trader) return about && lookOf(npc.getName(), about, translate);
            return npc.getTraderAvailability().is_unlocked ? '"Have a look at the stall."' : '"Not open to you yet. Ask the elder about better gear; he decides who trades here."';
        }}));
    } else if(content_type === "dialogue_answer" || content_type === "dialogue_branch") {
        update_displayed_dialogue({npc_id: data.npc_id, interactable_id: data.interactable_id, textlines: data.textlines, branching_textline: data.branching_textline});
        if(!text) {
            text = data.text;
        }
        update_displayed_textline_answer({text});
    } else if(content_type === "action") {
        start_game_action_display({npc_id: data.npc_id, interactable_id: data.interactable_id, action_key: data.action_key});
    } else if(content_type === "activity") {
        start_activity_display(data.activity);
    } else {
        throw new Error(`Error on filling action box content: no such content type as "${content_type}"`);
    }

    //call stack addition in starting dialogues / textlines / actions / activities
    //pass proper data as param
    //do whatever is needed, like setting 'current_x' values
    //then call fill_action_box with proper data
}

function start_sleeping_display(){
    centerModes().open('sleep', () => window.end_sleeping());
    clear_action_div();

    const action_status_div = document.createElement("div");
    action_status_div.innerText = "Sleeping...";
    action_status_div.id = "action_status_div";

    const action_end_div = document.createElement("div");
    action_end_div.setAttribute("onclick", "end_sleeping()");
    action_end_div.id = "action_end_div";


    const action_end_text = document.createElement("div");
    action_end_text.innerText = `Wake up`;
    action_end_text.id = "action_end_text";

    
    action_end_div.appendChild(action_end_text);

    const sleep_note = document.createElement("div");
    sleep_note.id = "sleep_note";

    action_div.appendChild(action_status_div);
    action_status_div.after(sleep_note);
    action_div.appendChild(action_end_div);
    start_activity_animation();
}

/** How long the sleep has run, and that only Wake up ends it (sleep_watch.js). */
function show_sleep_note(text) {
    const note = document.getElementById("sleep_note");
    if(note && note.textContent !== text) note.textContent = text;
}

function start_reading_display(title) {
    centerModes().open('reading', () => window.end_reading());
    clear_action_div();

    const action_status_div = document.createElement("div");
    action_status_div.innerText = `Reading the book, ${format_reading_time(item_templates[title].getRemainingTime())} left`;
    action_status_div.id = "action_status_div";


    const action_progress_bar_max = document.createElement("div");
    const action_progress_bar = document.createElement("div");
    action_progress_bar_max.appendChild(action_progress_bar);
    action_progress_bar.id = "action_progress_bar";
    action_progress_bar.style.width = "0px";
    action_progress_bar_max.id = "action_progress_bar_max";
    action_div.appendChild(action_progress_bar_max);


    const action_end_div = document.createElement("div");
    action_end_div.setAttribute("onclick", "end_reading()");
    action_end_div.id = "action_end_div";


    const action_end_text = document.createElement("div");
    action_end_text.innerText = `Stop reading for now`;
    action_end_text.id = "action_end_text";

    action_end_div.appendChild(action_end_text);

    action_div.appendChild(action_status_div);
    const finish = bookFinishLines(book_stats[title], format_bonuses);
    if(finish.length) action_status_div.title = `Finishing it will provide: ${finish.join("; ")}`;
    action_div.appendChild(action_end_div);
    start_activity_animation({book_title: title});
}

/**
 * //creates new skill bar
 * @param {Skill} skill 
 */
function create_new_skill_bar(skill) {
    if(!nativeSkillDiscovery(skill,character)||domainRegistry.project('skill_evolution','merged',skill.skill_id)?.primary===false)return;
    if(!skill_bar_divs[skill.category]) {
        skill_bar_divs[skill.category] = {};

        const skill_category_div = document.createElement("div");
        insert_HTML(skill_category_div, `<i class="material-icons icon skill_dropdown_icon"> keyboard_double_arrow_down </i>${skill.category} skills`);
        skill_category_div.dataset.skill_category = skill.category;
        skill_category_div.classList.add("skill_category_div", "skill_category_expanded"); // UIC200: a group starts open, so the count is never of hidden rows

        //add reordering buttons
        const btn_up = document.createElement('a');
        btn_up.className = "material-icons icon";
        btn_up.style.float = 'right';
        btn_up.innerText = 'keyboard_arrow_up';
        btn_up.addEventListener("click", () => {
            let idx = skill_category_order.indexOf(skill.category);
            if (idx > 0) {
                [skill_category_order[idx], skill_category_order[idx - 1]] = [skill_category_order[idx - 1], skill_category_order[idx]];
                sort_displayed_skill_categories();
                update_skill_category_order();
            }
        });
        const btn_down = document.createElement('a');
        btn_down.className = "material-icons icon";
        btn_down.style.float = 'right';
        btn_down.innerText = 'keyboard_arrow_down';
        btn_down.addEventListener("click", () => {
            let idx = skill_category_order.indexOf(skill.category);
            if (idx < skill_category_order.length - 1) {
                [skill_category_order[idx], skill_category_order[idx + 1]] = [skill_category_order[idx + 1], skill_category_order[idx]];
                sort_displayed_skill_categories();
                update_skill_category_order();
            }
        });
        skill_category_div.appendChild(btn_up);
        skill_category_div.appendChild(btn_down);

        const skill_category_skills = document.createElement("div");
        skill_category_skills.dataset.skill_category_skills = true;
        skill_category_div.appendChild(skill_category_skills);
        
        skill_list.appendChild(skill_category_div);

        skill_category_div.addEventListener("click", (event)=>{
            if(event.target.classList.contains("skill_category_div")) {
                event.target.classList.toggle("skill_category_expanded");
            } else if(event.target.classList.contains("skill_dropdown_icon")) {
                event.target.parentNode.classList.toggle("skill_category_expanded");
            }
        })

        if(skill_category_order.indexOf(skill.category) == -1) {
            skill_category_order.push(skill.category);
        }
    }
    if(skill_bar_divs[skill.category][skill.skill_id]) {
        console.trace(`Tried to create a skillbar for skill "${skill.skill_id}", but it already has one!`);
        return;
    }
    skill_bar_divs[skill.category][skill.skill_id] = document.createElement("div");

    const skill_bar_max = document.createElement("div");
    const skill_bar_current = document.createElement("div");
    const skill_bar_text = document.createElement("div");
    const skill_bar_name = document.createElement("div");
    const skill_bar_xp = document.createElement("div");

    const skill_tooltip = document.createElement("div");
    const tooltip_xp = document.createElement("div");
    const tooltip_xp_gain = document.createElement("div");
    const tooltip_desc = document.createElement("div");
    const tooltip_effect = document.createElement("div");
    const tooltip_milestones = document.createElement("div");
    const tooltip_next = document.createElement("div");
    
    skill_bar_max.classList.add("skill_bar_max");
    skill_bar_current.classList.add("skill_bar_current");
    skill_bar_text.classList.add("skill_bar_text");
    skill_bar_name.classList.add("skill_bar_name");
    skill_bar_xp.classList.add("skill_bar_xp");
    skill_tooltip.classList.add("skill_tooltip");
    tooltip_next.classList.add("skill_tooltip_next_milestone");

    skill_bar_text.appendChild(skill_bar_name);
    skill_bar_text.append(skill_bar_xp);

    tooltip_xp_gain.classList.add("skill_xp_gain");

    skill_tooltip.appendChild(tooltip_xp);
    skill_tooltip.appendChild(tooltip_xp_gain);
    skill_tooltip.appendChild(tooltip_desc);
    skill_tooltip.appendChild(tooltip_effect);
    skill_tooltip.appendChild(tooltip_milestones);
    skill_tooltip.appendChild(tooltip_next);

    let html_content = `${skill.description}<br>`; // UIC200: no engine id in player text
    if(skill.flavour_text) {
        html_content += `<br><span class="skill_flavour_text">"${skill.flavour_text}"</span>`;
    }

    if(skill.parent_skill) {
        html_content += `<br>Parent skill: ${skill.parent_skill}<br><br>`; 
    }
    const channel_line = channelNote(skill, {holder: true}); if(channel_line) html_content += `<br>${channel_line}<br>`; // own skill only (ABR19)
    insert_HTML(tooltip_desc, html_content);
    skill_bar_max.appendChild(skill_bar_text);
    skill_bar_max.appendChild(skill_bar_current);
    skill_bar_max.appendChild(skill_tooltip);

    skill_bar_divs[skill.category][skill.skill_id].appendChild(skill_bar_max);
    skill_bar_divs[skill.category][skill.skill_id].setAttribute("data-skill", skill.skill_id);
    skill_bar_divs[skill.category][skill.skill_id].classList.add("skill_div");
    skill_list.querySelector(`[data-skill_category=${skill.category}]`).querySelector("[data-skill_category_skills]").appendChild(skill_bar_divs[skill.category][skill.skill_id]);
    addSkillPin(skill_list,skill_bar_divs[skill.category][skill.skill_id],()=>sort_displayed_skills({sort_by:skill_sorting}));
    attachSkillEvolution(skill,skill_bar_divs[skill.category][skill.skill_id],openSkillGrowth);

    //sorts skill_list div alphabetically
    sort_displayed_skills({});
    sort_displayed_skill_categories();
    update_displayed_skill_xp_gain(skill);
}

/**
 * 
 * @param {Skill} skill 
 * @param {Boolean} leveled_up 
 * @returns 
 */
function openSkillGrowth() {
    if(!expandWorkspaceModule('skills'))openWorkspaceModule('skills');
    document.getElementById('show_skills')?.click();
    focusSkillGrowth();
}

function update_displayed_skill_bar(skill, leveled_up=true) {
    if(deferSimulationRender(`skill:${skill.skill_id}`, () => update_displayed_skill_bar(skill, true))) return;
    renderRecentLearning(skill_list, character.getLevelableComponent(), learning_readers);
    if(!nativeSkillDiscovery(skill,character)||domainRegistry.project('skill_evolution','merged',skill.skill_id)?.primary===false){
        skill_bar_divs[skill.category]?.[skill.skill_id]?.remove();
        if(skill_bar_divs[skill.category])delete skill_bar_divs[skill.category][skill.skill_id];
        const category=[...skill_list.querySelectorAll('.skill_category_div')].find(n=>n.dataset.skill_category===skill.category);
        if(category&&!Object.keys(skill_bar_divs[skill.category]||{}).length){
            category.remove();
            delete skill_bar_divs[skill.category];
        }
        return;
    }
    /*
    skill_bar divs: 
        skill -> children (1): 
            skill_bar_max -> children(3): 
                skill_bar_text -> children(2):
                    skill_bar_name,
                    skill_bar_xp
                skill_bar_current, 
                skill_tooltip -> children(5):
                    tooltip_xp,
                    tooltip_xp_gain,
                    tooltip_desc,
                    tooltip_effect,
                    tooltip_milestones,
                    tooltip_next
    */
    if(!skill_bar_divs[skill.category]?.[skill.skill_id]) {
        create_new_skill_bar(skill);
    }

    update_displayed_skill_level(skill);

    if (skill.getCurrentXP() !== "Max") {
        skill_bar_divs[skill.category][skill.skill_id].children[0].classList.remove("skill_bar_capped");
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[0].children[1].innerText = `${shortCount(skill.getCurrentXP())}/${shortCount(skill.getXPToNextLvl())}`; // SKC1: counts in short form inside the bar; the hover keeps the exact numbers
        // GTL6: practice banked past the single-gain cap, per world (GTR16, GTR21).
        const digesting = domainRegistry.project('skill_overflow', 'bank', skill.skill_id) || 0;
        const xp_line = skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[0];
        xp_line.innerText = `Level ${skill.getDefaultSkillXP().current_level} of ${skill.max_level}. ${expo({number: skill.getCurrentXP()})} / ${expo({number: skill.getXPToNextLvl()})} XP to the next level` + (digesting > 0 ? ` · digesting ${expo({number: digesting})}` : '');
        xp_line.title = digesting > 0 ? domainRegistry.project('skill_overflow', 'row')?.reason || '' : '';

    } else {
        skill_bar_divs[skill.category][skill.skill_id].children[0].classList.add("skill_bar_capped");
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[0].children[1].innerText = `Max`; // PS282: upstream's word in place of the percent
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[0].innerText = `Maxed out!`;
    }
    //skill_bar_xp && tooltip_xp

    skill_bar_divs[skill.category][skill.skill_id].children[0].children[1].style.width = skill.getCurrentXP() === "Max" ? "100%" : `${100*skill.getCurrentXP()/skill.getXPToNextLvl()}%`; // a maxed bar is full
    //skill_bar_current

    const unlockedRewards=get_unlocked_skill_rewards(skill.skill_id);
    set_HTML(skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[4], unlockedRewards?`<br>${unlockedRewards}`:'');

    if(typeof get_next_skill_milestone(skill.skill_id) !== "undefined") {
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[5].innerText  = `Next reward at level ${get_next_skill_milestone(skill.skill_id)}.`;
    } else {
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[5].innerText = "";
    }

    if(typeof skill.get_effect_description !== "undefined") {
        skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[3].innerText = `${skill.get_effect_description()}`;
        //tooltip_effect
    }
    
    if(leveled_up) {
        sort_displayed_skills({sort_by: skill_sorting}); //in case of a name change on levelup
    }
}

function update_displayed_skill_level(skill) {
    if(!nativeSkillDiscovery(skill,character))return;
    if(!skill_bar_divs[skill.category]?.[skill.skill_id]) {
        return;
    }

    const skillXP = skill.getDefaultSkillXP();

    let html_content = `${skill.getName()} ${skillXP.current_level}`; // SKC1: one line, "Patience 3"; the cap is in the hover
    const bonus = character.getBonusSkillLevels()[skill.skill_id];
    if(bonus != 0) {
        html_content += ` <b>[${bonus>0?"+":""}${bonus}]</b>`;
    }

    const row=skill_bar_divs[skill.category][skill.skill_id];
    set_HTML(row.children[0].children[0].children[0], html_content);
    row.querySelector('[data-skill-pin]')?.setAttribute('aria-label','Pin '+skill.getName());
}

function update_displayed_skill_description(skill) {
    if(!nativeSkillDiscovery(skill,character))return;
    if(!skill_bar_divs[skill.category]?.[skill.skill_id]) {
        return;
    }
    skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[3].innerText = `${skill.get_effect_description()}`;
}

function update_displayed_skill_xp_gain(skill) {
    if(!skill_bar_divs[skill.category] || !skill_bar_divs[skill.category][skill.skill_id]){
        return;
    }
    const xp_gain = Math.round(100*skill.get_parent_xp_multiplier()*character.getSkillXPGain(skill.skill_id))/100;
    let html_content = `XP gain: ×${xp_gain}<br>`;
    if(skill.can_level) {
        html_content += `<span>XP cost scaling: ×${skill.xp_scaling}</span>`
    } else {
        html_content += "<br>This skill cannot receive xp and levels can only be gained from temporary sources."
    }
    set_HTML(skill_bar_divs[skill.category][skill.skill_id].children[0].children[2].children[1], html_content);
}

function update_all_displayed_skills_xp_gain(){
    if(deferSimulationRender(update_all_displayed_skills_xp_gain, () => update_all_displayed_skills_xp_gain(...arguments))) return;
    Object.keys(skill_bar_divs).forEach(category => {
        Object.keys(skill_bar_divs[category]).forEach(skill_id => {
            update_displayed_skill_xp_gain(skills[skill_id]);
        });
    });
}

function sort_displayed_skills({sort_by="name", change_direction=false}) {
    if(change_direction){
        if(sort_by && sort_by === skill_sorting) {
            if(skill_sorting_direction === "asc") {
                skill_sorting_direction = "desc";
            } else {
                skill_sorting_direction = "asc";
            }
        } else {
            if(sort_by === "level") {
                skill_sorting_direction = "desc";
            } else {
                skill_sorting_direction = "asc";
            }
        }
    }

    skill_sorting = sort_by;

    let plus = skill_sorting_direction=="asc"?1:-1;
    let minus = skill_sorting_direction==="asc"?-1:1;
    for(let i = 0; i < skill_list.children.length; i++) {
        
        const holder=skill_list.children[i].querySelector("[data-skill_category_skills]");
        const active=document.activeElement;
        [...holder.children].sort((a,b) => {
            let elem_a;
            let elem_b;
            if (sort_by === "level") {
                skill_sorting = sort_by;
                elem_a = skills[a.getAttribute("data-skill")].getCurrentLvl();
                elem_b = skills[b.getAttribute("data-skill")].getCurrentLvl();
            } else if (sort_by === "progress") {
                if (isNaN(skills[a.getAttribute("data-skill")].getCurrentXP())) return 1;
                if (isNaN(skills[b.getAttribute("data-skill")].getCurrentXP())) return -1;

                elem_a = -skills[a.getAttribute("data-skill")].getCurrentXP() / skills[a.getAttribute("data-skill")].getXPToNextLvl();
                elem_b = -skills[b.getAttribute("data-skill")].getCurrentXP() / skills[b.getAttribute("data-skill")].getXPToNextLvl();
            } else {
                elem_a = skills[a.getAttribute("data-skill")].getName();
                elem_b = skills[b.getAttribute("data-skill")].getName();
                skill_sorting = "name";
            }
    
            if(elem_a > elem_b) {
                return plus;
            } else {
                return minus;
            }
    
    
        }).forEach((node,index)=>{if(holder.children[index]!==node)holder.insertBefore(node,holder.children[index]);});
        if(active&&holder.contains(active)&&document.activeElement!==active)active.focus({preventScroll:true});
    }
}

/**
 * sorts displayed skill categories alphabeticaly
 */
function sort_displayed_skill_categories() {
    const active=document.activeElement;
    skillCategories(skill_list).sort((a, b) => {

        let pos_a = skill_category_order.indexOf(a.dataset.skill_category);
        let pos_b = skill_category_order.indexOf(b.dataset.skill_category);

        if (pos_a == -1 || pos_b == -1) {
            //if it doesn't have a specific position assigned, place it alphabetically
            return a.dataset.skill_category > b.dataset.skill_category ? 1 : -1;
        }
        else {
            return pos_a > pos_b ? 1 : -1;
        }
    }).forEach((node,i)=>{
        const current=skill_list.children[i+Number(skill_list.firstElementChild?.hasAttribute('data-pinned-skills'))];
        if(node!==current)skill_list.insertBefore(node,current);
    });
    if(active&&skill_list.contains(active)&&document.activeElement!==active)active.focus({preventScroll:true});
}

function update_skill_category_order() {
    skill_category_order.length = 0;
    skillCategories(skill_list).forEach((elem, idx) => {
        skill_category_order[idx] = elem.dataset.skill_category;
    });
}

/**
 * @description updates the list of stances, 
 */
function update_displayed_stance_list(current_stance) {
    clear_HTML_content(stance_list);

    Object.keys(stance_bar_divs).forEach(bar => {
        delete stance_bar_divs[bar];
    })

    set_HTML(stance_list, 
        `<tr class="stance_list_entry stance_list_header">
            <th class="stance_list_header stance_list_header_fav">Fav</th>
            <th class="stance_list_header stance_list_header_select">Select</th>
            <th class="stance_list_header stance_list_header_name">Name</th>
        </tr>`
    ); //why is this not in .html file...?

    Object.keys(stances).forEach(stance => {
        if(stances[stance].isUnlocked()) {
            stance_bar_divs[stance] = document.createElement("tr");
            stance_bar_divs[stance].classList.add("stance_list_entry");
            stance_bar_divs[stance].dataset.stance = stance;

            const fav_selection = `<td class="stances_button stances_button_checkbox"><input type="checkbox" id="stances_fav_${stance}" name="stance_fav_selection" onclick="fav_stance('${stance}')"></td>`;
            const stance_selection = `<td class="stances_button stances_button_radio"><input type="radio" id="stances_select_${stance}" name="stance_list_selection" onclick="select_stance('${stance}')"></td>`;
            const stance_info = 
                `<td class="stances_name"><label for="stances_select_${stance}">${stances[stance].name}</td>`

            set_HTML(stance_bar_divs[stance], fav_selection + stance_selection + stance_info);
            
            const stance_tooltip_row = document.createElement("td");
            
            stance_tooltip_row.appendChild(create_stance_tooltip(stances[stance]));
            stance_bar_divs[stance].appendChild(stance_tooltip_row);
            stance_list.append(stance_bar_divs[stance]);
        }
    });

    //different stamina cost: cheaper first; same stamina cost: sort alphabetically
    [...stance_list.children].sort((a,b)=>{
        const stance_a = stances[a.getAttribute("data-stance")];
        const stance_b = stances[b.getAttribute("data-stance")];
        if(!stance_b) {
            return 1;
        } else if(!stance_a) {
            return -1;
        }

        if(!stance_a || !stance_b || !stance_a.isUnlocked() || !stance_b.isUnlocked()) {
            console.error(`No such stance as either '${stance_a}' or '${stance_b}', or at least one of them is not yet unlocked!`);
        }
        
        if(stance_a.stamina_cost < stance_b.stamina_cost) {
            return -1;
        } else if(stance_a.stamina_cost > stance_b.stamina_cost) {
            return 1;
        } else {
            if(stance_a.name > stance_b.name) {
                return 1;
            } else {
                return -1;
            }
        }
    }).forEach(node=>stance_list.appendChild(node));

    update_displayed_stance(current_stance);
    update_displayed_faved_stances(stances);
}

function create_stance_tooltip(stance) {
    const tooltip_div = document.createElement("div");
    tooltip_div.classList.add("stance_tooltip");
    let html_content = 
        `<div>${stance.name}</div><br>
        <div>${stance.getDescription()}</div><br>
        <div>Stamina cost: ${stance.stamina_cost}</div>
        <div class='stance_tooltip_stats'>${create_stance_tooltip_stats(stance)}</div`;

    let target_count = stance.target_count;
    if(target_count > 1 && stance.related_skill) {
        target_count = target_count + Math.round(target_count * character.getTotalSkillLevel(stance.related_skill)/skills[stance.related_skill].max_level);
    }

    if(target_count > 1) {
        html_content += `
            <br><div class='stance_tooltip_hitcount'>${stance.randomize_target_count?"Randomly hits up to":"Hits up to"} ${target_count} enemies</div>`;
    }

    insert_HTML(tooltip_div, html_content);
    return tooltip_div;
}

function create_stance_tooltip_stats(stance) {
    let desc = "";
    const stats = stance.getStats()
    Object.keys(stats).filter(feltInFights).forEach(stat => {
        desc += `<br>×${Math.round(100*stats[stat])/100} ${stat_names[stat]}`;
    });

    return desc;
}

function update_stance_tooltip(stance) {
    set_HTML(stance_bar_divs[stance.id].querySelector(".stance_tooltip_stats"),  create_stance_tooltip_stats(stance));

    let target_count = stance.target_count;
    if(target_count > 1){
        if(stance.related_skill) {
            target_count = target_count + Math.round(target_count * character.getTotalSkillLevel(stance.related_skill)/skills[stance.related_skill].max_level);
        }
        set_HTML(stance_bar_divs[stance.id].querySelector(".stance_tooltip_hitcount"), `${stance.randomize_target_count?"Randomly hits up to":"Hits up to"} ${target_count} enemies</div>`);
    } 
}

/**
 * 
 * @param {Object} stance current stance 
 */
function update_displayed_stance(stance) {
    const stance_div = document.getElementById("character_stance_div");
    
    stance_bar_divs[stance.id].children[1].children[0].checked = true;

    if(!stance_div) {
        return;
    }

    stance_div.children[0].innerText = stance.name;

    const selection = document.getElementById("character_stance_selection");

    if(selection.children) {
        if(selection.querySelector(`[data-stance='${stance.id}']`)) {
            selection.querySelector(`[data-stance='${stance.id}']`).children[0].checked = true;
        } else if(!faved_stances[stance.id] && selection.querySelector('[data-stance] :checked')) {
            selection.querySelector('[data-stance] :checked').checked = false;
        }
    }
}

function update_displayed_faved_stances() {    
    const list = document.getElementById("character_stance_selection");
    
    let html_content = "";
    Object.keys(faved_stances).forEach(stance => {
        stance_bar_divs[stance].children[0].children[0].checked = true;

        html_content += `<div data-stance="${stance}"><input type="radio" id="stances_quick_select_${stance}" name="stance_quick_selection" onclick="select_stance('${stance}')">
            <label for="stances_quick_select_${stance}">${stances[stance].name}</div>`;
    });


    if(list) {
        set_HTML(list, html_content);

        //different stamina cost: cheaper first; same stamina cost: sort alphabetically
        [...list.children].sort((a,b)=>{
            const stance_a = stances[a.getAttribute("data-stance")];
            const stance_b = stances[b.getAttribute("data-stance")];

            if(!stance_a || !stance_b) {
                console.error(`No such stance as either '${stance_a}' or '${stance_b}'!`);
            }
            
            if(stance_a.stamina_cost < stance_b.stamina_cost) {
                return -1;
            } else if(stance_a.stamina_cost > stance_b.stamina_cost) {
                return 1;
            } else {
                if(stance_a.name > stance_b.name) {
                    return 1;
                } else {
                    return -1;
                }
            }
        }).forEach(node=>list.appendChild(node));

        //mark selected stance as checked in quick selection
        if(list.children && list.querySelector(`[data-stance='${selected_stance}']`)) {
            list.querySelector(`[data-stance='${selected_stance}']`).children[0].checked = true;
        }
    }
}

/**
 * creates a new bestiary entry;
 * called when a new enemy is killed (or, you know, loading a save)
 * @param {String} enemy_name 
 */
function create_new_bestiary_entry(enemy_name) {
    const enemy = enemy_templates[enemy_name];

    bestiary_entry_divs[enemy_name] = create_bestiary_entry_content(enemy_name);

    bestiary_entry_divs[enemy_name].setAttribute("data-bestiary_rank", enemy.rank);
    bestiary_entry_divs[enemy_name].classList.add("bestiary_entry_div");
    bestiary_list.appendChild(bestiary_entry_divs[enemy_name]);

    //sorts bestiary_list div by enemy rank
    [...bestiary_list.children].sort((a,b)=> {
        const rank_a = parseInt(a.getAttribute("data-bestiary_rank"));
        const rank_b = parseInt(b.getAttribute("data-bestiary_rank"));
        if(rank_a != rank_b) {
            return rank_a - rank_b;
        } else {
            return a.querySelector(".bestiary_entry_name").innerText
                .localeCompare(b.querySelector(".bestiary_entry_name").innerText);
        }
    }).forEach(node=>bestiary_list.appendChild(node));
}

function create_bestiary_entry_content(enemy_name) {
    const entry_div = document.createElement("div");

    const name_div = document.createElement("div");
    name_div.innerText = enemy_name;
    name_div.classList.add("bestiary_entry_name");
    const kill_counter = document.createElement("div");
    kill_counter.innerText = enemy_killcount[enemy_name];
    kill_counter.classList.add("bestiary_entry_kill_count");
    
    entry_div.appendChild(name_div);
    entry_div.appendChild(kill_counter);
    entry_div.appendChild(create_bestiary_entry_tooltip(enemy_name));
    return entry_div;
}

function create_bestiary_entry_tooltip(enemy_name) {
    const enemy = enemy_templates[enemy_name];
    const bestiary_tooltip = document.createElement("div");
    bestiary_tooltip.classList.add("bestiary_entry_tooltip");

    const tooltip_xp = document.createElement("div"); //base xp enemy gives
    insert_HTML(tooltip_xp, `<br>Base xp value: ${enemy.xp_value} <br><br>`);
    const tooltip_desc = document.createElement("div"); //enemy description
    tooltip_desc.innerText = enemy.description + (enemy.counterTrait ? '\n' + enemy.counterTrait.name + ': ' + enemy.counterTrait.counter : '');

    const tooltip_tags = document.createElement("div"); //enemy description

    Object.keys(enemy.tags).forEach(tag => {
        tooltip_tags.innerText += `[${tag}] `
    });

    insert_HTML(tooltip_tags, "<br><br>");

    const tooltip_stats = document.createElement("div"); //base enemy stats
    insert_HTML(tooltip_stats, "Stats: <br>");

    const stat_line_0 = document.createElement("div");
    stat_line_0.classList.add("grid_container");
    stat_line_0.append(create_bestiary_stat_entry(enemy, "Health"), create_bestiary_stat_entry(enemy, "Defense"));

    const stat_line_2 = document.createElement("div");
    stat_line_2.classList.add("grid_container");
    stat_line_2.append(create_bestiary_stat_entry(enemy, "Attack power"), create_bestiary_stat_entry(enemy, "Attack speed"));

    const stat_line_4 = document.createElement("div");
    stat_line_4.classList.add("grid_container");
    stat_line_4.append(create_bestiary_stat_entry(enemy, "AP"), create_bestiary_stat_entry(enemy, "EP"));
    
    tooltip_stats.appendChild(stat_line_0);
    tooltip_stats.appendChild(stat_line_2);
    tooltip_stats.appendChild(stat_line_4);

    const tooltip_drops = document.createElement("div"); //enemy drops
    tooltip_drops.classList.add("loot_slots_div");
    if(nativeObservedDropReader) {
        const heading=document.createElement('div');heading.textContent='Observed drops';tooltip_drops.append(heading);
        const facts=nativeObservedDropReader(enemy_name);
        for(const fact of facts){const line=document.createElement('div');line.textContent=`${fact.label}: ${fact.count} acquired`;tooltip_drops.append(line);}
        if(!facts.length){const line=document.createElement('div');line.textContent='No drops observed yet.';tooltip_drops.append(line);} const rateNote=bestiaryRateNote({skillName: enemy.tags?.beast ? 'Butchering' : null, skillFactor: enemy.get_droprate_modifier()}); if(rateNote){const line=document.createElement('div');line.dataset.dropRateCause='';line.textContent=rateNote;tooltip_drops.append(line);} // PS166
    } else {
        if(enemy.loot_list.length > 0)tooltip_drops.appendChild(create_bestiary_loot_line());
        for(const loot of enemy.loot_list)tooltip_drops.appendChild(create_bestiary_loot_line(enemy,loot));
    }

    bestiary_tooltip.appendChild(tooltip_desc);
    bestiary_tooltip.appendChild(tooltip_xp);
    bestiary_tooltip.appendChild(tooltip_tags);
    bestiary_tooltip.appendChild(tooltip_stats);
    bestiary_tooltip.appendChild(tooltip_drops);
    const estimate = nativeObservedDropReader ? null : knownLootValue(enemy_name, {
        knownItems: item_log.items, kills: enemy_killcount, enemies: enemy_templates,
        baseValue: id => item_templates[id]?.getBaseValue({quality: 100}),
        dropModifier: enemy.get_droprate_modifier()
    });
    if (estimate !== null) {
        const value = document.createElement("div");
        value.classList.add("known_loot_value");
        value.innerText = `Known loot estimate: ${Math.round(estimate * 100) / 100} base coins per enemy. Acquired items only; single-enemy fight without loot accessories. Standard quality, before market saturation and trader markup. Not a sale quote.`;
        bestiary_tooltip.appendChild(value);
    }

    return bestiary_tooltip;
}

function update_bestiary_entry_tooltip(enemy_name) {
    const tooltip = bestiary_entry_divs[enemy_name].querySelector(".bestiary_entry_tooltip");
    tooltip.replaceWith(create_bestiary_entry_tooltip(enemy_name));
}


/**
 * updates the entire bestiary entry of an enemy
 * @param {String} enemy_name 
 */
function update_bestiary_entry(enemy_name) {
    set_HTML(bestiary_entry_divs[enemy_name], create_bestiary_entry_content(enemy_name));
}

/**
 * @param {String} enemy_name 
 */
function update_bestiary_entry_killcount(enemy_name) {
    bestiary_entry_divs[enemy_name].children[1].innerText = enemy_killcount[enemy_name];
    if(nativeObservedDropReader)update_bestiary_entry_tooltip(enemy_name);
}

function create_bestiary_loot_line(enemy, loot) {
    const loot_line = document.createElement("div");
    const loot_name = document.createElement("div");
    const loot_chance = document.createElement("div");
    const loot_chance_base = document.createElement("div");
    const loot_chance_current = document.createElement("div");

    loot_line.classList.add("loot_slot_div");
    loot_name.classList.add("loot_name");
    loot_chance.classList.add("loot_chance");
    loot_chance_base.classList.add("loot_chance_base");
    loot_chance_current.classList.add("loot_chance_current");

    if(enemy) {
        //create based on data passed
        loot_name.innerText = `${obscure_name(loot.item_name)}`;
        loot_chance_base.innerText = `[${loot.chance*100}%]`;
        loot_chance_current.innerText = `${Math.round(10000*loot.chance*enemy.get_droprate_modifier())/100}%`; loot_chance_current.title = bestiaryRateTitle(loot.chance, {skillName: enemy.tags?.beast ? 'Butchering' : null, skillFactor: enemy.get_droprate_modifier()}); // PS166
        loot_chance.append(loot_chance_current, loot_chance_base);
        loot_line.append(loot_name, loot_chance);
    } else {
        //create a header line
        loot_name.innerText = `Item name`;
        loot_chance_base.innerText = `base %`;
        loot_chance_current.innerText = `current %`;
        loot_chance.append(loot_chance_current, loot_chance_base);
        loot_line.append(loot_name, loot_chance);
    }

    return loot_line;
}

function create_bestiary_stat_entry(enemy, stat_name) {
    const stat_entry = document.createElement("div");
    const stat_name_div = document.createElement("div");
    const stat_value_div = document.createElement("div");

    stat_entry.classList.add("stat_slot_div");
    stat_name_div.classList.add("stat_name");
    stat_value_div.classList.add("stat_value");


    switch(stat_name) {
        case "Health": 
            stat_name_div.innerText = "Health:";
            stat_value_div.innerText = `${enemy.stats.health}`;
            stat_entry.append(stat_name_div, stat_value_div);
        break;
        case "Defense":
            stat_name_div.innerText = `Defense:`;
            stat_value_div.innerText = `${enemy.stats.defense}`;
            stat_entry.append(stat_name_div, stat_value_div);
        break;
        case "Attack power":
            stat_name_div.innerText = "Attack power:";
            stat_value_div.innerText = `${enemy.stats.attack}`;
            if(enemy.stats.attack_count > 1) {
                stat_value_div.innerText += `×${enemy.stats.attack_count}`;
            }
            stat_entry.append(stat_name_div, stat_value_div);
        break;
        case "Attack speed":
            stat_name_div.innerText = `Attack speed:`;
            stat_value_div.innerText = `${enemy.stats.attack_speed}`;
            stat_entry.append(stat_name_div, stat_value_div);
        break;
        case "AP":
            stat_name_div.innerText = "AP:";
            stat_value_div.innerText = `${Math.round(enemy.stats.dexterity * Math.sqrt(enemy.stats.intuition || 1))}`;
            stat_entry.append(stat_name_div, stat_value_div);
        break;
        case "EP":
            stat_name_div.innerText = "EP:";
            stat_value_div.innerText = `${Math.round(enemy.stats.agility * Math.sqrt(enemy.stats.intuition || 1))}`;
            stat_entry.append(stat_name_div, stat_value_div);
        break;
    }

    return stat_entry;
}

function clear_bestiary() {
    Object.keys(bestiary_entry_divs).forEach((enemy) => {
        delete bestiary_entry_divs[enemy];
    });
}

/**
 * creates a new booklist entry;
 * called when a new enemy is killed (or, you know, loading a save)
 * @param {String} enemy_name 
 */
function create_new_booklist_entry(book_name) {
    booklist_entry_divs[book_name] = document.createElement("div");
    
    let book = item_templates[book_name];

    let name_div = document.createElement("div");
    name_div.innerText = book_name;
    name_div.classList.add("anthology_entry_name");

    let tooltip = create_item_tooltip(book);//document.createElement("div");
    tooltip.classList.add("anthology_entry_tooltip")
    //tooltip.appendChild(create_item_tooltip(book));

    booklist_entry_divs[book_name].appendChild(name_div);
    booklist_entry_divs[book_name].appendChild(tooltip);
    booklist_entry_divs[book_name].setAttribute("data-book", book_name);
    booklist_entry_divs[book_name].classList.add("anthology_entry_div");

    booklist_list.appendChild(booklist_entry_divs[book_name]);

    //sorts by title
    [...booklist_list.children].sort((a, b) =>
                                    a.getAttribute("data-book")
                                        .localeCompare(b.getAttribute("data-book")))
                                .forEach(node=>booklist_list.appendChild(node));
}

/**
 * updates the anthology entry of a book (style and tooltip);
 * @param {String} book_name 
 */
function update_booklist_entry(book_name, read) {
    if(!booklist_entry_divs[book_name]) {
        create_new_booklist_entry(book_name);
    }

    set_HTML(booklist_entry_divs[book_name].children[1], create_item_tooltip_content({item: item_templates[book_name]}));
    booklist_entry_divs[book_name].style.display = read ? "flex" : "none";
}

function clear_booklist() {
    Object.keys(booklist_entry_divs).forEach((book) => {
        delete booklist_entry_divs[book];
    });
}

function clear_skill_list(){
    clear_HTML_content(skill_list);
    //remove skill bars from display
}

function current_farm_order(actionId=FARM_ORDER.first) {
    const active=questManager.isQuestActive(FARM_ORDER.quest);
    if(!active && actionId!==FARM_ORDER.repeat)return null;
    const action=NPCRegistry.get(FARM_ORDER.giver).getDialogueComponent().actions[actionId];
    return farmDelivery({action,active,quest:quests[FARM_ORDER.quest],
        items:character.getItems(),key:item_templates[FARM_ORDER.item].getInventoryKey()});
}

function pending_farm_trade() {
    return farmTrade(current_farm_order(),to_buy.items,to_sell.items);
}

function show_farm_delivery(button,{have,need,pay}) {
    const stock=have<need ? have+' in pack · '+(need-have)+' short' : have+' in pack → '+(have-need)+' left';
    const label='Deliver '+need+' '+FARM_ORDER.item+' for '+moneyText(pay)+'\n'+stock;
    if(button.textContent!==label)button.textContent=label;
}

function refresh_farm_order() {
    const title=quest_entry_divs[FARM_ORDER.quest]?.querySelector('.quest_name_div');
    const order=current_farm_order();
    if(title && order) {
        const label=quests[FARM_ORDER.quest].getQuestName()+' · '+order.have+'/'+order.need;
        if(title.textContent!==label)title.textContent=label;
    }
    const handover=document.getElementById('talk_view_host')?.querySelector('[data-farm-delivery]');
    if(handover){
        const shown=current_farm_order(handover.dataset.farmDelivery);
        if(shown)show_farm_delivery(handover,shown);
    }
}

/**
 * Adds quest to display
 * @param {String} quest_id 
 * @returns 
 */
function add_quest_to_display(quest_id) {
    if(quest_entry_divs[quest_id]) {
        console.warn(`Tried to add quest "${quest_id}" to display, but it's already there!`);
        return;
    } else if(quests[quest_id].is_hidden) {
        //do not display hidden quests (that's the whole point)
        console.warn(`Tried to add quest "${quest_id}" to display, but it's a hidden quest!`);
        return;
    }

    const quest = quests[quest_id];

    const quest_div = create_displayed_quest_content(quest_id);
    quest_entry_divs[quest_id] = quest_div;
    quest_list.appendChild(quest_div);
    if(quest_id===FARM_ORDER.quest)refresh_farm_order();

    if(quest.isFinished()) {
        quest_div.classList.add("quest_finished");
    }

    sort_displayed_quests();
}

/**
 * updates name, description and task list
 * @param {*} quest_id
 * @returns 
 */
function update_displayed_quest(quest_id) {
    
    if(quests[quest_id].is_hidden) {
        console.warn(`Tried to update display of quest "${quest_id}", but it's a hidden quest!`);
        console.trace()
        return;
    } else if(!quest_entry_divs[quest_id]) {
        console.warn(`Tried to update display of quest "${quest_id}", but it's not in display!`);
        return;
    }

    const quest = quests[quest_id];

    const quest_div = document.querySelector(`[data-quest_id="${quest_id}"]`);
    const quest_name_div = quest_div.querySelector(".quest_name_div");
    quest_name_div.innerText = quest.getQuestName();
    if(quest_id===FARM_ORDER.quest)refresh_farm_order();

    const quest_description_div = quest_div.querySelector(".quest_description_div");
    quest_description_div.innerText = quest.getQuestDescription() ?? "";

    if(quest.isFinished()) {
        quest_div.classList.add("quest_finished");
    }
    
    update_displayed_quest_tasks(quest_id);

    sort_displayed_quests();
}

function sort_displayed_quests() {
        [...quest_list.children].sort((a,b) => {
            let quest_a = quests[a.getAttribute("data-quest_id")];
            let quest_b = quests[b.getAttribute("data-quest_id")];
            if(quest_a.isFinished() && !quest_b.isFinished()) {
                return 1;
            } else if(!quest_a.isFinished() && quest_b.isFinished()) {
                return -1;
            } else {
                if(quest_a.display_priority !== quest_b.display_priority) {
                    return quest_a.display_priority - quest_b.display_priority;
                } else {
                    if(quest_a.getQuestName() > quest_b.getQuestName()) {
                        return 1;
                    } else {
                        return -1;
                    }
                }
            }
    
        }).forEach(node=>quest_list.appendChild(node));
    // R5: the Journal opens on the current quest's steps, not on a list of closed titles.
    if(!quest_list.querySelector(".quest_div_expanded")) {
        const first=quest_list.querySelector(".quest_div:not(.quest_finished)");
        first?.classList.add("quest_div_expanded");
        first?.querySelector(".quest_name_div")?.setAttribute("aria-expanded","true");
    }
}

/**
 * Creates and returns a quest div to be used by other functions
 * @param {String} quest_id 
 * @returns {HTMLDivElement}
 */
function create_displayed_quest_content(quest_id) {

    const quest = quests[quest_id];

    const quest_div = document.createElement("div");
    quest_div.dataset.quest_id = quest_id;
    const quest_description_div = document.createElement("div");
    const quest_name_div = document.createElement("button");
    quest_name_div.type="button";
    quest_name_div.setAttribute("aria-expanded","false");
    quest_div.classList.add("quest_div");
    //add an icon to show whether finished or active
    //add a dropdown icon

    quest_name_div.innerText = quest.getQuestName();
    quest_name_div.classList.add("quest_name_div","expansion_quest_name");

    quest_description_div.innerText = quest.getQuestDescription();
    quest_description_div.classList.add("quest_description_div");

    quest_div.appendChild(quest_name_div);
    quest_div.appendChild(quest_description_div);
    quest_div.appendChild(create_displayed_quest_tasks_content(quest_id));

    quest_name_div.addEventListener("click", () => {
        const open=quest_div.classList.toggle("quest_div_expanded");
        quest_name_div.setAttribute("aria-expanded",String(open));
        // Only move the Journal's list. Leave the surrounding workspace,
        // tabs and the focused title in view, even for a multi-page quest.
        const box=quest_list.parentElement;
        if(open && box.scrollHeight>box.clientHeight){
            const bounds=box.getBoundingClientRect(),entry=quest_div.getBoundingClientRect();
            box.scrollTop+=Math.min(entry.top-bounds.top,Math.max(0,entry.bottom-bounds.bottom));
        }
    });

    return quest_div;
}

function create_displayed_quest_tasks_content(quest_id) {
    const quest = quests[quest_id];
    const quest_tasks_div = document.createElement("div");
    quest_tasks_div.classList.add("quest_task_list_div");
    //put task description and tasks into it
    //set color based on completion status

    let unfinished_index = quest.quest_tasks.findIndex(x => !x.isFinished());
    unfinished_index = unfinished_index==-1?quest.quest_tasks.length:unfinished_index;

    for(let i = 0; i < unfinished_index; i++) {
        if(!quest.quest_tasks[i].is_hidden) {
            quest_tasks_div.appendChild(create_displayed_quest_task(quest_id, i));
        }
    }

    if(unfinished_index !== quest.quest_tasks.length) {
        // Keep the current objective under the title even when another
        // completed step would push it below the Journal. History stays in order.
        if(!quest.quest_tasks[unfinished_index].is_hidden) {
            quest_tasks_div.prepend(create_displayed_quest_task(quest_id, unfinished_index));
        }
    }

    return quest_tasks_div;
}

function create_displayed_quest_task(quest_id, task_index) {
    const task = quests[quest_id].quest_tasks[task_index];
    const task_div = document.createElement("div");
    task_div.classList.add("quest_task_div");

    const task_status_icon_span = document.createElement("span");
    task_status_icon_span.classList.add("task_status_icon");
    let icon_html;
    if(task.isFinished()) {
        task_div.classList.add("task_finished");
        icon_html = '<i class="material-icons" aria-hidden="true">check_box</i>';
    } else {
        icon_html = '<i class="material-icons" aria-hidden="true">check_box_outline_blank</i>';
    }
    // Done or open is said in words for assistive tech, not only by the glyph (UR121, UIC108).
    task_status_icon_span.setAttribute('role', 'img');
    task_status_icon_span.setAttribute('aria-label', task.isFinished() ? 'Done' : 'Not done yet');

    insert_HTML(task_status_icon_span, icon_html);

    const task_desc_div = document.createElement("div");
    task_desc_div.classList.add("task_description_div");
    task_desc_div.innerText = task.task_description;

    const task_conditions_div = document.createElement("div");

    /*
    task_group (any/all): {
        task_type (kill/kill_any/clear/something_else?): { <- quest_event_type
            task_target_id (some related id): { <- quest_event_target
                target: Number,
                current: Number,
                requirements: [], //additional triggers needed, like "weapon_unarmed"
    */
    //goes through the properties and sets up display
    let total_tasks = 0;
    Object.keys(task.task_condition).forEach(task_group => {
        if(Object.keys(task.task_condition[task_group]).length) {
            const task_condition_div = document.createElement("div");
            task_condition_div.classList.add("task_condition_div");
            task_condition_div.innerText += task_group + ":";
            Object.keys(task.task_condition[task_group]).forEach(task_type => {
                const task_type_div = document.createElement("div");
                task_type_div.classList.add("task_type_div");
                task_type_div.innerText += task_type_names[task_type] +":";
                Object.keys(task.task_condition[task_group][task_type]).forEach(task_target_id => {
                    const task_target_div = document.createElement("div");
                    task_target_div.classList.add("task_target_div");
                    task_target_div.innerText += task_target_id + ": " + task.task_condition[task_group][task_type][task_target_id].current +"/"+task.task_condition[task_group][task_type][task_target_id].target;
                    task_type_div.appendChild(task_target_div);
                    total_tasks++;
                });
                task_condition_div.appendChild(task_type_div);
            });

            task_conditions_div.appendChild(task_condition_div);
        }
    });
    
    if(total_tasks == 1) {
        //hides the "any"/"all" texts if there's only 1 task, as there's no point in displaying them in this specific case
        const divs = task_conditions_div.getElementsByClassName("task_condition_div");
        for(let i = 0; i < divs.length; i++) {
            divs.item(i).innerText = divs.item(i).innerText.replace("any:","").replace("all:","");
        }
    }

    task_div.appendChild(task_status_icon_span);
    task_div.appendChild(task_desc_div);
    task_div.appendChild(task_conditions_div);
    return task_div;
}

function update_displayed_quest_task(quest_id, task_index) {
    const quest = quests[quest_id];
    if(quest.quest_tasks[task_index].is_hidden || quest.is_hidden) {
        return;
    }

    const quest_div = document.querySelector(`[data-quest_id="${quest_id}"]`);
    const quest_task_list_div = quest_div.querySelector(".quest_task_list_div");
    const task_div = quest_task_list_div.children.item(task_index) || quest_task_list_div.children.item(task_index-1);

    task_div.replaceWith(create_displayed_quest_task(quest_id, task_index));
}

function update_displayed_quest_tasks(quest_id) {
    const quest_div = document.querySelector(`[data-quest_id="${quest_id}"]`);
    const tasks_div = quest_div.querySelector(".quest_task_list_div");
    tasks_div.replaceWith(create_displayed_quest_tasks_content(quest_id)); //replace task list
    tasks_div.remove();
    //might need to go deeper with tasks if their content becomes foldable
}

function change_completed_quest_visibility() {
    if(quest_hiding_button.checked) {
        document.documentElement.style.setProperty("--completed_quest_display", "none");
    } else {
        document.documentElement.style.setProperty("--completed_quest_display", "block");
    }
}

function update_displayed_achievements() {
    for(const row of Object.values(achievement_entry_divs)) {
        notification_sources.delete(row);
        row.remove();
    }
    for(const id of Object.keys(achievement_entry_divs))delete achievement_entry_divs[id];
    const controller=document.getElementById(journal_box_to_controller.achievement_box_div);
    controller?.classList.add('hidden');
    controller?.classList.remove('active_notification');
    Object.keys(achievements).forEach(id => {
        if(achievements[id].isFinished()){
            add_achievement_to_display(id);
        }
    });
}

function add_achievement_to_display(achievement_id) {
    if(achievement_entry_divs[achievement_id]) {
        console.warn(`Tried to add achievement "${achievement_id}" to display, but it's already there!`);
        return;
    }

    const achievement = achievements[achievement_id];

    const achievement_div = create_displayed_achievement_content(achievement_id);
    achievement_entry_divs[achievement_id] = achievement_div;
    achievement_div.classList.add("achievement_div");
    achievement_list.replaceChildren(...Object.values(achievement_entry_divs));

    notification_sources.set(achievement_div, achievement);

    const controller = document.getElementById(journal_box_to_controller["achievement_box_div"]);
    
    if(controller) {
        if(controller.classList.contains("hidden")) {
            controller.classList.remove("hidden");
        }

        if(!achievement.getNotificationComponent().isFinished()) {
            controller.classList.add("active_notification");
            achievement_div.classList.add("active_notification");
            achievement_div.dataset.notification_source = true;
        }
    }
}

function sort_displayed_achievements() {
    // Same order as upstream, set in one replaceChildren like the list's own fill (UI contract: no foreign-host appends).
    achievement_list.replaceChildren(...[...achievement_list.children].sort((a,b) => {
        
        const text_a = a.querySelector(".achievement_name").textContent;
        const text_b = b.querySelector(".achievement_name").textContent;

        return text_a.localeCompare(text_b);

    }));
    
}

function create_displayed_achievement_content(achievement_id) {
    const elem = document.createElement("div");

    const achievement_name = document.createElement("div");
    achievement_name.innerText = translate(achievements[achievement_id].name);
    achievement_name.classList.add("achievement_name");

    const tooltip = document.createElement("div");
    tooltip.classList.add("achievement_tooltip");

    const tooltip_desc = document.createElement("div");
    tooltip_desc.classList.add("achievement_tooltip_desc");
    tooltip_desc.innerText = translate(achievements[achievement_id].description);

    const tooltip_bonuses = document.createElement("div");
    tooltip_bonuses.classList.add("achievement_tooltip_bonuses");

    insert_HTML(tooltip_bonuses, format_bonuses(achievements[achievement_id].bonuses));

    tooltip.appendChild(tooltip_desc);
    tooltip.appendChild(tooltip_bonuses);

    elem.appendChild(achievement_name);
    elem.appendChild(tooltip);
    return elem;
}

function find_notificationable_tab(element) {
    
    while(!("notificationable_tab" in element.dataset)) {
        element = element.parentElement;
    }
    return element;
}

function remove_displayed_notification(element) {
    element.classList.remove("active_notification");
    delete element.dataset.notification_source;

    const tab = find_notificationable_tab(element);
    const controller = document.getElementById(journal_box_to_controller[tab.id]);
    if(!tab.querySelector("[data-notification_source]")) {
        controller.classList.remove("active_notification");
    }
}

function fill_character_bio() {
    const bio = character.getBioComponent();
    const age_div = document.getElementById("character_age_div");
    age_div.innerText = translate("age") + ": "+ translate(bio.age);

    const gender_div = document.getElementById("character_gender_div");
    gender_div.innerText = translate("gender") + ": "+ translate(bio.gender);

    const height_div = document.getElementById("character_height_div");
    height_div.innerText = translate("height") + ": "+ translate(bio.height);

    if(config.use_height_bonuses && Object.keys(height_stats[bio.height]).length > 0) {
        height_div.appendChild(create_height_tooltip(bio.height, "character_height_tooltip"));
    }

    const race_div = document.getElementById("character_race_div");
    race_div.innerText = translate("race") + ": "+ translate(playable_races[bio.race].name);

    race_div.appendChild(create_race_tooltip(playable_races[bio.race], "character_race_tooltip"));
    gender_div.appendChild(create_gender_tooltip(bio.gender, "character_gender_tooltip"));
}

function create_race_tooltip(race, css_class) {
    const tooltip = document.createElement("div");
    tooltip.classList.add(css_class);

    let tooltip_content = "";

    tooltip_content += translate(race.description);
    if(race.gameplay_description) {
        tooltip_content += "\n\n" + translate(race.gameplay_description);
    }

    if(config.use_racial_bonuses) {
        if(Object.keys(race.stats).length > 0) {
            tooltip_content += `\n`;
        }

        Object.keys(race.stats).forEach(effect_key => {
            if(race.stats[effect_key].multiplier != null) {
                tooltip_content +=
            `\n${capitalize_first_letter(translate(effect_key+" long"))}: ×${race.stats[effect_key].multiplier}`;
            }
        });
    }

    /*
    if(Object.keys(race.stats).length !== 0 && Object.keys(race.xp_multipliers).length !== 0) {
        tooltip_content += "\n";
    }

    Object.keys(race.xp_multipliers).forEach(effect_key => {
        if(race.xp_multipliers[effect_key] != null) {
            tooltip_content +=
        `\n${capitalize_first_letter(translate(effect_key))}: ×${race.xp_multipliers[effect_key]}`;
        }
    });
    */
    tooltip.innerText = tooltip_content;
            

    return tooltip;
}

function create_height_tooltip(height_key, css_class) {
    const stats = height_stats[height_key];
    const tooltip = document.createElement("div");
    tooltip.classList.add(css_class);

    let tooltip_content = "";
    Object.keys(stats).forEach(effect_key => {
        if(stats[effect_key].multiplier != null) {
            tooltip_content +=
        `${capitalize_first_letter(translate(effect_key+" long"))}: ×${stats[effect_key].multiplier}\n`;
        }
    });
    
    tooltip.innerText = tooltip_content;

    return tooltip;
}

function create_gender_tooltip(gender_key, css_class) {
    const tooltip = document.createElement("div");
    tooltip.classList.add(css_class);

    let tooltip_content = translate("ui " + gender_key + " tooltip");
    
    tooltip.innerText = tooltip_content;

    return tooltip;
}

function start_rain_animation() {
    start_background_animation("rain");
}

function start_snow_animation() {
    start_background_animation("snow");
}


function start_stars_animation() {
    start_background_animation("stars");
}

function start_background_animation(type) {
    
    
    stop_background_animation();

    let particle_class;
    switch(type) {
        case "snow":
            particle_class = SnowParticle;
            canvas = document.getElementById("foreground_canvas");
            break;
        case "rain":
            particle_class = RainParticle;
            canvas = document.getElementById("foreground_canvas");
            break;
        case "stars":
            particle_class = PointyStarParticle;
            canvas = document.getElementById("background_canvas");
            break;
        default:
            break;
    }

    
    context = canvas.getContext("2d");
    canvas.width = context.canvas.clientWidth;
    
    canvas.height = context.canvas.clientHeight;
    background_animation_particles = [];
    for(let i = 0; i < Math.ceil((canvas.width*canvas.height)/5000); i++) {
        background_animation_particles.push(new particle_class({canvas}));
    }

    do_background_animation();
}

function stop_background_animation() {
    canvas = canvas || document.getElementById("foreground_canvas");
    context = context || canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    cancelAnimationFrame(background_animation);
    clearTimeout(background_animation_timeout);
}

function do_background_animation() {
    background_animation_timeout = setTimeout(() => {
        background_animation = requestAnimationFrame(do_background_animation);
        context.clearRect(0,0,canvas.width, canvas.height);
        for(let i = 0; i < background_animation_particles.length; i++) {
            background_animation_particles[i].draw();
        }
    }, 1000/60);
}

function set_light_based_background_color(is_sky_visible) {
    let background_color_value;
    let background_visibility;
    if(is_sky_visible) {
        background_visibility = (get_current_light_level()-40)/60;
        if(is_raining()) {
            background_color_value = window.getComputedStyle(document.body).getPropertyValue("--rain_background_color");
        } else {
            background_color_value = window.getComputedStyle(document.body).getPropertyValue("--default_background_color");
        }
    } else {
        background_visibility = get_current_light_level_for_roofed_location()/100;
        background_color_value = window.getComputedStyle(document.body).getPropertyValue("--indoor_background_color");
    }

    document.documentElement.style.setProperty('--background_color', background_color_value);
    document.documentElement.style.setProperty('--background_opacity', background_visibility);
}

function update_export_button_tooltip(time_passed, time_until_reward) {
    if(deferSimulationRender(update_export_button_tooltip, () => update_export_button_tooltip(...arguments))) return;
    if(time_passed > time_until_reward) {
        //just say reward is available
        export_button_tooltip.innerText = "Reward available!";
    } else {
        //calculate irl time needed until reward
        let time_needed = time_until_reward - time_passed;
        time_needed /= 1000;
        const seconds = Math.floor(time_needed%60);
        time_needed = Math.floor(time_needed/60);
        const minutes = Math.floor(time_needed%60);
        time_needed = Math.floor(time_needed/60);
        const hours = time_needed;

        export_button_tooltip.innerText = `Reward available in: ${hours}:${minutes}:${seconds} real time`;
    }
}

function update_backup_load_button(date_string){
    if(date_string) {
        backup_load_button.innerText = `Load the backup autosave [${date_string.replace(/[+-]\d{4}$/,"").replaceAll("_",":")}]`;
        backup_load_button.style["background-image"] = `var(--options_gradient);`;
        backup_load_button.style["background-color"] = "transparent";
        backup_load_button.style.color = "white";
        backup_load_button.style.cursor = "pointer";
    } else {
        backup_load_button.style["background-image"] = "none";
        backup_load_button.style["background-color"] = "#181818";
        backup_load_button.style.color = "gray";
        backup_load_button.style.cursor = "not-allowed";
    }
}

function update_other_save_load_button(date_string, is_dev) {
    if(is_dev) {
        other_save_load_button.innerText = `Import save from main version`;
    } else {
        other_save_load_button.innerText = `Import save from dev version`;
    }
    if(date_string !== undefined) {
        other_save_load_button.style["background-image"] = `var(--options_gradient);`;
        other_save_load_button.style["background-color"] = "transparent";
        other_save_load_button.style.color = "white";
        other_save_load_button.style.cursor = "pointer";
        if(date_string) {
            other_save_load_button.innerText += ` [${date_string.replaceAll("_",":")}]`;
        } else {
            other_save_load_button.innerText += ` [unknown date]`;
        }
    } else {
        other_save_load_button.style["background-image"] = "none";
        other_save_load_button.style["background-color"] = "#181818";
        other_save_load_button.style.color = "gray";
        other_save_load_button.style.cursor = "not-allowed";
    }
    
}

function hide_loading_screen() {
    document.getElementById("loading_screen").style.visibility = "hidden";
}

function set_loading_screen_versions(save_version) {
    const loading_screen = document.getElementById("loading_screen_version_info");
    const current_version = get_game_version();
    const older = !!save_version && is_a_older_than_b(save_version, current_version);
    set_HTML(loading_screen, `<a href="changelog.html" target="_blank" rel="noopener">${versionName()}. What’s new</a><br>${versionLine(save_version, current_version, older)}`);
}

function set_loading_screen_progress(message) {
    loading_progress_div.innerText = message;
}

function hide_loading_text() {
    document.getElementById("loading_screen_loading_text").classList.add("fade");
}

function set_loading_screen_success() {
    const loading_screen_errors_field = document.getElementById("loading_screen_status");
    loading_screen_errors_field.classList.remove('loading_screen_status_warnings');
    loading_screen_errors_field.classList.add('loading_screen_status_good');

    loading_screen_errors_field.innerText = 'No issues in the loading process :)';
}

function set_loading_screen_errors_warning() {
    const loading_screen_errors_field = document.getElementById("loading_screen_status");
    loading_screen_errors_field.classList.remove('loading_screen_status_warnings');
    loading_screen_errors_field.classList.add('loading_screen_status_errors');

    loading_screen_errors_field.innerText = 'An error has occured on loading! Please open the browser console to check for details and then let the developer know!';
}

function set_loading_screen_warnings_warning() {
    const loading_screen_errors_field = document.getElementById("loading_screen_status");
    loading_screen_errors_field.classList.add('loading_screen_status_warnings');
    loading_screen_errors_field.innerText = "A potential issue has occured on loading. Please open the browser console to check for details.";
}

function show_play_button() {
    const play_button = document.getElementById("loading_screen_play_button");
    play_button.classList.remove("none_display");
    play_button.classList.add("fade_in");
}

function set_play_button_text(text) {
    const play_button = document.getElementById("loading_screen_play_button");
    play_button.innerText = text;
}

/**
 * Toggles a specificed class for target 'element', removing it from any other element that might have had it.
 * If 'siblings_only' is true, class will be removed only from siblings
 * @param {Object} params
 * @param {HTMLElement} params.element
 * @param {Boolean} [params.siblings_only]
 * @param {String} params.class_name
 */
function toggle_exclusive_class({element, siblings_only=false, class_name}) {
    const elems = siblings_only?element.parentNode.querySelectorAll(`.${class_name}`):document.getElementsByClassName(class_name);
    const has_class = element.classList.contains(class_name);
    for(let i = 0; i < elems.length; i++) {
        elems[i].classList.remove(class_name);
    }

    if(!has_class) {
        element.classList.add(class_name);
    }
}
function remove_class_from_all(class_name) {
    const elems = document.getElementsByClassName(class_name);
    while(elems.length > 0) {
        elems.item(0).classList.remove(class_name);
    }
}

function is_element_above_x(element, x) {
    const rect = element.getBoundingClientRect();
    const rect2 = x.getBoundingClientRect();

    return rect.bottom <= rect2.top;
}

export {
    fill_action_box,
    start_activity_animation, end_activity_animation,
    update_displayed_trader, update_displayed_trader_inventory, update_displayed_character_inventory, sort_displayed_inventory,
    create_item_tooltip,
    update_displayed_money,
    log_message,
    clear_action_div,
    update_displayed_normal_location, update_displayed_combat_location, update_displayed_location_identity,
    log_loot, log_location_xp,
    update_displayed_equipment, update_displayed_health, update_displayed_stamina, update_displayed_stats, update_displayed_effects, update_displayed_effect_durations,
    capitalize_first_letter,
    format_money,
    update_displayed_time, update_displayed_temperature,
    update_displayed_character_xp,
    update_displayed_dialogue, update_displayed_textline_answer,
    exit_displayed_trade,
    start_activity_display, start_sleeping_display, show_sleep_note,
    create_new_skill_bar, update_displayed_skill_bar, update_displayed_skill_description, update_displayed_skill_level,
    update_displayed_skill_xp_gain,
    update_all_displayed_skills_xp_gain,
    clear_skill_bars,
    update_displayed_ongoing_activity,
    clear_skill_list,
    clear_message_log,
    remove_fast_travel_choice,
    create_new_bestiary_entry, update_bestiary_entry, update_bestiary_entry_killcount, clear_bestiary, update_bestiary_entry_tooltip,
    start_reading_display,
    sort_displayed_skills,
    update_displayed_xp_bonuses, update_displayed_stance_list, update_displayed_stamina_efficiency, 
    update_displayed_stance, update_displayed_faved_stances, update_stance_tooltip,
    update_gathering_tooltip,
    update_displayed_location_types,
    open_crafting_window, close_crafting_window,
    switch_crafting_recipes_page, switch_crafting_recipes_subpage,
    create_displayed_crafting_recipes, 
    update_displayed_component_choice, update_displayed_material_choice, 
    update_recipe_tooltip, update_displayed_crafting_recipes,
    update_item_recipe_visibility, update_item_recipe_tooltips,
    update_displayed_book, uncapitalize_first_letter,
    update_backup_load_button, update_other_save_load_button,
    start_game_action_display,
    set_game_action_finish_text,
    update_game_action_progress_bar, update_game_action_finish_button,
    update_displayed_storage, exit_displayed_storage, update_displayed_storage_inventory,
    update_location_icon, update_location_kill_count,
    skill_list,
    update_booklist_entry, booklist_entry_divs,
    add_quest_to_display, update_displayed_quest, update_displayed_quest_task, change_completed_quest_visibility, current_farm_order, pending_farm_trade,
    start_rain_animation, start_snow_animation, start_stars_animation, stop_background_animation,
    update_displayed_total_price,
    skill_category_order,
    update_export_button_tooltip,
    update_displayed_reputation,
    hide_loading_screen, set_loading_screen_versions, set_loading_screen_errors_warning, 
    set_loading_screen_progress, hide_loading_text, show_play_button, set_loading_screen_warnings_warning, set_play_button_text,
    create_floating_effect,
    update_fav_display,
    update_displayed_item_log,
    set_HTML,
    set_light_based_background_color,
    reset_message_log_for_life,
    unassign_dynamic_messages,
    fill_character_bio, create_race_tooltip, create_height_tooltip, create_gender_tooltip,
    insert_HTML, clear_HTML_content,
    add_achievement_to_display, update_displayed_achievements, sort_displayed_achievements,
    remove_displayed_notification, notification_sources,
    dialogue_div_to_talkable
}
