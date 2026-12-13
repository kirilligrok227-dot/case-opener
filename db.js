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
      nextMsgId: 1,
      messages: [],
      recentDrops: [],
      trades: [],
      nextTradeId: 1,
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
  if (!data.messages) data.messages = [];
  if (!data.recentDrops) data.recentDrops = [];
  if (!data.trades) data.trades = [];
  if (!data.nextTradeId) data.nextTradeId = 1;
  if (!data.nextMsgId) data.nextMsgId = 1;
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

  getAllUsers() {
    return db.users.map(u => ({ ...u }));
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
      balance: 15000,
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
  },

  getMessages(limit = 50) {
    const list = db.messages || [];
    return list.slice(-limit);
  },

  addMessage(userId, username, text) {
    if (!db.messages) db.messages = [];
    if (!db.nextMsgId) db.nextMsgId = 1;
    const clean = String(text || '').trim().slice(0, 200);
    if (!clean) return null;
    const msg = {
      id: db.nextMsgId++,
      userId,
      username,
      text: clean,
      created_at: new Date().toISOString()
    };
    db.messages.push(msg);
    if (db.messages.length > 200) db.messages = db.messages.slice(-200);
    save(db);
    return msg;
  },

  clearMessages() {
    db.messages = [];
    save(db);
  },

  addDrop(username, skin) {
    if (!db.recentDrops) db.recentDrops = [];
    const drop = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      username,
      name: skin.name,
      weapon: skin.weapon,
      rarity: skin.rarity,
      price: skin.price,
      wearName: skin.wearName || '',
      statTrak: !!skin.statTrak,
      created_at: new Date().toISOString()
    };
    db.recentDrops.unshift(drop);
    if (db.recentDrops.length > 40) db.recentDrops = db.recentDrops.slice(0, 40);
    save(db);
    return drop;
  },

  getRecentDrops(limit = 20) {
    return (db.recentDrops || []).slice(0, limit);
  },

  // Забрать предмет без удаления записи цены и т.д.
  takeItem(userId, itemId) {
    const user = this.findUserById(userId);
    if (!user) return null;
    const idx = user.inventory.findIndex(i => i.id === Number(itemId));
    if (idx === -1) return null;
    const [item] = user.inventory.splice(idx, 1);
    save(db);
    return item;
  },

  giveItem(userId, item) {
    const user = this.findUserById(userId);
    if (!user) return null;
    const copy = {
      ...item,
      id: db.nextInvId++,
      obtained_at: new Date().toISOString()
    };
    user.inventory.push(copy);
    save(db);
    return copy;
  },

  createTrade({ fromId, fromUsername, toId, toUsername, offerIds, requestIds }) {
    if (!db.trades) db.trades = [];
    if (!db.nextTradeId) db.nextTradeId = 1;
    const trade = {
      id: db.nextTradeId++,
      fromId,
      fromUsername,
      toId,
      toUsername,
      offerIds: offerIds.map(Number),
      requestIds: (requestIds || []).map(Number),
      status: 'pending',
      created_at: new Date().toISOString()
    };
    db.trades.push(trade);
    save(db);
    return trade;
  },

  getTradesForUser(userId) {
    const uid = Number(userId);
    return (db.trades || [])
      .filter(t => t.status === 'pending' && (t.fromId === uid || t.toId === uid))
      .sort((a, b) => b.id - a.id);
  },

  findTrade(id) {
    return (db.trades || []).find(t => t.id === Number(id)) || null;
  },

  updateTrade(id, patch) {
    const t = this.findTrade(id);
    if (!t) return null;
    Object.assign(t, patch);
    save(db);
    return t;
  }
};

module.exports = store;
