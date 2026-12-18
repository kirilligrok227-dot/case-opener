// Кейсы и ролл. Шансы берутся из store (админ может менять).

const store = require('./db');

const RARITY_META = {
  milspec:    { name: "Mil-Spec",       color: "#4b69ff" },
  restricted: { name: "Restricted",     color: "#8847ff" },
  classified: { name: "Classified",     color: "#d32ce6" },
  covert:     { name: "Covert",         color: "#eb4b4b" },
  special:    { name: "★ Rare Special", color: "#ffd700" }
};

const STATTRAK_MULT = 2.5;

// Тиры износа для апгрейда (от худшего к лучшему)
const WEAR_TIERS = [
  { id: 'bs', name: 'Закалённое в боях', priceMult: 0.55 },
  { id: 'ww', name: 'Поношенное', priceMult: 0.75 },
  { id: 'ft', name: 'После полевых испытаний', priceMult: 1.00 },
  { id: 'mw', name: 'Немного поношенное', priceMult: 1.20 },
  { id: 'fn', name: 'Прямо с завода', priceMult: 1.45 }
];

const CASES = [
  {
    id: "starter",
    name: "Starter Case",
    price: 150,
    keyPrice: 50,
    skins: [
      { id: "s1", name: "P250 | Sand Dune",           weapon: "P250",   rarity: "milspec",   price: 110  },
      { id: "s2", name: "MP9 | Storm",                weapon: "MP9",    rarity: "milspec",   price: 120  },
      { id: "s3", name: "Nova | Sand Dune",           weapon: "Nova",   rarity: "milspec",   price: 100  },
      { id: "s4", name: "UMP-45 | Urban DDPAT",       weapon: "UMP-45", rarity: "milspec",   price: 125  },
      { id: "s5", name: "MAG-7 | Storm",              weapon: "MAG-7",  rarity: "milspec",   price: 105  },
      { id: "s6", name: "Glock-18 | Groundwater",     weapon: "Glock",  rarity: "restricted",price: 260  },
      { id: "s7", name: "Five-SeveN | Forest Night",  weapon: "Five-SeveN", rarity: "restricted", price: 280 },
      { id: "s8", name: "Tec-9 | Groundwater",        weapon: "Tec-9",  rarity: "restricted",price: 250  },
      { id: "s9", name: "AK-47 | Elite Build",        weapon: "AK-47",  rarity: "classified",price: 650 },
      { id: "s10",name: "AWP | Safari Mesh",          weapon: "AWP",    rarity: "classified",price: 720 },
      { id: "s11",name: "M4A4 | Desert Storm",        weapon: "M4A4",   rarity: "covert",    price: 1600 },
      { id: "s12",name: "★ Karambit | Blue Steel",    weapon: "Knife",  rarity: "special",   price: 9000 }
    ]
  },
  {
    id: "classic",
    name: "Classic Case",
    price: 350,
    keyPrice: 100,
    skins: [
      { id: "c1", name: "USP-S | Forest Leaves",      weapon: "USP-S",  rarity: "milspec",   price: 220  },
      { id: "c2", name: "P2000 | Granite Marble",     weapon: "P2000",  rarity: "milspec",   price: 240  },
      { id: "c3", name: "MP7 | Forest DDPAT",         weapon: "MP7",    rarity: "milspec",   price: 210  },
      { id: "c4", name: "XM1014 | Blue Spruce",       weapon: "XM1014", rarity: "milspec",   price: 200  },
      { id: "c5", name: "MAC-10 | Candy Apple",       weapon: "MAC-10", rarity: "milspec",   price: 250  },
      { id: "c6", name: "Galil AR | Sage",            weapon: "Galil",  rarity: "restricted",price: 480 },
      { id: "c7", name: "FAMAS | Colony",             weapon: "FAMAS",  rarity: "restricted",price: 520 },
      { id: "c8", name: "P90 | Sand Spray",           weapon: "P90",    rarity: "restricted",price: 450  },
      { id: "c9", name: "AK-47 | Blue Laminate",      weapon: "AK-47",  rarity: "classified",price: 1100 },
      { id: "c10",name: "M4A1-S | Boreal Forest",     weapon: "M4A1-S", rarity: "classified",price: 1000 },
      { id: "c11",name: "AWP | Pink DDPAT",           weapon: "AWP",    rarity: "covert",    price: 3200 },
      { id: "c12",name: "★ Bayonet | Safari Mesh",    weapon: "Knife",  rarity: "special",   price: 12000 }
    ]
  },
  {
    id: "premium",
    name: "Premium Case",
    price: 700,
    keyPrice: 200,
    skins: [
      { id: "p1", name: "Desert Eagle | Mudder",      weapon: "Deagle", rarity: "milspec",   price: 380  },
      { id: "p2", name: "CZ75-Auto | Green Plaid",    weapon: "CZ75",   rarity: "milspec",   price: 360  },
      { id: "p3", name: "SG 553 | Waves Perforated",  weapon: "SG553",  rarity: "milspec",   price: 370  },
      { id: "p4", name: "AUG | Contractor",           weapon: "AUG",    rarity: "milspec",   price: 365  },
      { id: "p5", name: "SSG 08 | Blue Spruce",       weapon: "SSG 08", rarity: "milspec",   price: 350  },
      { id: "p6", name: "AK-47 | Safari Mesh",        weapon: "AK-47",  rarity: "restricted",price: 900 },
      { id: "p7", name: "M4A4 | Urban DDPAT",         weapon: "M4A4",   rarity: "restricted",price: 950 },
      { id: "p8", name: "AWP | Safari Mesh",          weapon: "AWP",    rarity: "restricted",price: 1000 },
      { id: "p9", name: "AK-47 | Redline",            weapon: "AK-47",  rarity: "classified",price: 2200 },
      { id: "p10",name: "M4A1-S | Nitro",             weapon: "M4A1-S", rarity: "classified",price: 2000 },
      { id: "p11",name: "AWP | Asiimov",              weapon: "AWP",    rarity: "covert",    price: 5500 },
      { id: "p12",name: "★ Karambit | Doppler",       weapon: "Knife",  rarity: "special",   price: 18000 }
    ]
  }  ,
  {
    id: "legend",
    name: "Legend Case",
    price: 1500,
    keyPrice: 500,
    skins: [
      { id: "l1",  name: "Five-SeveN | Case Hardened", weapon: "Five-SeveN", rarity: "milspec",    price: 650  },
      { id: "l2",  name: "Tec-9 | Fuel Injector",      weapon: "Tec-9",      rarity: "milspec",    price: 620  },
      { id: "l3",  name: "Nova | Antique",             weapon: "Nova",       rarity: "milspec",    price: 580  },
      { id: "l4",  name: "XM1014 | Seasons",           weapon: "XM1014",     rarity: "milspec",    price: 600  },
      { id: "l5",  name: "MAG-7 | Heat",               weapon: "MAG-7",      rarity: "milspec",    price: 590  },
      { id: "l6",  name: "MP9 | Food Chain",           weapon: "MP9",        rarity: "restricted", price: 1400 },
      { id: "l7",  name: "MAC-10 | Neon Rider",        weapon: "MAC-10",     rarity: "restricted", price: 1500 },
      { id: "l8",  name: "FAMAS | Pulse",              weapon: "FAMAS",      rarity: "restricted", price: 1600 },
      { id: "l9",  name: "P90 | Asiimov",              weapon: "P90",        rarity: "classified", price: 3800 },
      { id: "l10", name: "AK-47 | Vulcan",             weapon: "AK-47",      rarity: "classified", price: 4200 },
      { id: "l11", name: "AWP | Dragon Lore",          weapon: "AWP",        rarity: "covert",    price: 48000 },
      { id: "l12", name: "★ Karambit | Emerald",       weapon: "Knife",      rarity: "special",     price: 32000 }
    ]
  }
];

function rollWear() {
  const wears = store.getWearChances();
  const rand = Math.random() * 100;
  let acc = 0;
  for (const w of wears) {
    acc += w.chance;
    if (rand < acc) return w;
  }
  return wears[2] || wears[0];
}

function applyCaseChanceOverrides(caseData, baseChances) {
  const chances = { ...baseChances };
  // Только Legend: Dragon Lore (covert) реже, нож (special) чаще
  if (caseData && caseData.id === 'legend') {
    chances.covert = 0.26;
    chances.special = 0.64;
  }
  return chances;
}

function rollSkin(caseData, personalChances) {
  const chanceSource = personalChances || store.getChances();
  const chances = applyCaseChanceOverrides(caseData, chanceSource);
  const rand = Math.random() * 100;

  // Идём от редкого к частому
  let rarity;
  if (rand < chances.special) {
    rarity = "special";
  } else if (rand < chances.special + chances.covert) {
    rarity = "covert";
  } else if (rand < chances.special + chances.covert + chances.classified) {
    rarity = "classified";
  } else if (rand < chances.special + chances.covert + chances.classified + chances.restricted) {
    rarity = "restricted";
  } else {
    rarity = "milspec";
  }

  const possible = caseData.skins.filter(s => s.rarity === rarity);
  const skinBase = possible.length
    ? possible[Math.floor(Math.random() * possible.length)]
    : caseData.skins[Math.floor(Math.random() * caseData.skins.length)];

  const wear = rollWear();
  const isStatTrak = Math.random() * 100 < (chances.statTrak || 10);

  let price = Math.round(skinBase.price * wear.priceMult);
  if (isStatTrak) price = Math.round(price * STATTRAK_MULT);

  return {
    id: skinBase.id,
    name: isStatTrak ? `StatTrak™ ${skinBase.name}` : skinBase.name,
    baseName: skinBase.name,
    weapon: skinBase.weapon,
    rarity: skinBase.rarity,
    price,
    wear: wear.id,
    wearName: wear.name,
    statTrak: isStatTrak
  };
}

// Доп. скины только для апгрейда (чтобы был путь нож → нож дороже)
const EXTRA_SKINS = [
  { id: "k13", name: "★ Flip Knife | Doppler", weapon: "Knife", rarity: "special", price: 15000 },
  { id: "k14", name: "★ Butterfly | Fade", weapon: "Knife", rarity: "special", price: 22000 },
  { id: "k15", name: "★ Karambit | Fade", weapon: "Knife", rarity: "special", price: 28000 },
  { id: "k16", name: "★ M9 Bayonet | Doppler", weapon: "Knife", rarity: "special", price: 32000 },
  { id: "k17", name: "★ Karambit | Lore", weapon: "Knife", rarity: "special", price: 55000 },
  { id: "k18", name: "★ Butterfly | Doppler", weapon: "Knife", rarity: "special", price: 62000 },
  { id: "k19", name: "★ M9 Bayonet | Fade", weapon: "Knife", rarity: "special", price: 70000 },
  { id: "k20", name: "★ Karambit | Gamma Doppler", weapon: "Knife", rarity: "special", price: 85000 }
];

function getCase(caseId) {
  return CASES.find(c => c.id === caseId) || null;
}

function getAllBaseSkins() {
  const map = new Map();
  for (const c of CASES) {
    for (const s of c.skins) {
      if (!map.has(s.id)) map.set(s.id, { ...s });
    }
  }
  for (const s of EXTRA_SKINS) {
    if (!map.has(s.id)) map.set(s.id, { ...s });
  }
  return Array.from(map.values());
}

// Цель для апгрейда: базовая цена цели должна быть выше цены предмета
function findBaseSkin(skinId) {
  return getAllBaseSkins().find(s => s.id === skinId) || null;
}

module.exports = { CASES, RARITY_META, rollSkin, getCase, getAllBaseSkins, findBaseSkin,
  applyCaseChanceOverrides, WEAR_TIERS, STATTRAK_MULT };
