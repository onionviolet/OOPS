import {registerDomain} from './domain_registry.js';
import {recoverTradeRequests} from './shop_restock.js';
import {harvestGroups,harvestChange} from './harvest_sale.js';
import {showHarvestOffers,showTradeSummary,showTradeReview} from './ui/harvest_sale.js';
import {rawHarvestGrade} from './harvest.js';
"use strict";

import { update_displayed_trader, update_displayed_trader_inventory, 
         update_displayed_character_inventory, exit_displayed_trade, update_displayed_money, update_displayed_total_price, log_message, pending_farm_trade, displayItemName } from "./display.js";
import { character } from "./data/character.js";
import { skills } from "./data/skills.js";
import { getItemFromKey, item_templates } from "./items.js";
import { add_to_sold, calculate_total_saturation, capped_at, equipment_capped_at, group_key_prefix, remove_from_sold } from "./market_saturation.js";
// Host callbacks are injected by main.js (bindTradeHost) so trade.js never imports main.js (AR5).
const host={};
export function bindTradeHost(callbacks) {Object.assign(host,callbacks);}
import {current_location} from "./runtime_state.js";
import { round_item_price } from "./misc.js";
import {readInventoryOwner} from "./acquisition.js";
import {loot_sold_count} from "./market_saturation.js";
import {tradeQuoteFingerprint} from "./native_trade_transaction.js";
import NPCRegistry from "./data/npcs.js";
import {isStaple, unitPrice, lineValue, explainQuote, stapleIds, shelfOwner} from './regional_prices.js';
import {seePrices, remembered} from "./economy_standing_domain.js";
import {memoryNote} from './regional_prices.js';
import {termsFor, recordTrade, bindStandingHost, noteShopVisit, shopMemory} from "./economy_standing_domain.js";
import {shopGreeting, pickStockNews} from "./shop_greeting.js";
import {address, drawU32, indexFromU32} from "./gen_kit.js";
import {createPriceDetails} from "./economy_standing_ui.js";
import {addPurse} from "./economy_domain.js";
import {socialContest, scaleByMargin} from "./social_contest.js";
import {gamePeekRoot, STREAMS, gameKeyedRandom} from "./seeded_streams.js";
import {current_game_time, materialStamp} from "./game_time.js";
import {moneyText} from './reveal_chain.js';
import {shortName} from './trade_notice.js';
import {presenceOf} from './living_village/view.js';

let current_trader = null;
let current_quote = null;
// A subset of to_sell, solely to undo the grouped picks without touching
// goods a player picked by hand. Nothing here transfers or persists stock.
const harvestPicks=new Map();
const availableHarvests=()=>harvestGroups(character.getItems(),to_sell.items,harvestPicks,host.canOfferHarvest);
const tradeUnits=rows=>rows.reduce((n,row)=>n+row.count,0);

function refreshHarvestOffers(){
    const list=document.getElementById('trade_harvest_list'),toggle=document.getElementById('trade_harvest_toggle');
    const summary=document.getElementById('trade_pending_counts'),price=document.getElementById('trade_price_text');
    if(!list||!toggle||!summary||!price)return;
    const groups=current_trader?availableHarvests():new Map();
    const total=to_sell.value-(current_quote?.marketLife.quote.total??0);
    const short=current_trader&&total+character.money<0 ? moneyText(-total-character.money) : '';
    const accept=document.getElementById('accept_trade_button');
    // Keep the native refusal reachable. A short offer can be repaired in place.
    accept?.setAttribute('aria-disabled',String(!!short));
    if(short)accept?.setAttribute('aria-describedby',price.id);
    else accept?.removeAttribute('aria-describedby');
    showHarvestOffers(list,toggle,groups,changeHarvestOffer);
    showTradeSummary(summary,price,groups,current_trader?{
        delivery:pending_farm_trade(),
        buy:tradeUnits(to_buy.items),sell:tradeUnits(to_sell.items),total,short,
        purchase:to_buy.items.length===1?describeTradePick(to_buy.items[0]).name:null,
        offer:to_sell.items.length===1?describeTradePick(to_sell.items[0]).name:null
    }:{});
    showTradeReview(summary,{
        buy:current_trader?to_buy.items:[],sell:current_trader?to_sell.items:[],
        describe:describeTradePick,undo:undoTradePick
    });
}
function describeTradePick(row){
    const item=getItemFromKey(row.item_key);
    const name=displayItemName(item),grade=rawHarvestGrade(item);
    const at=item.materialLineage?.history.at(-1)?.at;
    const batch=' · batch '+at;
    const stamped=Number.isSafeInteger(at)&&name.endsWith(batch);
    return {
        name:grade?displayItemName(item_templates[item.id]):stamped?name.slice(0,-batch.length):name,
        grade:grade||(item.use_quality&&item.quality?item.quality+'%':''),
        when:stamped?materialStamp(at):'',full:name
    };
}
function undoTradePick(buying,row,count){
    // A sold-out, cancelled or replaced line must never hit a different lot
    // at the same position. Use the ordinary one-unit removal and reprice.
    if(!current_trader||!(buying?to_buy:to_sell).items.includes(row)||row.count!==count)return;
    const remove=buying?remove_from_buying_list:remove_from_selling_list;
    remove({item_key:row.item_key,count:1});
    update_displayed_trader_inventory();
    update_displayed_character_inventory({is_trade:true});
}
function changeHarvestOffer(kind,grade,shown){
    if(!current_trader)return;
    const current=availableHarvests().get(kind);
    const request=harvestChange(shown,grade?current?.grades.get(grade):current);
    if(!request){
        refreshHarvestOffers();
        sayTradeReason('Those harvests changed. Check the new counts. Your picks stayed the same.');
        return;
    }
    for(const row of request.items){
        if(request.undo)unstageSale(row);
        else{
            stageSale(row);
            harvestPicks.set(row.item_key,row.count);
        }
    }
    sayTradeReason();
    calculate_total_values();
    update_displayed_trader_inventory();
    update_displayed_character_inventory({is_trade:true});
}
let restockReview = false;
let current_bread_subtotal=0, use_market_coupon=false;
// Standing terms for the open vendor (G41). Part of the quote, so a change before accept reads as stale.
let current_terms=null;
// "Talk the price down" (W10-B): the sway channel as one contest per vendor per day. In-memory only, no save slice: the draw is keyed on
// (save root, vendor, day), so reloading and asking again gives the same answer. Dials: a win trims the buy price by 2% to 8% by margin
// (Haggling already lowers the margin, so this stays small); a loss changes nothing and the vendor will not be asked again that day.
export const TALK_DIALS=Object.freeze({minCut:{value:0.02,why:'A scraped win is a coin or two, never a gift.'},maxCut:{value:0.08,why:'The best talk still leaves the vendor a margin; Haggling already carries the big discount.'},
    percentPerNotch:{value:0.04,why:'A vendor who already prices you 4% kindly reads as one notch warmer.'},bigStakes:{value:200,why:'A basket over 200 coins is a harder ask; over 1000 harder again.'}});
const talks=new Map();
const talkKey=()=>`${current_trader}:${current_game_time.day_count}`;
const round4=n=>Math.round(n*10000)/10000;
const talkCut=r=>scaleByMargin(r,TALK_DIALS.minCut.value,TALK_DIALS.maxCut.value);
function talkTerms(terms){
    const r=talks.get(talkKey());if(!terms||!r)return terms;
    const cut=talkCut(r),part={id:'talk',label:r.won?'You talked the price down':'You tried to talk the price down',sell:1,buy:round4(1-cut),why:r.won?'Your case landed this visit.':'They would not move; asking again today will not change it.'};
    return {...terms,parts:[...terms.parts,part],buy:round4(terms.buy*(1-cut))};
}
function shopTerms(){
    return talkTerms(termsFor(current_location.market_region,current_trader,character.reputation));
}
function talkOffer(){
    if(!current_trader||current_terms?.closed)return null;
    const done=talks.get(talkKey());if(done)return {done};
    const disposition=Math.round((1-current_terms.buy)/TALK_DIALS.percentPerNotch.value);
    const stakes=to_buy.value>=1000?2:to_buy.value>=TALK_DIALS.bigStakes.value?1:0;
    return {actor:{id:'player',rows:[{skill_id:'Haggling',level:skills.Haggling.getCurrentLvl()}]},target:{id:current_trader,name:'The vendor',disposition},stakes};
}
function talkPrice(){
    const offer=talkOffer();if(!offer||offer.done)return;
    const result=socialContest({streams:{root:gamePeekRoot()},period:current_game_time.day_count},{actor:offer.actor,target:offer.target,channel:'sway',stakes:offer.stakes});
    talks.set(talkKey(),result);log_message(result.won?`${result.text} You shave ${Math.round(talkCut(result)*1000)/10}% off the price.`:result.text,'message_critical');
    update_displayed_total_price(calculate_total_values());
    update_displayed_trader_inventory();
}
bindStandingHost({addCoins:(n,source)=>{addPurse(character,n,source);update_displayed_money();},coins:()=>character.money,log:text=>log_message(text,'message_critical')});
const to_sell = {value: 0, items: [], groups: {}};
const to_buy = {value: 0, items: [], groups: {}};

/*
{
    items: [],
    value: Number,
    groups: {
        group_key: {
            count: [] //index = group tier
            needs_resort: Boolean
            unsorted: [] //same as items ({item_key:item_count}) but split by groups
            sorted: [] //'unsorted' but sorted by tier and then value
            group_value: Number
        },
    }
}
*/

class TradeGroupContent {
    constructor(group_tier) {
        this.count = new Array(group_tier + 1).fill(0),
        this.needs_resort = false,
        this.unsorted = [],
        this.sorted = [],
        this.group_value = 0;
    }
}

function set_current_trader(trader_key) {
    current_trader = trader_key;
    current_terms = null;
}

/**
 * 
 * @param {String} trader_key 
 */
function start_trade(trader_key) {
    // H8: a cause can shut a street for a few days; say why and do not open the shop.
    const shut=termsFor(current_location.market_region,trader_key,character.reputation).closed;
    if(shut){log_message(`The shop is shut to you. ${shut.why} It reopens in ${shut.daysLeft} day(s).`,'message_critical');return;}
    const away=presenceOf(trader_key)?.reason;
    if(away){log_message(`Nobody is minding the shop. ${away}`,'notification');return;}
    restockReview=false;setRestockNotice();
    host.interruptP23NativeWork();use_market_coupon=false;
    NPCRegistry.get(trader_key).refreshTraderInventory(host.get_context());
    current_trader = trader_key;
    noteShopVisit(trader_key);
    current_terms=shopTerms();
    sayGreeting(trader_key, host.get_context());
    seeShelfPrices();
    
    update_displayed_trader();
    update_displayed_character_inventory({is_trade: true});
    calculate_total_values();
}

function cancel_trade() {
    harvestPicks.clear();
    restockReview=false;setRestockNotice();
    current_quote = null;use_market_coupon=false;current_bread_subtotal=0;
    const details=document.getElementById('trade_quote_details');
    if(details)details.open=false;

    to_buy.items = [];
    to_buy.groups = {};
    to_buy.value = 0;
    to_sell.items = [];
    to_sell.groups = {};
    to_sell.value = 0;

    // A settled trade may have changed standing before the next pick.
    if(current_trader)calculate_total_values();
    update_displayed_character_inventory({is_trade: true});
    update_displayed_trader_inventory();
}

// ---- regional staples (XWR17, ECR3-ECR5): one price function for a staple on a regional shelf ----------------
// The shelf count is the cause of scarcity, so the shortage cause is divided out of the terms for these goods (ECR4).
const regionalDraw = key => gameKeyedRandom(STREAMS.market, key);
const withoutShortage = terms => { const p = terms.parts.find(x => x.cause === 'shortage'); return p ? {buy: terms.buy / p.buy, sell: terms.sell / p.sell} : {buy: terms.buy, sell: terms.sell}; };
const plainGood = item => item.getInventoryKey?.() === JSON.stringify({id: item.id});
const haggleLeft = trader => trader.profit_margin > 1 ? (trader.getProfitMargin(current_location.market_region) - 1) / (trader.profit_margin - 1) : 1;
// Goods whose stock and price belong to somebody in the Village: one price a piece, his own.
const ownedBy = item => current_trader && plainGood(item) ? shelfOwner(current_trader, item.id) : null;
const ownedUnit = (item, side) => ownedBy(item)?.unit(item.id, side, {haggle: haggleLeft(NPCRegistry.get(current_trader).getTraderComponent()), terms: withoutShortage(current_terms ?? shopTerms())}) ?? null;
const ownedTotal = (rows, side) => rows.reduce((n, row) => { const unit = ownedUnit(getItemFromKey(row.item_key), side); return unit === null ? n : n + unit * row.count; }, 0);
/** He buys these with his own coin. Trims an offer to what his purse and this basket will cover, and says so. */
function trimToPurse(row, item) {
    const owner = ownedBy(item), unit = owner && ownedUnit(item, 'sell'), purse = owner?.purse();
    if(!owner || purse == null || !(unit > 0)) return;
    const most = Math.max(0, Math.floor((purse + ownedTotal(to_buy.items, 'buy') - ownedTotal(to_sell.items, 'sell')) / unit));
    if(row.count <= most) return;
    row.count = most;
    sayTradeReason(`${shortName(NPCRegistry.get(current_trader).getName())} has ${moneyText(purse)} left to buy bread, flour and grain with${most ? `, so he takes ${most}` : ''}.`);
}
function regionalCtx(item) {
    if(!current_trader || !isStaple(current_trader, item.id) || !plainGood(item)) return null;
    const trader = NPCRegistry.get(current_trader).getTraderComponent();
    const terms = current_terms ?? shopTerms();
    const haggle = haggleLeft(trader);
    return {vendorId: current_trader, goodId: item.id, base: item.getBaseValue(), stock: trader.getTradeInventory()[item.getInventoryKey()]?.count ?? 0,
        day: current_game_time.day_count, season: current_game_time.getSeason(), draw: regionalDraw, haggle, terms: withoutShortage(terms)};
}
// ECR4. A shelf price is a one-unit line before basket discounts. Use the
// same rounding order and standing as the actual offer, including for gear.
function lineMultiplier(side){
    const terms=current_terms??shopTerms();
    return side==='sell'?terms.sell:
        NPCRegistry.get(current_trader).getTraderComponent().getProfitMargin(current_location.market_region)*terms.buy;
}
function tradeLine(item,side,count,sold=0,bought=0){
    const own=ownedUnit(item,side);
    if(own!==null)return own*count;
    const ctx=regionalCtx(item);
    if(ctx)return lineValue({...ctx,side,count}).total;
    const sell=side==='sell';
    return item.getValueOfMultiple({
        additional_traded_count:sell?sold:-bought,
        stop_multiplier_at:Math.max(0,sold-bought+(sell?count:-count)),
        count,region:current_location.market_region,price_multiplier:lineMultiplier(side),is_selling:sell,
    });
}
export function tradeUnit(item,side){
    return tradeLine(item,side,1);
}
export function unsaturatedUnit(item,side){
    return item.saturates_market&&!regionalCtx(item)&&!ownedBy(item)?round_item_price(item.getBaseValue()*lineMultiplier(side)):null;
}
/** Unit price the stall quotes now for a regional staple, or null (lists and tooltips call this). */
export function regionalUnit(item, side) { const own = ownedUnit(item, side); if(own !== null) return own; const ctx = regionalCtx(item); return ctx ? unitPrice({...ctx, side}).price : null; }
const OTHER_PLACE = {Village: 'Slums', Slums: 'Village'};
/** The shelf note: what each staple costs here and why, plus what you remember of the other place (a guess, never live). */
function renderPriceNotes() {
    const list = document.getElementById('trade_price_notes'); if(!list) return;
    const rows = current_trader ? regionalNotes(current_trader) : [];
    if(!rows.length) { list.hidden = true; list.replaceChildren(); return; }
    const place = current_location.market_region, other = OTHER_PLACE[place], now = current_game_time.day_count;
    list.replaceChildren(...rows.map(n => {
        const item = getItemFromKey(JSON.stringify({id: n.goodId})), li = document.createElement('li');
        li.dataset.priceGood = n.goodId; li.dataset.priceMood = n.mood;
        const buy = regionalUnit(item, 'buy'), sell = regionalUnit(item, 'sell');
        const head = `${n.goodId}: ${n.mood === 'steady' ? 'ordinary price' : `${n.mood} here`}. You pay ${moneyText(buy)}, he pays ${moneyText(sell)}.`; // UIC190: the purse's format, so a price is not read as a count
        const why = [...n.reasons, n.stock > 0 && n.reasons.length === 0 ? `${n.stock} on the shelf.` : ''].filter(Boolean).join(' ');
        const seen = other ? remembered(other, JSON.stringify({id: n.goodId})) : null;
        const away = seen ? ` ${memoryNote({place: other, goodId: n.goodId, price: seen.price, ageDays: seen.ageDays, money: moneyText})}` : '';
        li.textContent = `${head} ${why}${away}`.replace(/\s+/g, ' ').trim();
        return li;
    }));
    list.hidden = false;
}
/** Remember what the shelf showed you today. */
function seeShelfPrices() {
    const rows = regionalNotes(current_trader).map(n => ({key: JSON.stringify({id: n.goodId}), label: n.goodId, price: regionalUnit(getItemFromKey(JSON.stringify({id: n.goodId})), 'buy')}));
    if(rows.length) seePrices(current_location.market_region, rows);
}
/** Why the keeper's price is what it is, for the shelf note: one row per staple he stocks, as he would tell it. */
export function regionalNotes(trader_key = current_trader) {
    if(!trader_key) return [];
    const trader = NPCRegistry.get(trader_key).getTraderComponent(), day = current_game_time.day_count, season = current_game_time.getSeason();
    return stapleIds(trader_key).map(goodId => shelfOwner(trader_key, goodId)?.note(goodId) ?? explainQuote({vendorId: trader_key, goodId, stock: trader.getTradeInventory()[JSON.stringify({id: goodId})]?.count ?? 0, day, season, draw: regionalDraw}));
}

function readTradeQuote() {
    return {vendorId: current_trader, region: current_location.market_region,
        buy: to_buy.items.map(({item_key, count}) => ({item_key, count})),
        sell: to_sell.items.map(({item_key, count}) => ({item_key, count})),
        buyValue: to_buy.value, breadSubtotal:current_bread_subtotal, sellValue: to_sell.value, ...(current_favor?{favor:current_favor}:{}), money: character.money,
        marketLife:host.previewP23MarketPurchase(current_trader,{buySubtotal:to_buy.value,breadSubtotal:current_bread_subtotal,buyUnits:to_buy.items.reduce((n,row)=>n+row.count,0),useCoupon:use_market_coupon}),
        margin: NPCRegistry.get(current_trader).getTraderComponent().getProfitMargin(current_location.market_region),
        standing: current_terms,
        player: readInventoryOwner(character.getItems()),
        vendor: readInventoryOwner(NPCRegistry.get(current_trader).getTraderInventory()),
        market: structuredClone(loot_sold_count),
        village: {buy: ownedTotal(to_buy.items, 'buy'), sell: ownedTotal(to_sell.items, 'sell')}};
}

function accept_trade() {
    if(restockReview) {
        restockReview=false;calculate_total_values();
        throw new Error('The shop restocked. Review the updated selection and prices, then accept again.');
    }
    if(!current_trader || !to_buy.items.length && !to_sell.items.length) return;
    const quoted = current_quote;
    calculate_total_values();
    if([...harvestPicks.keys()].some(k=>!host.canOfferHarvest(k))){
        sayTradeReason('A selected harvest is now protected. Undo its offer or cancel your picks. Nothing traded.');
        return;
    }
    // Repricing is read-only. Keep selections and the new quote on a stale or
    // failed command so the player can review and retry it.
    if(!quoted || tradeQuoteFingerprint(quoted) !== tradeQuoteFingerprint(current_quote)) {
        update_displayed_total_price(to_sell.value - current_quote.marketLife.quote.total);
        throw new Error("Trade quote changed. Review the refreshed price before accepting again.");
    }
    host.commitNativeTrade(quoted, current_quote);
    const region=current_location.market_region;
    const top=[...quoted.buy].sort((a,b)=>get_item_value(b)-get_item_value(a))[0];
    recordTrade({region,vendorId:quoted.vendorId,sellValue:quoted.sellValue,buyValue:quoted.buyValue,bought:top?getItemFromKey(top.item_key).name:null,
        seen:[...quoted.sell,...quoted.buy].map(({item_key})=>{const item=getItemFromKey(item_key);
            return {key:item_key,label:item.name||item_key,price:regionalUnit(item,'sell')??item.getValue({region})};})});
    const grouped=harvestPicks.size>0;
    cancel_trade();
    if(grouped){
        const sold=tradeUnits(quoted.sell),bought=tradeUnits(quoted.buy),net=character.money-quoted.money;
        const change=net<0?'Paid '+moneyText(-net):net>0?'Received '+moneyText(net):'Even trade';
        sayTradeReason(bought?`Sold ${sold} · Bought ${bought} · ${change}.`:
            `Sold ${sold} ${sold===1?'item':'goods'} for ${moneyText(quoted.sellValue)}.`);
    }
    update_displayed_money();
}

function exit_trade() {
    harvestPicks.clear();
    restockReview=false;setRestockNotice();document.getElementById('trade_price_notes')?.setAttribute('hidden','');
    current_quote = null;
    current_favor = null;document.getElementById('trade_favor')?.remove();
    current_trader = null;
    current_terms = null;
    refreshHarvestOffers();
    for(const id of ['trade_stock_options','trade_quote_details']){
        const detail=document.getElementById(id);
        if(detail)detail.open=false;
    }
    to_buy.items = [];
    to_buy.groups = {};
    to_buy.value = 0;
    to_sell.items = [];
    to_sell.groups = {};
    to_sell.value = 0;
    exit_displayed_trade();
    update_displayed_character_inventory();
}

/**
 * @param {} selected_item 
 * {item_key: {string with value of data- attribute, which is supposed to be an inventory key}, count: Number}
 * @returns {Number} change of trade value
 */
function add_to_buying_list(selected_item) {
    // Keep caller requests separate from grouped trade state (Zorakir c079925, MIT).
    selected_item = {...selected_item};
    const item = getItemFromKey(selected_item.item_key);
    const {group_key, group_tier} = item.getMarketSaturationGroup();
    const present_item = to_buy.items.find(a => a.item_key === selected_item.item_key);
    
    let actual_number_to_add = selected_item.count;
    let item_count_in_trader = NPCRegistry.get(current_trader).getTraderInventory()[selected_item.item_key].count;
    // FBK3/FBK4: a press that adds nothing, or less than asked, says why in the trade view's status line.
    const wanted = selected_item.count, inBasket = present_item?.count || 0, left = item_count_in_trader - inBasket;
    if(left > 0 && left < wanted) sayTradeReason(`${NPCRegistry.get(current_trader).name} has only ${left} more ${item.name.toLowerCase()}.`);
    else sayTradeReason('');

    if(present_item) { //there's already some in to_buy
        if(item_count_in_trader - present_item.count < selected_item.count) {
            //trying to buy more than trader has left, so just put all in the buy list
            actual_number_to_add = item_count_in_trader - present_item.count;
            present_item.count = item_count_in_trader;
        } else {
            present_item.count += actual_number_to_add;
        }

        to_buy.groups[group_key].count[group_tier] += actual_number_to_add;
        to_buy.groups[group_key].unsorted.find(x => selected_item.item_key === x.item_key).count += actual_number_to_add;
        //no need to increase value in sorted, it's part of the same object and will be affected
    } else { //it's not yet in to_buy
        if(item_count_in_trader < selected_item.count) { 
            //trader has not enough: buy all available
            selected_item.count = item_count_in_trader;
        }

        if(!to_buy.groups[group_key]) {
            to_buy.groups[group_key] = new TradeGroupContent(group_tier);
        } else if(to_buy.groups[group_key].count.length < (group_tier + 1)) {
            to_buy.groups[group_key].count.push(...new Array(group_tier + 1 - to_buy.groups[group_key].count.length).fill(0));
        }

        to_buy.items.push(selected_item);
        to_buy.groups[group_key].unsorted.push({...selected_item});

        //increase overall tier count, mark as needing a resorting
        to_buy.groups[group_key].count[group_tier] += selected_item.count;
        to_buy.groups[group_key].needs_resort = true;
    }

    return calculate_total_values();
}

/**
 * @param {} selected_item 
 * {item_key: {string with value of data- attribute}, count: Number}
 * @returns {Number} change of trade value
 */
function remove_from_buying_list(selected_item) {
    const item = getItemFromKey(selected_item.item_key);
    const {group_key, group_tier} = item.getMarketSaturationGroup();

    let actual_number_to_remove = selected_item.count;
    
    const present_item = to_buy.items.find(a => a.item_key === selected_item.item_key);
    if(present_item?.count < actual_number_to_remove) {
        actual_number_to_remove = present_item.count;
    }

    //trying to remove something not in list -> error
    if(!to_buy.groups[group_key] || to_buy.groups[group_key].count.length < (group_tier + 1)) {
        throw new Error(`Tried to remove an item of trade group '${group_key}:${group_tier}' from the buying list, but nothing of such group was present in it!`);
    }
    //trying to remove more than present -> error
    if(to_buy.groups[group_key].count[group_tier] < actual_number_to_remove) {
        throw new Error(`Tried to remove an item of trade group '${group_key}:${group_tier}' from the buying list, but provided count of '${actual_number_to_remove}' would lead to a negative number!`);
    }

    if(present_item?.count > selected_item.count) { //more than to remove, use the provided count
        present_item.count -= actual_number_to_remove;
        to_buy.groups[group_key].unsorted.find(x => selected_item.item_key === x.item_key).count -= actual_number_to_remove;
        //no need to decrease value in sorted, it's part of the same object and will be affected
    } else { //less than to remove, so just remove all
        actual_number_to_remove = present_item.count;
        present_item.count = 0;

        to_buy.items.splice(to_buy.items.indexOf(present_item), 1);
        to_buy.groups[group_key].unsorted = to_buy.groups[group_key].unsorted.filter(x => selected_item.item_key !== x.item_key);
        to_buy.groups[group_key].sorted = to_buy.groups[group_key].sorted.filter(x => selected_item.item_key !== x.item_key);
    }

    to_buy.groups[group_key].count[group_tier] -= actual_number_to_remove;

    return calculate_total_values();
}

function is_in_trade() {
    return Boolean(current_trader);
}

function add_to_selling_list(selected_item) {
    stageSale(selected_item);
    return calculate_total_values();
}
function stageSale(selected_item) {
    selected_item = {...selected_item};
    const item = getItemFromKey(selected_item.item_key);
    trimToPurse(selected_item, item);
    if(selected_item.count <= 0) return;
    const {group_key, group_tier} = item.getMarketSaturationGroup();

    const present_item = to_sell.items.find(a => a.item_key === selected_item.item_key);
    //find if item is already present in the sell list

    let item_count_in_player = character.getItems()[selected_item.item_key].count;

    if(present_item) {
        //item present in to_sell -> increase its count, up to what player has in inventory

        if(item_count_in_player - present_item.count < selected_item.count) {
            //trying to sell more that remains in inventory, so just add everything
            selected_item.count = item_count_in_player - present_item.count;
            present_item.count = item_count_in_player;
        } else {
            present_item.count += selected_item.count;
        }

        //increase overall tier count and specific counts in unsorted and sorted
        to_sell.groups[group_key].count[group_tier] += selected_item.count;
        to_sell.groups[group_key].unsorted.find(x => selected_item.item_key === x.item_key).count += selected_item.count;
        //no need to increase value in sorted, it's part of the same object and will be affected
    } else { 
        //item not present in to_sell, add it and do other necessary stuff

        if(item_count_in_player < selected_item.count) { 
            //character has not enough: sell all available
            selected_item.count = item_count_in_player;
        }

        if(!to_sell.groups[group_key]) {
            to_sell.groups[group_key] = new TradeGroupContent(group_tier);
        } else if(to_sell.groups[group_key].count.length < (group_tier + 1)) {
            to_sell.groups[group_key].count.push(...new Array(group_tier + 1 - to_sell.groups[group_key].count.length).fill(0));
        }

        to_sell.items.push(selected_item);
        to_sell.groups[group_key].unsorted.push({...selected_item});

        //increase overall tier count, mark as needing a resorting
        to_sell.groups[group_key].count[group_tier] += selected_item.count;
        to_sell.groups[group_key].needs_resort = true;
    }
}

function remove_from_selling_list(selected_item) {
    unstageSale(selected_item);
    return calculate_total_values();
}
function unstageSale(selected_item) {
    const item = getItemFromKey(selected_item.item_key);
    const {group_key, group_tier} = item.getMarketSaturationGroup();

    let actual_number_to_remove = selected_item.count;

    const present_item = to_sell.items.find(a => a.item_key === selected_item.item_key);
    if(present_item?.count < actual_number_to_remove) {
        actual_number_to_remove = present_item.count;
    }

    //trying to remove something not in list -> error
    if(!to_sell.groups[group_key] || to_sell.groups[group_key].count.length < (group_tier + 1)) {
        throw new Error(`Tried to remove an item of trade group '${group_key}:${group_tier}' from the selling list, but nothing of such group was present in it!`);
    }
    //trying to remove more than present -> error
    if(to_sell.groups[group_key].count[group_tier] < actual_number_to_remove) {
        throw new Error(`Tried to remove an item of trade group '${group_key}:${group_tier}' from the selling list, but provided count of '${actual_number_to_remove}' would lead to a negative number!`);
    }
    
    if(present_item?.count > selected_item.count) { //more than to remove, use the provided count
        present_item.count -= actual_number_to_remove;
        to_sell.groups[group_key].unsorted.find(x => selected_item.item_key === x.item_key).count -= actual_number_to_remove;
        //no need to decrease value in sorted, it's part of the same object and will be affected
    } else { //less than to remove, so just remove all
        actual_number_to_remove = present_item.count;
        present_item.count = 0;

        to_sell.items.splice(to_sell.items.indexOf(present_item), 1);
        to_sell.groups[group_key].unsorted = to_sell.groups[group_key].unsorted.filter(x => selected_item.item_key !== x.item_key);
        to_sell.groups[group_key].sorted = to_sell.groups[group_key].sorted.filter(x => selected_item.item_key !== x.item_key);
    }

    to_sell.groups[group_key].count[group_tier] -= actual_number_to_remove;
    const left=(harvestPicks.get(selected_item.item_key)??0)-actual_number_to_remove;
    if(left>0)harvestPicks.set(selected_item.item_key,left);
    else harvestPicks.delete(selected_item.item_key);
}

function add_to_trader_inventory(trader_key, items) {
    NPCRegistry.get(trader_key).addToTraderInventory(items);

    if(current_trader === trader_key) {
        update_displayed_trader_inventory();
    }
}

function remove_from_trader_inventory(trader_key, items) {
    NPCRegistry.get(trader_key).removeFromTraderInventory(items);
    
    if(current_trader === trader_key) {
        update_displayed_trader_inventory();
    }
}

/**
 * calculates total values of to_sell and to_buy, taking market saturation into account
 */
let current_favor=null;
// On a kept day some traders pay as if their shelf were empty. The units that gain most go first.
function shelfFavor(lines,left) {
    if(!(left>0))return null;
    const favor={left,units:0,extra:0};
    const gains=lines.map(l=>{
        const full=unsaturatedUnit(l.item,'sell'),n=Math.min(left,l.count);
        return full===null?null:{...l,full,each:(full*n-tradeLine(l.item,'sell',n,l.sold_saturation,l.bought_saturation))/n};
    }).filter(g=>g?.each>0).sort((a,b)=>b.each-a.each);
    for(const g of gains){
        const n=Math.min(left-favor.units,g.count);
        if(!n)break;
        favor.units+=n;
        favor.extra+=Math.max(0,Math.round(g.full*n-tradeLine(g.item,'sell',n,g.sold_saturation,g.bought_saturation)));
    }
    return favor;
}

function calculate_total_values() {
    /*
        {
            items: [],
            value: Number,
            groups: {
                group_key: {
                    count: [] //index = group tier
                    needs_resort: Boolean
                    unsorted: [] //same as items but split by groups
                    sorted: [] //'unsorted' but sorted by tier and then value
                    group_value: Number
                },
            }
        }
    */
    const traded_groups = {buying_precalculated: {}, selling: {}, buying: {}};
    to_buy.value = 0;
    to_sell.value = 0;
    current_bread_subtotal=0;
    current_terms=shopTerms();
    const sold_lines=[];


    ///////////////////////////////////////////////
    //precalculate buying count for use in selling
    //selling count for use in buying will be just calculated in selling, so no need

    Object.keys(to_buy.groups).forEach(group_key => {
        if(!traded_groups.buying_precalculated[group_key]) {
            traded_groups.buying_precalculated[group_key] = [];
        }

        for(let i = 0; i < to_buy.groups[group_key].sorted.length; i++) {
            const item = getItemFromKey(to_buy.groups[group_key].sorted[i].item_key);
            const {group_tier} = item.getMarketSaturationGroup();

            //array too short compared to tier: push a spreaded array with the length of how much is missing, filled with zeroes
            if(traded_groups.buying_precalculated[group_key].length < group_tier + 1) {
                traded_groups.buying_precalculated[group_key].push(...new Array(group_tier + 1 - traded_groups.buying_precalculated[group_key].length).fill(0));
            }

            //and then just increase tier count
            traded_groups.buying_precalculated[group_key][group_tier] += to_buy.groups[group_key].sorted[i].count;
        }
    });

    ///////////////////////////////////////////////////////
    //go through both categories and calculate their values

    Object.keys(to_sell.groups).forEach(traded_group_key => {
        to_sell.groups[traded_group_key].group_value = 0;
        traded_groups.selling[traded_group_key] = [];

        if(to_sell.groups[traded_group_key].needs_resort) {
            to_sell.groups[traded_group_key].sorted = to_sell.groups[traded_group_key].unsorted.sort((a,b) => sort_traded_items(a,b));

            to_sell.groups[traded_group_key].needs_resort = false;
        }

        
        for(let i = 0; i < to_sell.groups[traded_group_key].sorted.length; i++) {
            const item = getItemFromKey(to_sell.groups[traded_group_key].sorted[i].item_key);
            const {group_tier, group_key} = item.getMarketSaturationGroup();

            let trade_cap;
            if(group_key.startsWith(group_key_prefix)) {
                trade_cap = equipment_capped_at;
            } else {
                trade_cap = capped_at;
            }

            //grab both saturations beforehand, to avoid unnecessary recalc (those are not total, just for current trade)
            const sold_saturation = calculate_total_saturation({sold_by_tier: traded_groups.selling[traded_group_key], target_tier: group_tier, cap: trade_cap});
            const bought_saturation = calculate_total_saturation({sold_by_tier: traded_groups.buying_precalculated[traded_group_key], target_tier: group_tier, cap: trade_cap});

            /*
            increase value by value of however many there is of specific item
            additional traded count: what's being sold from same group (and is already processed)
            stop_multiplier_at: difference in counts, as only count over that difference should be subject to saturation
            */
            const count=to_sell.groups[traded_group_key].sorted[i].count;
            to_sell.groups[traded_group_key].group_value+=tradeLine(item,'sell',count,sold_saturation,bought_saturation);
            sold_lines.push({item,count,sold_saturation,bought_saturation});

            //array too short compared to tier: push a spreaded array with the length of how much is missing, filled with zeroes                        
            if(traded_groups.selling[traded_group_key].length < group_tier + 1) {
                traded_groups.selling[traded_group_key].push(...new Array(group_tier + 1 - traded_groups.selling[traded_group_key].length).fill(0));
            }

            //and then just increase tier count so that other stuff can take already processed items into account
            //also used for processing of to_buy
            traded_groups.selling[traded_group_key][group_tier] += to_sell.groups[traded_group_key].sorted[i].count;
        }

        to_sell.value += to_sell.groups[traded_group_key].group_value;
    });
    current_favor=shelfFavor(sold_lines,host.sellFavor?.(current_trader)??0);
    to_sell.value+=current_favor?.extra??0;

    Object.keys(to_buy.groups).forEach(traded_group_key => {
        to_buy.groups[traded_group_key].group_value = 0;

        traded_groups.buying[traded_group_key] = [];

        if(to_buy.groups[traded_group_key].needs_resort) {
            to_buy.groups[traded_group_key].sorted = to_buy.groups[traded_group_key].unsorted.sort((a,b) => sort_traded_items(a,b));

            to_buy.groups[traded_group_key].needs_resort = false;
        }

        for(let i = 0; i < to_buy.groups[traded_group_key].sorted.length; i++) {
            const item = getItemFromKey(to_buy.groups[traded_group_key].sorted[i].item_key);
            const {group_tier, group_key} = item.getMarketSaturationGroup();

            let trade_cap;
            if(group_key.startsWith(group_key_prefix)) {
                trade_cap = equipment_capped_at;
            } else {
                trade_cap = capped_at;
            }
            //grab both saturations beforehand, to avoid unnecessary recalc
            const sold_saturation = calculate_total_saturation({sold_by_tier: traded_groups.selling[traded_group_key], target_tier: group_tier, cap: trade_cap});
            const bought_saturation = calculate_total_saturation({sold_by_tier: traded_groups.buying[traded_group_key], target_tier: group_tier, cap: trade_cap});

            /*
            increase value by value of however many there is of specific item
            additional traded count: what's being bought from same group
            stop_multiplier_at: difference in counts, as only count over that difference should be subject to saturation
            */
            
            const count=to_buy.groups[traded_group_key].sorted[i].count;
            const line_value=tradeLine(item,'buy',count,sold_saturation,bought_saturation);
            to_buy.groups[group_key].group_value+=line_value;
            if(item.id==='Stale bread')current_bread_subtotal+=line_value;

            //array too short compared to tier: push a spreaded array with the length of how much is missing, filled with zeroes
            if(traded_groups.buying[traded_group_key].length < group_tier + 1) {
                traded_groups.buying[traded_group_key].push(...new Array(group_tier + 1 - traded_groups.buying[traded_group_key].length).fill(0));
            }

            //and then just increase tier count
            traded_groups.buying[traded_group_key][group_tier] += to_buy.groups[traded_group_key].sorted[i].count;
        }

        to_buy.value += to_buy.groups[traded_group_key].group_value;
    });

    current_quote = readTradeQuote();
    renderPriceDetails();renderPriceNotes();
    refreshHarvestOffers();
    const total=to_sell.value-current_quote.marketLife.quote.total;
    window.dispatchEvent(new CustomEvent("native-trade-total",{detail:total}));
    return total;
}

// One disclosure beside the total. A redraw reads the quoted amounts
// and keeps the coupon input, the keyboard focus and the open state.
let priceDetails;
function renderFavor(anchor){
    let line=document.getElementById('trade_favor');
    if(!current_favor){line?.remove();return;}
    if(!line){line=document.createElement('p');line.id='trade_favor';line.setAttribute('role','status');}
    if(line.previousElementSibling!==anchor)anchor.after(line);
    const who=shortName(NPCRegistry.get(current_trader).getName()),things=n=>n+(n===1?' thing':' things');
    line.textContent=current_favor.units?`${who}’s day: ${things(current_favor.units)} at full price, +${moneyText(current_favor.extra)}.`
        :`${who}’s day: he pays full price for ${things(current_favor.left)}.`;
}
function renderPriceDetails(){
    const anchor=document.getElementById('trade_price_value');
    if(!anchor)return;
    renderFavor(anchor);
    if(!priceDetails?.element.isConnected){
        priceDetails=createPriceDetails({ask:talkPrice,money:moneyText,toggleCoupon:checked=>{
            use_market_coupon=checked;
            update_displayed_total_price(calculate_total_values());
        }});
        anchor.after(priceDetails.element);
        const stock=document.getElementById('trade_stock_options');
        if(stock)stock.name=priceDetails.element.name;
    }
    const {marketLife,margin,standing,sellValue}=current_quote, context=marketLife?.context;
    const village=current_trader==='villageTrader'&&context?.worldId==='base.frontier'&&context.location==='Village';
    const offer=talkOffer();
    priceDetails.render({standing,margin,canAsk:!!offer&&!offer.done,
        preview:village?marketLife:null,sellValue,useCoupon:use_market_coupon});
}

function get_item_value(selected_item) {
    return tradeLine(getItemFromKey(selected_item.item_key),'buy',selected_item.count);
}

/**
 * sorts by tier, then by value, in descending order
 * */
function sort_traded_items(a,b) {
    const item_a = getItemFromKey(a.item_key);
    const item_b = getItemFromKey(b.item_key);
    const tier_a = item_a.getMarketSaturationGroup().group_tier;
    const tier_b = item_b.getMarketSaturationGroup().group_tier;
    if(tier_a != tier_b) {
        return tier_b - tier_a;
    } else {
        return item_b.getBaseValue() - item_a.getBaseValue();
    }
}

// ECC43: the keeper's opening line, read from what they remember, today's haggle, the stall and price causes.
// A keyed pick on (save root, vendor, day, visits): reopening the stall the same day repeats the line.
export function greetingFacts(trader_key, context) {
    const npc=NPCRegistry.get(trader_key), trader=npc.getTraderComponent(), memory=shopMemory(trader_key), today=current_game_time.day_count;
    const onShelf=new Set(Object.values(npc.getTraderInventory()).filter(e=>e?.count>0).map(e=>e.item?.name));
    const gone=trader.stapleNames(context).map(name=>item_templates[name]?.name ?? name).find(name=>trader.laid_out?.has(name)&&!onShelf.has(name));
    const restockIn=trader.daysToRestock();
    const terms=termsFor(current_location.market_region,trader_key,character.reputation);
    const kept=!memory.lastBought||[...Object.values(character.getItems()).map(e=>e.item),...Object.values(character.getEquipment?.()||{})].some(item=>item?.name===memory.lastBought);
    return {visits:memory.visits,today,lastBought:memory.lastBought,boughtDay:memory.boughtDay,kept,talked:talks.get(`${trader_key}:${today}`)??null,
        soldOut:gone&&restockIn?{item:gone,restockIn}:null,
        stockNews:pickStockNews(trader.stockCauses(context),restockIn), // PS161: a cleared place or finished quest on the shelf
        shortage:terms.parts.some(p=>p.cause==='shortage')};
}
function sayGreeting(trader_key, context) {
    const line=document.getElementById('trade_greeting');if(!line)return;
    const facts=greetingFacts(trader_key, context);
    const root=gamePeekRoot();
    const pick=(kind,size)=>indexFromU32(drawU32(root,address('shop-greeting',trader_key,facts.today,facts.visits,kind)),size);
    const {text,why}=shopGreeting({vendorId:trader_key,facts,pick});
    const npc=NPCRegistry.get(trader_key),who=String(npc.getName?.()??npc.name??'').split(',')[0].trim();
    const name=document.createElement('strong');name.textContent=who;
    line.replaceChildren(name,document.createTextNode(`: \u201c${text}\u201d`));line.dataset.greetingWhy=why.join(' ');line.hidden=false;
}

/** Short reason in the trade view's own status line; a pending restock review keeps its longer text. */
export function sayTradeReason(text='') {
    if(restockReview) return;
    const notice=document.getElementById('trade_stock_notice');
    if(notice){notice.hidden=!text;if(notice.textContent!==text)notice.textContent=text;}
}
function setRestockNotice(text='') {
    const notice=document.getElementById('trade_stock_notice');
    if(notice){notice.hidden=!text;notice.textContent=text;}
}
// The existing native clock calls this domain. NPC/TraderComponent remains the
// stock, calendar, seeded generation and save owner; projections do not restock.
export function refreshOpenShop() {
    if(!current_trader || !host.get_context) return false;
    const npc=NPCRegistry.get(current_trader), trader=npc.getTraderComponent();
    if(trader.played_minute_refresh || !trader.can_refresh()) return false;
    const buy=to_buy.items.map(row=>({...row})),sell=to_sell.items.map(row=>({...row})),coupon=use_market_coupon;
    if(!trader.refresh(host.get_context())) return false;
    const recoveredBuy=recoverTradeRequests(buy,npc.getTraderInventory());
    const recoveredSell=recoverTradeRequests(sell,character.getItems());
    const grouped=new Map(harvestPicks);
    cancel_trade();use_market_coupon=coupon;
    for(const row of recoveredBuy)add_to_buying_list(row);
    for(const row of recoveredSell){
        stageSale(row);
        const manual=sell.find(s=>s.item_key===row.item_key).count-(grouped.get(row.item_key)??0);
        if(row.count>manual)harvestPicks.set(row.item_key,row.count-manual);
    }
    calculate_total_values();restockReview=buy.length>0 || sell.length>0;
    update_displayed_character_inventory({is_trade:true});update_displayed_trader_inventory();
    setRestockNotice('The shop restocked. Available selections were kept, with quantities reduced to current stock where needed. Review the updated selection and prices before accepting.');
    return true;
}
registerDomain({id:'native-shop-restock',tick:refreshOpenShop});

export {to_buy, to_sell, set_current_trader, current_trader, 
        start_trade, cancel_trade, accept_trade, exit_trade, 
        add_to_trader_inventory, remove_from_trader_inventory,
        add_to_buying_list, remove_from_buying_list,
        add_to_selling_list, remove_from_selling_list,
        is_in_trade};
