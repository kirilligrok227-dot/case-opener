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
      battles: [],
      nextBattleId: 1,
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
  // Если ранее глобально поменяли под Legend — вернуть обычные
  if (data.chances && data.chances.covert === 0.26 && data.chances.special === 0.64) {
    data.chances.covert = 0.64;
    data.chances.special = 0.26;
  }
  if (!data.wearChances) data.wearChances = DEFAULT_WEAR.map(w => ({ ...w }));
  if (!data.globalStats) data.globalStats = { totalOpens: 0, ...emptyRarityStats() };
  if (!data.messages) data.messages = [];
  // mentions counter on users
  for (const u of data.users || []) {
    if (typeof u.unreadMentions !== 'number') u.unreadMentions = 0;
  }
  if (!data.recentDrops) data.recentDrops = [];
  if (!data.trades) data.trades = [];
  if (!data.nextTradeId) data.nextTradeId = 1;
  if (!data.battles) data.battles = [];
  if (!data.nextBattleId) data.nextBattleId = 1;
  if (!data.nextMsgId) data.nextMsgId = 1;
  data.users.forEach(u => {
    if (!u.stats) u.stats = emptyRarityStats();
  });
  return data;
}

function save(data) {
  const json = JSON.stringify(data, null, 2);
  fs.writeFileSync(DB_PATH, json);

  // Автобэкап при каждом сохранении (ротация)
  try {
    const backupDir = path.join(DATA_DIR, 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `data-${stamp}.json`);
    fs.writeFileSync(backupPath, json);

    // Оставляем последние 20 бэкапов
    const files = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('data-') && f.endsWith('.json'))
      .sort();
    while (files.length > 20) {
      const old = files.shift();
      try { fs.unlinkSync(path.join(backupDir, old)); } catch (_) {}
    }
  } catch (e) {
    console.warn('backup failed:', e.message);
  }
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
    const name = String(username || '').trim().toLowerCase();
    return db.users.find(u => String(u.username || '').toLowerCase() === name) || null;
  },

  getAllUsers() {
    return db.users.map(u => ({ ...u }));
  },

  getDbPath() {
    return DB_PATH;
  },

  getDataDir() {
    return DATA_DIR;
  },

  exportData() {
    return JSON.parse(JSON.stringify(db));
  },

  listBackups() {
    const backupDir = path.join(DATA_DIR, 'backups');
    if (!fs.existsSync(backupDir)) return [];
    return fs.readdirSync(backupDir)
      .filter(f => f.startsWith('data-') && f.endsWith('.json'))
      .sort()
      .reverse()
      .map(name => {
        const full = path.join(backupDir, name);
        const st = fs.statSync(full);
        return { name, size: st.size, mtime: st.mtime.toISOString() };
      });
  },

  readBackup(name) {
    if (!name || name.includes('..') || name.includes('/') || name.includes('\\')) return null;
    const full = path.join(DATA_DIR, 'backups', name);
    if (!fs.existsSync(full)) return null;
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  },

  restoreFromObject(data) {
    if (!data || !Array.isArray(data.users)) {
      throw new Error('Неверный формат бэкапа');
    }
    // полная замена
    Object.keys(db).forEach(k => { delete db[k]; });
    Object.assign(db, data);
    if (!db.messages) db.messages = [];
    if (!db.recentDrops) db.recentDrops = [];
    if (!db.trades) db.trades = [];
    save(db);
    return true;
  },

  createManualBackup() {
    const backupDir = path.join(DATA_DIR, 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const name = `manual-${stamp}.json`;
    const full = path.join(backupDir, name);
    fs.writeFileSync(full, JSON.stringify(db, null, 2));
    return { name, path: full };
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

  getUnreadMentions(userId) {
    const u = this.findUserById(userId);
    return u ? (u.unreadMentions || 0) : 0;
  },

  addMentionsForUsernames(fromUserId, usernames) {
    if (!usernames || !usernames.length) return [];
    const mentioned = [];
    const seen = new Set();
    for (const raw of usernames) {
      const name = String(raw || '').trim().toLowerCase();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const u = this.findUserByUsername(name);
      if (!u) continue;
      if (u.id === fromUserId) continue; // не себя
      u.unreadMentions = (u.unreadMentions || 0) + 1;
      mentioned.push(u.username);
    }
    if (mentioned.length) save(db);
    return mentioned;
  },

  clearMentions(userId) {
    const u = this.findUserById(userId);
    if (!u) return;
    u.unreadMentions = 0;
    save(db);
  },


  createBattle(battle) {
    if (!db.battles) db.battles = [];
    if (!db.nextBattleId) db.nextBattleId = 1;
    battle.id = db.nextBattleId++;
    battle.created_at = new Date().toISOString();
    db.battles.unshift(battle);
    // keep last 80
    if (db.battles.length > 80) db.battles = db.battles.slice(0, 80);
    save(db);
    return battle;
  },

  getBattles() {
    return (db.battles || []).map(b => ({ ...b }));
  },

  getBattle(id) {
    return (db.battles || []).find(b => b.id === Number(id)) || null;
  },

  updateBattle(id, patch) {
    const b = (db.battles || []).find(x => x.id === Number(id));
    if (!b) return null;
    Object.assign(b, patch);
    save(db);
    return { ...b };
  },
  addDrop(username, skin, meta = {}) {
    if (!db.recentDrops) db.recentDrops = [];
    const now = Date.now();
    // задержка показа в ленте (мс) — интрига до конца анимации
    let delay = Number(meta.revealDelayMs);
    if (!Number.isFinite(delay) || delay < 0) delay = 0;
    const drop = {
      id: now + Math.floor(Math.random() * 1000),
      username,
      name: skin.name,
      weapon: skin.weapon,
      rarity: skin.rarity,
      price: skin.price,
      wearName: skin.wearName || '',
      statTrak: !!skin.statTrak,
      skin_id: skin.skin_id || skin.id || null,
      source: meta.source || 'case', // case | upgrade
      caseName: meta.caseName || null,
      chance: meta.chance != null ? Number(meta.chance) : null,
      created_at: new Date().toISOString(),
      revealAt: now + delay
    };
    db.recentDrops.unshift(drop);
    if (db.recentDrops.length > 40) db.recentDrops = db.recentDrops.slice(0, 40);
    save(db);
    return drop;
  },

  getRecentDrops(limit = 20) {
    const now = Date.now();
    return (db.recentDrops || [])
      .filter(d => !d.revealAt || d.revealAt <= now)
      .slice(0, limit)
      .map(d => {
        // клиенту revealAt не нужен
        const { revealAt, ...rest } = d;
        return rest;
      });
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
