// Данные для симулятора кейсов (в стиле CS2)

const RARITIES = {
  milspec:   { name: "Mil-Spec",   color: "#4b69ff", chance: 79.92 },
  restricted:{ name: "Restricted", color: "#8847ff", chance: 15.98 },
  classified:{ name: "Classified", color: "#d32ce6", chance: 3.20  },
  covert:    { name: "Covert",     color: "#eb4b4b", chance: 0.64  },
  special:   { name: "★ Rare Special", color: "#e4ae39", chance: 0.26 }
};

// Картинки оружия (можно легко добавлять новые файлы в assets/)
const WEAPON_IMAGES = {
  // Rifles
  "AK-47":   "assets/ak47.jpg",
  "M4A4":    "assets/m4a4.jpg",
  "M4A1-S":  "assets/m4a1s.jpg",
  "Galil":   "assets/galil.jpg",
  "FAMAS":   "assets/famas.jpg",
  "SG553":   "assets/sg553.jpg",
  "AUG":     "assets/aug.jpg",

  // Snipers
  "AWP":     "assets/awp.jpg",
  "SSG 08":  "assets/ssg08.jpg",

  // Pistols
  "Glock":   "assets/glock.jpg",
  "USP-S":   "assets/usp.jpg",
  "Deagle":  "assets/deagle.jpg",
  "P250":    "assets/p250.jpg",
  "Five-SeveN": "assets/fiveseven.jpg",
  "Tec-9":   "assets/tec9.jpg",
  "P2000":   "assets/p2000.jpg",
  "CZ75":    "assets/cz75.jpg",

  // SMGs
  "MP9":     "assets/mp9.jpg",
  "MP7":     "assets/mp7.jpg",
  "MAC-10":  "assets/mac10.jpg",
  "P90":     "assets/p90.jpg",
  "UMP-45":  "assets/ump45.jpg",

  // Shotguns
  "Nova":    "assets/nova.jpg",
  "MAG-7":   "assets/mag7.jpg",
  "XM1014":  "assets/xm1014.jpg",

  // Knives
  "Knife":   "assets/karambit.jpg"
};

const CASE_IMAGE = "assets/case.jpg";
const CASE_IMAGES = {
  starter: "assets/case_starter.jpg",
  classic: "assets/case_classic.jpg",
  premium: "assets/case_premium.jpg"
};

const CASES = [
  {
    id: "starter",
    name: "Starter Case",
    price: 250,
    keyPrice: 150,
    description: "Хороший старт для новичков",
    image: CASE_IMAGES.starter,
    skins: [
      { id: "s1", name: "P250 | Sand Dune",           weapon: "P250",   rarity: "milspec",   price: 15  },
      { id: "s2", name: "MP9 | Storm",                weapon: "MP9",    rarity: "milspec",   price: 18  },
      { id: "s3", name: "Nova | Sand Dune",           weapon: "Nova",   rarity: "milspec",   price: 12  },
      { id: "s4", name: "UMP-45 | Urban DDPAT",       weapon: "UMP-45", rarity: "milspec",   price: 20  },
      { id: "s5", name: "MAG-7 | Storm",              weapon: "MAG-7",  rarity: "milspec",   price: 14  },
      { id: "s6", name: "Glock-18 | Groundwater",     weapon: "Glock",  rarity: "restricted",price: 85  },
      { id: "s7", name: "Five-SeveN | Forest Night",  weapon: "Five-SeveN", rarity: "restricted", price: 95 },
      { id: "s8", name: "Tec-9 | Groundwater",        weapon: "Tec-9",  rarity: "restricted",price: 78  },
      { id: "s9", name: "AK-47 | Elite Build",        weapon: "AK-47",  rarity: "classified",price: 320 },
      { id: "s10",name: "AWP | Safari Mesh",          weapon: "AWP",    rarity: "classified",price: 410 },
      { id: "s11",name: "M4A4 | Desert Storm",        weapon: "M4A4",   rarity: "covert",    price: 980 },
      { id: "s12",name: "★ Karambit | Blue Steel",    weapon: "Knife",  rarity: "special",   price: 12500 }
    ]
  },
  {
    id: "classic",
    name: "Classic Case",
    price: 650,
    keyPrice: 250,
    description: "Классические скины в современном исполнении",
    image: CASE_IMAGES.classic,
    skins: [
      { id: "c1", name: "USP-S | Forest Leaves",      weapon: "USP-S",  rarity: "milspec",   price: 28  },
      { id: "c2", name: "P2000 | Granite Marble",     weapon: "P2000",  rarity: "milspec",   price: 32  },
      { id: "c3", name: "MP7 | Forest DDPAT",         weapon: "MP7",    rarity: "milspec",   price: 25  },
      { id: "c4", name: "XM1014 | Blue Spruce",       weapon: "XM1014", rarity: "milspec",   price: 22  },
      { id: "c5", name: "MAC-10 | Candy Apple",       weapon: "MAC-10", rarity: "milspec",   price: 35  },
      { id: "c6", name: "Galil AR | Sage",            weapon: "Galil",  rarity: "restricted",price: 110 },
      { id: "c7", name: "FAMAS | Colony",             weapon: "FAMAS",  rarity: "restricted",price: 125 },
      { id: "c8", name: "P90 | Sand Spray",           weapon: "P90",    rarity: "restricted",price: 98  },
      { id: "c9", name: "AK-47 | Blue Laminate",      weapon: "AK-47",  rarity: "classified",price: 540 },
      { id: "c10",name: "M4A1-S | Boreal Forest",     weapon: "M4A1-S", rarity: "classified",price: 480 },
      { id: "c11",name: "AWP | Pink DDPAT",           weapon: "AWP",    rarity: "covert",    price: 1850 },
      { id: "c12",name: "★ Bayonet | Safari Mesh",    weapon: "Knife",  rarity: "special",   price: 8900 }
    ]
  },
  {
    id: "premium",
    name: "Premium Case",
    price: 1200,
    keyPrice: 400,
    description: "Высокий шанс на крутые скины",
    image: CASE_IMAGES.premium,
    skins: [
      { id: "p1", name: "Desert Eagle | Mudder",      weapon: "Deagle", rarity: "milspec",   price: 45  },
      { id: "p2", name: "CZ75-Auto | Green Plaid",    weapon: "CZ75",   rarity: "milspec",   price: 38  },
      { id: "p3", name: "SG 553 | Waves Perforated",  weapon: "SG553",  rarity: "milspec",   price: 42  },
      { id: "p4", name: "AUG | Contractor",           weapon: "AUG",    rarity: "milspec",   price: 40  },
      { id: "p5", name: "SSG 08 | Blue Spruce",       weapon: "SSG 08", rarity: "milspec",   price: 36  },
      { id: "p6", name: "AK-47 | Safari Mesh",        weapon: "AK-47",  rarity: "restricted",price: 185 },
      { id: "p7", name: "M4A4 | Urban DDPAT",         weapon: "M4A4",   rarity: "restricted",price: 210 },
      { id: "p8", name: "AWP | Safari Mesh",          weapon: "AWP",    rarity: "restricted",price: 240 },
      { id: "p9", name: "AK-47 | Redline",            weapon: "AK-47",  rarity: "classified",price: 1250 },
      { id: "p10",name: "M4A1-S | Nitro",             weapon: "M4A1-S", rarity: "classified",price: 980 },
      { id: "p11",name: "AWP | Asiimov",              weapon: "AWP",    rarity: "covert",    price: 4200 },
      { id: "p12",name: "★ Karambit | Doppler",       weapon: "Knife",  rarity: "special",   price: 28500 }
    ]
  }
];

function getWeaponImage(weapon) {
  return WEAPON_IMAGES[weapon] || "assets/ak47.jpg";
}

function rollSkin(caseData) {
  const rand = Math.random() * 100;
  let rarity;

  if (rand < RARITIES.special.chance) {
    rarity = "special";
  } else if (rand < RARITIES.special.chance + RARITIES.covert.chance) {
    rarity = "covert";
  } else if (rand < RARITIES.special.chance + RARITIES.covert.chance + RARITIES.classified.chance) {
    rarity = "classified";
  } else if (rand < RARITIES.special.chance + RARITIES.covert.chance + RARITIES.classified.chance + RARITIES.restricted.chance) {
    rarity = "restricted";
  } else {
    rarity = "milspec";
  }

  const possible = caseData.skins.filter(s => s.rarity === rarity);
  if (possible.length === 0) {
    return caseData.skins[Math.floor(Math.random() * caseData.skins.length)];
  }
  return possible[Math.floor(Math.random() * possible.length)];
}
