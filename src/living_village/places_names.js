// Places, part two: names. One place, one manner of naming: the same stock of given names, the same way of
// calling a household, the same way of naming ground. The manner leans on the land, because people come from
// ground like the ground they settle. None of these is the Village's manner (one short plain name each).
import {dice} from './places_land.js';

const row = s => s.trim().split(/\s+/);
export const MANNERS = Object.freeze({
    fen: {suits: l => ['marsh', 'sea'].includes(l.water) && l.rise === 'flat' ? 6 : l.rise === 'flat' ? 2 : 0,
        f: row('Wybke Imke Nele Antje Geske Tomma Elske Frauke Jitske Okka Sytske Bauke Hilke Reemt Swaantje Theda Wiebke Fenna Gretje Houke Ilse Lubke Marike Talea'), m: row('Folkert Geert Tjark Hauke Onno Ubbo Meint Sjoerd Eilert Boje Remmer Popke Ihno Jelle Aiko Berend Dirk Enno Focko Habbo Keno Lammert Nanne Rolf'),
        sur: row('Aalders Brons Cirksen Eden Foken Harms Immen Janssen Luiken Menken Onken Poppen Ricklefs Tammen Ulfers Wiarda'), house: f => `the ${f.sur}${/s$/.test(f.sur) ? '' : 's'}`,
        place: [row('Oster Wester Alt Nord Grot Lutje Hohe Middel'), row('siel werf koog hamm moor diek warf ley')]},
    fell: {suits: l => l.sky === 'cold' ? 6 : l.sky === 'windy' ? 3 : 0,
        f: row('Eir Runa Tove Sunniva Ragna Yrsa Gudny Alfhild Birla Hedda Liv Ingun Solveig Thyra Asta Dagny Embla Frida Gro Hild Jofrid Oddny Signe Vigdis'), m: row('Skari Ulf Jorn Kettil Asmund Brand Eyvind Finn Odd Orm Sigurd Torvald Vidar Hallvard Arne Bard Einar Gaut Hogne Ivar Kare Leif Njal Roald'),
        sur: null, house: (f, first) => `${first}’s people`,
        place: [row('Kald Stor Ulv Sten Hest Orm Sval Bjarn'), row('vik dal nes fell mo haug tind sund')]},
    vale: {suits: l => l.water === 'river' || l.soil === 'loam' ? 5 : 1,
        f: row('Lisane Odile Maheut Perrine Ysolde Clemence Aveline Jehanne Nicolette Sabine Thomasse Bertille Emeline Guillemette Alais Berthe Denise Florie Helvis Isabeau Marion Oriane Renaude Verene'), m: row('Amaury Corin Perrin Aubin Thibaut Gaspard Josse Lambert Mahieu Remi Bastien Etienne Yvain Firmin Adhemar Bertran Denis Foulque Guerin Hugon Jaufre Loys Marcel Olivier'),
        sur: row('Aubrac Bellot Carrel Dorval Escoffe Fournel Garrigue Hardouin Jaubert Lanoue Marchais Noyer Pascault Rouvel Sorel Tissot'), house: f => `the ${f.sur}s`,
        place: [row('Aigue Belle Clair Mor Vieu Haute Long Roque'), row('val mare pont roche combe font lande brune')]},
    crag: {suits: l => l.rise === 'steep' ? 5 : l.soil === 'stone' ? 3 : 0,
        f: row('Wenna Tegan Morva Kerensa Demelza Lowena Senara Elowen Jenifer Merryn Tamsin Ysella Beryan Rosen Bersaba Chesten Derowen Eseld Gwenora Hilary Kelynen Loveday Nessa Verity'), m: row('Cador Brannoc Jory Pasco Denzil Hedrek Massen Petroc Ruan Santo Tremayne Ustick Gerren Kitto Austol Branok Colan Digory Edern Hicca Jago Locryn Nicca Piran'),
        sur: row('Angove Bolitho Chenoweth Curnow Eddy Goldsworthy Hocking Kneebone Lanyon Nancarrow Opie Penrose Rosewarne Skewes Trevanion Vosper'), house: f => `the ${f.sur}${/s$/.test(f.sur) ? '' : 's'}`,
        place: [row('Tre Pen Pol Ros Carn Lan Bos Nan'), row('garrow veor gwidden heligan mellin vean skathow downs')]},
    dry: {suits: l => l.sky === 'dry' ? 6 : l.water === 'spring' ? 2 : 0,
        f: row('Oihana Nerea Amaia Itziar Leire Maialen Uxue Garazi Haizea Irune Ainhoa Zuriñe Miren Edurne Arantxa Begoña Eider Goizane Izaro Jone Lorea Olatz Terese Zaloa'), m: row('Eneko Xabier Beñat Gorka Iker Aitor Julen Mikel Oier Unai Zuhaitz Kepa Andoni Peru Asier Bingen Danel Fermin Gaizka Hodei Jokin Lander Martxel Patxi'),
        sur: row('Agirre Basterra Elizalde Garmendia Harriet Iturri Larralde Mendia Olabe Salaberri Urrutia Zubiri'), house: f => `the ${f.sur}s`,
        place: [row('Itur Harri Men Ur Zubi Ola Lar Bas'), row('alde gain eta ondo zar buru tegi oste')]},
});
const plain = s => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
export const idOf = plain;

/** The namer for one place: people, households and the place itself, never the same twice. */
export function namer(seed, land) {
    const d = dice(seed), id = d.weigh(Object.fromEntries(Object.entries(MANNERS).map(([k, m]) => [k, m.suits(land)])), 'names', 'manner') ?? 'vale', M = MANNERS[id], used = new Set();
    // A name nobody has yet, and a new first letter while there is one: twenty people are easier to keep apart that way.
    const fresh = (pool, ...at) => {
        const open = pool.filter(x => !used.has(plain(x))), letters = new Set([...used].map(x => x[0])), far = open.filter(x => !letters.has(plain(x)[0]));
        const pick = d.pick(far.length ? far : open.length ? open : pool, 'names', ...at), got = used.has(plain(pick)) ? `Young ${pick}` : pick; used.add(plain(got)); return got;
    };
    const [a, b] = M.place, head = d.pick(a, 'names', 'head'), tail = d.pick(b, 'names', 'tail');
    return {manner: id, place: head + (/[aeiou]$/.test(head) && /^[aeiou]/.test(tail) ? tail.slice(1) : tail),
        person: (g, ...at) => fresh(g === 'f' ? M.f : g === 'm' ? M.m : [...M.f, ...M.m], ...at),
        sur: (...at) => M.sur ? d.pick(M.sur.filter(x => !used.has(`sur ${x}`)).map(x => (x)), 'names', 'sur', ...at) : null, keep: sur => used.add(`sur ${sur}`), house: M.house};
}
