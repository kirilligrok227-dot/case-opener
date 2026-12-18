// Данные для симулятора кейсов (в стиле CS2)

const RARITIES = {
  // Цвета как в CS2 / Steam inventory
  milspec:    { name: "Mil-Spec",       color: "#4b69ff", chance: 79.92 }, // синий
  restricted: { name: "Restricted",     color: "#8847ff", chance: 15.98 }, // фиолетовый
  classified: { name: "Classified",     color: "#d32ce6", chance: 3.20  }, // розовый
  covert:     { name: "Covert",         color: "#eb4b4b", chance: 0.64  }, // красный
  special:    { name: "★ Rare Special", color: "#ffd700", chance: 0.26  }  // золотой
};

// Картинки оружия (можно легко добавлять новые файлы в assets/)
const SKIN_IMAGES = {
  // Starter
  "s1": "assets/skin_s1_p250.jpg",
  "s2": "assets/skin_s2_mp9.jpg",
  "s3": "assets/skin_s3_nova.jpg",
  "s4": "assets/skin_s4_ump.jpg",
  "s5": "assets/skin_s5_mag7.jpg",
  "s6": "assets/skin_glock_fade.jpg",
  "s7": "assets/skin_s7_57.jpg",
  "s8": "assets/skin_s8_tec9.jpg",
  "s9": "assets/skin_ak_redline.jpg",
  "s10": "assets/skin_awp_asiimov.jpg",
  "s11": "assets/skin_s11_m4.jpg",
  "s12": "assets/skin_s12_kara_steel.jpg",
  // Classic
  "c1": "assets/skin_usp_kc.jpg",
  "c2": "assets/skin_c2_p2000.jpg",
  "c3": "assets/skin_c3_mp7.jpg",
  "c4": "assets/skin_c4_xm.jpg",
  "c5": "assets/skin_c5_mac10.jpg",
  "c6": "assets/skin_c6_galil.jpg",
  "c7": "assets/skin_c7_famas.jpg",
  "c8": "assets/skin_c8_p90.jpg",
  "c9": "assets/skin_c9_ak_blue.jpg",
  "c10": "assets/skin_c10_m4a1s.jpg",
  "c11": "assets/skin_c11_awp_pink.jpg",
  "c12": "assets/bayonet.jpg",
  // Premium
  "p1": "assets/skin_deagle_blaze.jpg",
  "p2": "assets/skin_p2_cz.jpg",
  "p3": "assets/skin_p3_sg.jpg",
  "p4": "assets/skin_p4_aug.jpg",
  "p5": "assets/skin_p5_ssg.jpg",
  "p6": "assets/skin_p6_ak_safari.jpg",
  "p7": "assets/skin_p7_m4_urban.jpg",
  "p8": "assets/skin_p8_awp_safari.jpg",
  "p9": "assets/skin_ak_redline.jpg",
  "p10": "assets/skin_p10_m4_nitro.jpg",
  "p11": "assets/skin_awp_asiimov.jpg",
  "p12": "assets/skin_karambit_doppler.jpg",
  // Upgrade knives
  "k13": "assets/skin_karambit_doppler.jpg",
  "k14": "assets/skin_butterfly_fade.jpg",
  "k15": "assets/skin_karambit_doppler.jpg",
  "k16": "assets/skin_m9_crimson.jpg",
  "k17": "assets/skin_karambit_doppler.jpg",
  "k18": "assets/skin_butterfly_fade.jpg",
  "k19": "assets/skin_m9_crimson.jpg",
  "k20": "assets/skin_karambit_doppler.jpg",
  "l1": "assets/future/fut_57_hardened.jpg",
  "l2": "assets/future/fut_tec9_fuel.jpg",
  "l3": "assets/future/fut_nova_antique.jpg",
  "l4": "assets/future/fut_xm_seasons.jpg",
  "l5": "assets/future/fut_mag7_heat.jpg",
  "l6": "assets/future/fut_mp9_food.jpg",
  "l7": "assets/future/fut_mac10_neon.jpg",
  "l8": "assets/future/fut_famas_pulse.jpg",
  "l9": "assets/future/fut_p90_asiimov.jpg",
  "l10": "assets/future/fut_ak_vulcan.jpg",
  "l11": "assets/future/fut_awp_dragon.jpg",
  "l12": "assets/future/fut_karambit_emerald.jpg"
};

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
  premium: "assets/case_premium.jpg",
  legend: "assets/case_legend.jpg"
};

const CASES = [
  {
    id: "starter",
    name: "Starter Case",
    price: 150,
    keyPrice: 50,
    description: "Хороший старт для новичков",
    image: CASE_IMAGES.starter,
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
    description: "Классические скины в современном исполнении",
    image: CASE_IMAGES.classic,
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
    description: "Высокий шанс на крутые скины",
    image: CASE_IMAGES.premium,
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
  },
  {
    id: "legend",
    name: "Legend Case",
    price: 1500,
    keyPrice: 500,
    description: "Легендарные скины: Dragon Lore и ножи",
    image: CASE_IMAGES.legend,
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


// Доп. скины для апгрейда / выдачи админом (не в кейсах)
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

function getWeaponImage(weapon) {
  return WEAPON_IMAGES[weapon] || "assets/ak47.jpg";
}

/** Редкость из каталога по skin_id (инвентарь/выдача) */
function resolveSkinRarity(skin) {
  if (!skin) return 'milspec';
  const id = skin.skin_id || skin.baseId || (typeof skin.id === 'string' ? skin.id : null);
  if (id != null && typeof CASES !== 'undefined') {
    for (const c of CASES) {
      const found = (c.skins || []).find(s => s.id === id);
      if (found && found.rarity) return found.rarity;
    }
  }
  return skin.rarity || 'milspec';
}

function getSkinImage(skin) {
  if (!skin) return getWeaponImage("AK-47");
  // В инвентаре id = номер предмета, каталог в skin_id
  const catalogId = skin.skin_id || skin.baseId || (typeof skin.id === "string" ? skin.id : null);
  if (catalogId && typeof SKIN_IMAGES !== "undefined" && SKIN_IMAGES[catalogId]) {
    return SKIN_IMAGES[catalogId];
  }
  if (typeof skin.id === "string" && SKIN_IMAGES && SKIN_IMAGES[skin.id]) {
    return SKIN_IMAGES[skin.id];
  }
  return getWeaponImage(skin.weapon);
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
