const fs = require('fs');
const path = require('path');
const os = require('os');
const bcrypt = require('bcryptjs');

// Локально: ~/ .case-opener  |  На Railway: укажи DATA_DIR=/data + Volume
const DATA_DIR = process.env.DATA_DIR || path.join(os.homedir(), '.case-opener');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'data.json');
console.log('📁 База данных:', DB_PATH);

// Одноразовая миграция: если старый data.json лежит в папке проекта — переносим
const OLD_DB = path.join(__dirname, 'data.json');
if (!fs.existsSync(DB_PATH) && fs.existsSync(OLD_DB)) {
  try {
    fs.copyFileSync(OLD_DB, DB_PATH);
    console.log('📦 Данные перенесены в', DB_PATH);
  } catch (e) {
    console.warn('Не удалось перенести старые данные:', e.message);
  }
}

const DEFAULT_CHANCES = {
  milspec: 79.92,
  restricted: 15.98,
  classified: 3.20,
  covert: 0.64,
  special: 0.26,
  statTrak: 10
};

const DEFAULT_WEAR = [
  { id: 'fn', name: 'Прямо с завода', chance: 7, priceMult: 1.45 },
  { id: 'mw', name: 'Немного поношенное', chance: 15, priceMult: 1.20 },
  { id: 'ft', name: 'После полевых испытаний', chance: 38, priceMult: 1.00 },
  { id: 'ww', name: 'Поношенное', chance: 20, priceMult: 0.75 },
  { id: 'bs', name: 'Закалённое в боях', chance: 20, priceMult: 0.55 }
];

function emptyRarityStats() {
  return { milspec: 0, restricted: 0, classified: 0, covert: 0, special: 0, statTrak: 0 };
}

function load() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      users: [],
      nextUserId: 1,
      nextInvId: 1,
      chances: { ...DEFAULT_CHANCES },
      wearChances: DEFAULT_WEAR.map(w => ({ ...w })),
      globalStats: { totalOpens: 0, ...emptyRarityStats() }
    };
    initial.users.push({
      id: 1,
      username: 'admin',
      password_hash: bcrypt.hashSync('admin123', 10),
      is_admin: true,
      balance: 999999,
      opened_count: 0,
      stats: emptyRarityStats(),
      inventory: [],
      created_at: new Date().toISOString()
    });
    initial.nextUserId = 2;
    save(initial);
    console.log('✅ Админ создан: логин admin / пароль admin123');
    return initial;
  }
  const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  // Миграции для старых сохранений
  if (!data.chances) data.chances = { ...DEFAULT_CHANCES };
  if (!data.wearChances) data.wearChances = DEFAULT_WEAR.map(w => ({ ...w }));
  if (!data.globalStats) data.globalStats = { totalOpens: 0, ...emptyRarityStats() };
  data.users.forEach(u => {
    if (!u.stats) u.stats = emptyRarityStats();
  });
  return data;
}

function save(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

let db = load();

const store = {
  getUsers() {
    return db.users.map(u => ({
      id: u.id,
      username: u.username,
      is_admin: u.is_admin,
      balance: u.balance,
      opened_count: u.opened_count,
      items_count: u.inventory.length,
      stats: u.stats || emptyRarityStats(),
      created_at: u.created_at
    }));
  },

  findUserByUsername(username) {
    return db.users.find(u => u.username === username) || null;
  },

  findUserById(id) {
    return db.users.find(u => u.id === Number(id)) || null;
  },

  createUser(username, passwordHash) {
    const user = {
      id: db.nextUserId++,
      username,
      password_hash: passwordHash,
      is_admin: false,
      balance: 10000,
      opened_count: 0,
      stats: emptyRarityStats(),
      inventory: [],
      created_at: new Date().toISOString()
    };
    db.users.push(user);
    save(db);
    return user;
  },

  updateUser(id, patch) {
    const user = this.findUserById(id);
    if (!user) return null;
    Object.assign(user, patch);
    save(db);
    return user;
  },

  deleteUser(id) {
    const idx = db.users.findIndex(u => u.id === Number(id));
    if (idx === -1) return false;
    db.users.splice(idx, 1);
    save(db);
    return true;
  },

  addInventoryItem(userId, skin) {
    const user = this.findUserById(userId);
    if (!user) return null;
    const item = {
      id: db.nextInvId++,
      skin_id: skin.id || skin.skin_id || 'item',
      name: skin.name,
      weapon: skin.weapon,
      rarity: skin.rarity,
      price: skin.price,
      wear: skin.wear || 'ft',
      wearName: skin.wearName || 'После полевых испытаний',
      statTrak: !!skin.statTrak,
      obtained_at: new Date().toISOString()
    };
    user.inventory.push(item);
    save(db);
    return item;
  },

  removeInventoryItem(userId, itemId) {
    const user = this.findUserById(userId);
    if (!user) return null;
    const idx = user.inventory.findIndex(i => i.id === Number(itemId));
    if (idx === -1) return null;
    const [item] = user.inventory.splice(idx, 1);
    save(db);
    return item;
  },

  clearInventory(userId) {
    const user = this.findUserById(userId);
    if (!user) return 0;
    const total = user.inventory.reduce((s, i) => s + i.price, 0);
    user.inventory = [];
    save(db);
    return total;
  },

  // Статистика после открытия
  recordOpen(userId, rarity, isStatTrak) {
    const user = this.findUserById(userId);
    if (!user) return;
    if (!user.stats) user.stats = emptyRarityStats();
    user.stats[rarity] = (user.stats[rarity] || 0) + 1;
    if (isStatTrak) user.stats.statTrak = (user.stats.statTrak || 0) + 1;

    db.globalStats.totalOpens = (db.globalStats.totalOpens || 0) + 1;
    db.globalStats[rarity] = (db.globalStats[rarity] || 0) + 1;
    if (isStatTrak) db.globalStats.statTrak = (db.globalStats.statTrak || 0) + 1;
    save(db);
  },

  getGlobalStats() {
    return { ...db.globalStats };
  },

  getChances() {
    return { ...db.chances };
  },

  setChances(chances) {
    const keys = ['milspec', 'restricted', 'classified', 'covert', 'special', 'statTrak'];
    for (const k of keys) {
      if (typeof chances[k] === 'number' && chances[k] >= 0 && chances[k] <= 100) {
        db.chances[k] = chances[k];
      }
    }
    save(db);
    return { ...db.chances };
  },

  getWearChances() {
    return db.wearChances.map(w => ({ ...w }));
  },

  setWearChances(wears) {
    if (!Array.isArray(wears) || wears.length !== 5) return null;
    db.wearChances = wears.map(w => ({
      id: w.id,
      name: w.name,
      chance: Number(w.chance) || 0,
      priceMult: Number(w.priceMult) || 1
    }));
    save(db);
    return this.getWearChances();
  },

  resetChances() {
    db.chances = { ...DEFAULT_CHANCES };
    db.wearChances = DEFAULT_WEAR.map(w => ({ ...w }));
    save(db);
    return { chances: this.getChances(), wearChances: this.getWearChances() };
  }
};

module.exports = store;
