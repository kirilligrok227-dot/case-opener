const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('./db');
const { getCase, rollSkin, getAllBaseSkins, findBaseSkin, WEAR_TIERS, STATTRAK_MULT } = require('./gameData');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'case-opener-secret-change-me-in-production-2026';

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Нужна авторизация' });
  }
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Неверный или истёкший токен' });
  }
}


// Дата по Москве YYYY-MM-DD
function mskDateString(d = new Date()) {
  return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Moscow' }); // YYYY-MM-DD
}

function canClaimDaily(user) {
  const today = mskDateString();
  return user.lastDailyClaim !== today;
}


function normalizeUserInventory(user) {
  if (!user || !Array.isArray(user.inventory)) return user;
  try {
    user.inventory = user.inventory.map(item => {
      try {
        const base = findBaseSkin(item.skin_id || item.id);
        if (!base) return item;
        return Object.assign({}, item, {
          rarity: base.rarity || item.rarity,
          weapon: base.weapon || item.weapon
        });
      } catch (_) {
        return item;
      }
    });
  } catch (_) {}
  return user;
}

function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: 'Только для администратора' });
  }
  next();
}

// ===== Auth =====
app.post('/api/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Укажите логин и пароль' });
  if (username.length < 3 || username.length > 20) return res.status(400).json({ error: 'Логин от 3 до 20 символов' });
  if (password.length < 4) return res.status(400).json({ error: 'Пароль минимум 4 символа' });
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return res.status(400).json({ error: 'Логин: только буквы, цифры и _' });

  if (String(username).toLowerCase() === 'admin') {
    return res.status(400).json({ error: 'Этот логин зарезервирован' });
  }
  if (store.findUserByUsername(username)) {
    return res.status(400).json({ error: 'Такой логин уже занят' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const user = store.createUser(username, hash);
  const token = jwt.sign(
    { id: user.id, username: user.username, isAdmin: false },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
  res.json({
    token,
    user: { id: user.id, username: user.username, isAdmin: false, balance: user.balance }
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Укажите логин и пароль' });

  const user = store.findUserByUsername(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, isAdmin: !!user.is_admin },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      isAdmin: !!user.is_admin,
      balance: user.balance
    }
  });
});

app.get('/api/me', auth, (req, res) => {
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json({
    id: user.id,
    username: user.username,
    isAdmin: !!user.is_admin,
    balance: user.balance,
    openedCount: user.opened_count,
    inventory: normalizeUserInventory(user).inventory,
    stats: user.stats || {},
    globalStats: store.getGlobalStats(),
    chances: store.getChances(),
    dailyAvailable: canClaimDaily(user),
    lastDailyClaim: user.lastDailyClaim || null,
    unreadMentions: user.unreadMentions || 0
  });
});



// ===== Profile =====
app.get('/api/profile/check-username', auth, (req, res) => {
  const username = String(req.query.username || '').trim();
  if (username.length < 3 || username.length > 16) {
    return res.json({ available: false, reason: 'Ник от 3 до 16 символов' });
  }
  if (!/^[A-Za-z0-9_а-яА-ЯёЁ]+$/.test(username)) {
    return res.json({ available: false, reason: 'Только буквы, цифры и _' });
  }
  const me = store.findUserById(req.user.id);
  const taken = store.findUserByUsername(username);
  if (taken && (!me || taken.id !== me.id)) {
    return res.json({ available: false, reason: 'Такой ник уже занят' });
  }
  if (username.toLowerCase() === 'admin' && !(me && me.is_admin)) {
    return res.json({ available: false, reason: 'Этот ник зарезервирован' });
  }
  res.json({ available: true, reason: 'Ник свободен' });
});

app.post('/api/profile/username', auth, (req, res) => {
  const username = String((req.body && req.body.username) || '').trim();
  if (username.length < 3 || username.length > 16) {
    return res.status(400).json({ error: 'Ник от 3 до 16 символов' });
  }
  if (!/^[A-Za-z0-9_а-яА-ЯёЁ]+$/.test(username)) {
    return res.status(400).json({ error: 'Только буквы, цифры и _' });
  }
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  if (user.is_admin) {
    return res.status(400).json({ error: 'Админ не может сменить ник' });
  }
  if (username.toLowerCase() === 'admin') {
    return res.status(400).json({ error: 'Этот ник зарезервирован' });
  }
  const taken = store.findUserByUsername(username);
  if (taken && taken.id !== user.id) {
    return res.status(400).json({ error: 'Такой ник уже занят' });
  }
  store.updateUser(user.id, { username });
  const token = jwt.sign(
    { id: user.id, username, isAdmin: !!user.is_admin },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
  res.json({ username, token });
});

app.post('/api/profile/password', auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Укажите текущий и новый пароль' });
  }
  if (String(newPassword).length < 4) {
    return res.status(400).json({ error: 'Новый пароль минимум 4 символа' });
  }
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  if (!bcrypt.compareSync(String(currentPassword), user.password_hash)) {
    return res.status(400).json({ error: 'Неверный текущий пароль' });
  }
  store.updateUser(user.id, { password_hash: bcrypt.hashSync(String(newPassword), 10) });
  res.json({ ok: true });
});

// ===== Daily reward (00:00 MSK) =====
app.post('/api/daily-claim', auth, (req, res) => {
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  if (!canClaimDaily(user)) {
    return res.status(400).json({ error: 'Подарок уже получен сегодня. Следующий в 00:00 МСК' });
  }

  const reward = 1000;
  const today = mskDateString();
  store.updateUser(user.id, {
    balance: user.balance + reward,
    lastDailyClaim: today
  });
  const updated = store.findUserById(user.id);
  res.json({
    balance: updated.balance,
    reward,
    lastDailyClaim: today,
    dailyAvailable: false
  });
});

// ===== Game =====
app.post('/api/open-case', auth, (req, res) => {
  const { caseId } = req.body || {};
  let count = parseInt(req.body?.count, 10);
  if (!Number.isFinite(count) || count < 1) count = 1;
  const allowed = [1, 2, 3, 5, 10];
  if (!allowed.includes(count)) {
    return res.status(400).json({ error: 'Можно открыть 1, 2, 3, 5 или 10 кейсов' });
  }
  if (!caseId) return res.status(400).json({ error: 'Укажите кейс' });

  const caseData = getCase(caseId);
  if (!caseData) return res.status(400).json({ error: 'Кейс не найден' });

  const unitCost = caseData.price + caseData.keyPrice;
  const totalCost = unitCost * count;
  const user = store.findUserById(req.user.id);
  if (!user || user.balance < totalCost) {
    return res.status(400).json({ error: 'Недостаточно средств' });
  }

  const personal = user.personalChances || null;
  const items = [];
  const skins = [];

  // задержка ленты: 1 кейс ~5.5с; мульти — после каждой «быстрой» анимации + 0.3с в конце
  for (let i = 0; i < count; i++) {
    const wonSkin = rollSkin(caseData, personal);
    store.recordOpen(user.id, wonSkin.rarity, wonSkin.statTrak);
    let revealDelayMs;
    if (count === 1) {
      revealDelayMs = 5800;
    } else {
      // ~1.6с на спин + 0.18 пауза, индекс с 0
      revealDelayMs = Math.round((i + 1) * 1780 + 300);
    }
    store.addDrop(user.username, wonSkin, {
      source: 'case',
      caseName: caseData.name,
      revealDelayMs
    });
    const item = store.addInventoryItem(user.id, wonSkin);
    items.push(item);
    skins.push(wonSkin);
  }

  store.updateUser(user.id, {
    balance: user.balance - totalCost,
    opened_count: (user.opened_count || 0) + count
  });

  const updated = store.findUserById(user.id);
  // совместимость: item/skin = первый (для старого клиента)
  res.json({
    balance: updated.balance,
    count,
    items,
    skins,
    item: items[0],
    skin: skins[0],
    stats: updated.stats,
    globalStats: store.getGlobalStats()
  });
});

app.post('/api/sell', auth, (req, res) => {
  const { inventoryId } = req.body || {};
  if (!inventoryId) return res.status(400).json({ error: 'Укажите предмет' });

  const item = store.removeInventoryItem(req.user.id, inventoryId);
  if (!item) return res.status(404).json({ error: 'Предмет не найден' });

  const user = store.findUserById(req.user.id);
  store.updateUser(user.id, { balance: user.balance + item.price });
  const updated = store.findUserById(user.id);

  res.json({ balance: updated.balance, soldPrice: item.price });
});

app.post('/api/sell-many', auth, (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  if (!ids.length) return res.status(400).json({ error: 'Нет предметов' });
  let soldTotal = 0;
  const soldIds = [];
  for (const id of ids) {
    const item = store.removeInventoryItem(req.user.id, id);
    if (item) {
      soldTotal += Number(item.price) || 0;
      soldIds.push(Number(id));
    }
  }
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  store.updateUser(user.id, { balance: user.balance + soldTotal });
  const updated = store.findUserById(user.id);
  res.json({ balance: updated.balance, soldTotal, soldIds });
});

app.post('/api/sell-all', auth, (req, res) => {
  const total = store.clearInventory(req.user.id);
  if (total === 0) {
    const user = store.findUserById(req.user.id);
    return res.json({ balance: user.balance, soldTotal: 0 });
  }
  const user = store.findUserById(req.user.id);
  store.updateUser(user.id, { balance: user.balance + total });
  const updated = store.findUserById(user.id);
  res.json({ balance: updated.balance, soldTotal: total });
});


// ===== Upgrade =====

// ===== Upgrade =====
function buildUpgradeTargets(item) {
  const base = findBaseSkin(item.skin_id) || {
    id: item.skin_id || item.id,
    name: String(item.name || '').replace(/^StatTrak™\s*/i, ''),
    weapon: item.weapon,
    rarity: item.rarity,
    price: Number(item.price) || 0
  };

  const invPrice = Number(item.price) || 0;
  const targets = [];
  const seen = new Set();

  // Все скины каталога × все износы × обычный/StatTrak — только строго дороже текущего
  for (const sk of getAllBaseSkins()) {
    for (const w of WEAR_TIERS) {
      for (const st of [false, true]) {
        let price = Math.round(Number(sk.price) * w.priceMult);
        if (st) price = Math.round(price * STATTRAK_MULT);
        if (!(price > invPrice)) continue;
        // мин. шанс 10%: цель не дороже, чем в 10 раз
        if (price > invPrice * 10) continue;

        const id = st
          ? `${sk.id}__st_${w.id}`
          : (w.id === 'ft' ? sk.id : `${sk.id}__wear_${w.id}`);
        if (seen.has(id)) continue;
        seen.add(id);

        const baseName = String(sk.name || '').replace(/^StatTrak™\s*/i, '');
        targets.push({
          id,
          baseId: sk.id,
          name: st ? `StatTrak™ ${baseName}` : baseName,
          weapon: sk.weapon,
          rarity: sk.rarity,
          price,
          wear: w.id,
          wearName: w.name,
          statTrak: st,
          kind: sk.id === base.id ? (st ? 'stattrak' : 'wear') : 'other'
        });
      }
    }
  }

  const filtered = targets.filter(t => {
    const ch = (invPrice / Math.max(Number(t.price), 1)) * 100;
    return ch >= 10 && ch <= 90 + 1e-9;
  });
  filtered.sort((a, b) => a.price - b.price);
  return filtered;
}


const UPGRADE_CHANCE_TIERS = [90, 75, 60, 50, 40, 25, 10];
const UPGRADE_CHANCE_TOL = 4; // ±4%

function chanceOf(itemPrice, targetPrice) {
  return (Number(itemPrice) / Math.max(Number(targetPrice), 1)) * 100;
}

function targetsForChanceTier(item, desiredPct) {
  const all = buildUpgradeTargets(item);
  const lo = Math.max(10, desiredPct - UPGRADE_CHANCE_TOL);
  const hi = Math.min(90, desiredPct + UPGRADE_CHANCE_TOL);
  return all.filter(t => {
    const ch = chanceOf(item.price, t.price);
    return ch >= lo && ch <= hi;
  });
}

function pickRandomTarget(item, desiredPct) {
  const list = targetsForChanceTier(item, desiredPct);
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}


app.get('/api/upgrade/targets', auth, (req, res) => {
  const inventoryId = Number(req.query.inventoryId) || 0;
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const item = (user.inventory || []).find(i => i.id === inventoryId);
  if (!item) return res.json({ targets: [], tiers: [] });

  const targets = buildUpgradeTargets(item);
  const tiers = UPGRADE_CHANCE_TIERS.map(pct => {
    const list = targetsForChanceTier(item, pct);
    return { pct, available: list.length > 0, count: list.length };
  });
  res.json({ targets, tiers });
});

app.post('/api/upgrade', auth, (req, res) => {
  const { inventoryId, desiredChance, targetSkinId } = req.body || {};
  if (!inventoryId) {
    return res.status(400).json({ error: 'Выберите предмет' });
  }

  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const item = (user.inventory || []).find(i => i.id === Number(inventoryId));
  if (!item) return res.status(404).json({ error: 'Предмет не найден в инвентаре' });

  let desired = parseInt(desiredChance, 10);
  if (!UPGRADE_CHANCE_TIERS.includes(desired)) {
    // совместимость: если передали targetSkinId
    desired = null;
  }

  let target = null;
  if (desired != null) {
    target = pickRandomTarget(item, desired);
    if (!target) {
      return res.status(400).json({ error: 'Нет подходящих скинов для этого шанса. Выбери другой %.' });
    }
  } else if (targetSkinId) {
    target = buildUpgradeTargets(item).find(t => String(t.id) === String(targetSkinId));
    if (!target) {
      return res.status(400).json({ error: 'Цель недоступна' });
    }
  } else {
    return res.status(400).json({ error: 'Выберите шанс апгрейда' });
  }

  if (Number(target.price) <= Number(item.price)) {
    return res.status(400).json({ error: 'Цель должна быть дороже вашего скина' });
  }

  let displayChance = chanceOf(item.price, target.price);
  if (displayChance > 90) displayChance = 90;
  if (displayChance < 10) {
    return res.status(400).json({ error: 'Слишком низкий шанс (минимум 10%).' });
  }

  const luck = Number(user.upgradeLuck) > 0 ? Number(user.upgradeLuck) : 1;
  let realChance = displayChance * luck;
  if (realChance > 90) realChance = 90;
  if (realChance < 10) realChance = 10;

  const roll = Math.random() * 100;
  const success = roll < realChance;

  store.removeInventoryItem(user.id, inventoryId);

  const displayRounded = Math.round(displayChance * 100) / 100;

  if (success) {
    const newSkin = {
      id: target.baseId || target.id,
      name: target.name,
      weapon: target.weapon,
      rarity: target.rarity,
      price: target.price,
      wear: target.wear || 'ft',
      wearName: target.wearName || 'После полевых испытаний',
      statTrak: !!target.statTrak
    };
    if (newSkin.statTrak && !/^StatTrak™/i.test(newSkin.name)) {
      newSkin.name = `StatTrak™ ${String(newSkin.name).replace(/^StatTrak™\s*/i, '')}`;
    }
    const added = store.addInventoryItem(user.id, newSkin);
    const updated = store.findUserById(user.id);
    store.addDrop(user.username, {
      ...newSkin,
      skin_id: newSkin.id
    }, { source: 'upgrade', chance: displayRounded, revealDelayMs: 5200 });
    return res.json({
      success: true,
      chance: displayRounded,
      desiredChance: desired,
      target,
      item: added,
      inventory: updated.inventory,
      balance: updated.balance
    });
  }

  const updated = store.findUserById(user.id);
  res.json({
    success: false,
    chance: displayRounded,
    desiredChance: desired,
    target,
    inventory: updated.inventory,
    balance: updated.balance
  });
});


// ===== Admin =====
app.get('/api/admin/users', auth, adminOnly, (req, res) => {
  res.json(store.getUsers());
});

app.get('/api/admin/users/:id', auth, adminOnly, (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json({
    id: user.id,
    username: user.username,
    is_admin: !!user.is_admin,
    balance: user.balance,
    opened_count: user.opened_count,
    created_at: user.created_at,
    inventory: user.inventory,
    stats: user.stats || {},
    personalChances: user.personalChances || null,
    upgradeLuck: user.upgradeLuck != null ? user.upgradeLuck : 1
  });
});

app.patch('/api/admin/users/:id/balance', auth, adminOnly, (req, res) => {
  const { balance } = req.body || {};
  if (typeof balance !== 'number' || balance < 0 || balance > 999999999) {
    return res.status(400).json({ error: 'Некорректный баланс' });
  }
  const user = store.updateUser(req.params.id, { balance });
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json({ ok: true, balance });
});

app.delete('/api/admin/users/:id/inventory/:itemId', auth, adminOnly, (req, res) => {
  const item = store.removeInventoryItem(req.params.id, req.params.itemId);
  if (!item) return res.status(404).json({ error: 'Предмет не найден' });
  res.json({ ok: true });
});

app.post('/api/admin/users/:id/inventory', auth, adminOnly, (req, res) => {
  const skin = req.body || {};
  if (!skin.name || !skin.weapon || !skin.rarity || typeof skin.price !== 'number') {
    return res.status(400).json({ error: 'Некорректные данные скина' });
  }
  const item = store.addInventoryItem(req.params.id, skin);
  if (!item) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json(item);
});

app.delete('/api/admin/users/:id', auth, adminOnly, (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: 'Нельзя удалить самого себя' });
  }
  if (!store.deleteUser(req.params.id)) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }
  res.json({ ok: true });
});



// Множитель удачи в апгрейде
app.post('/api/admin/users/:id/upgrade-luck', auth, adminOnly, (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  let luck = Number(req.body?.upgradeLuck);
  if (!Number.isFinite(luck) || luck < 0.1) luck = 1;
  if (luck > 50) luck = 50;
  store.updateUser(user.id, { upgradeLuck: luck });
  res.json({ upgradeLuck: luck });
});

// Персональные шансы игрока
app.get('/api/admin/users/:id/chances', auth, adminOnly, (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json({
    personalChances: user.personalChances || null,
    globalChances: store.getChances()
  });
});

app.post('/api/admin/users/:id/chances', auth, adminOnly, (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  const { chances, enabled } = req.body || {};

  if (enabled === false || chances === null) {
    store.updateUser(user.id, { personalChances: null });
    return res.json({ personalChances: null });
  }

  const keys = ['milspec', 'restricted', 'classified', 'covert', 'special', 'statTrak'];
  const pc = {};
  for (const k of keys) {
    const v = Number(chances?.[k]);
    pc[k] = (Number.isFinite(v) && v >= 0 && v <= 100) ? v : store.getChances()[k];
  }
  store.updateUser(user.id, { personalChances: pc });
  res.json({ personalChances: pc });
});

// Шансы (админ)
app.get('/api/admin/chances', auth, adminOnly, (req, res) => {
  res.json({
    chances: store.getChances(),
    wearChances: store.getWearChances()
  });
});

app.post('/api/admin/chances', auth, adminOnly, (req, res) => {
  const { chances, wearChances } = req.body || {};
  let result = {};
  if (chances) result.chances = store.setChances(chances);
  if (wearChances) result.wearChances = store.setWearChances(wearChances);
  if (!chances && !wearChances) {
    return res.status(400).json({ error: 'Нет данных' });
  }
  // Если меняли только одно — докинем второе
  if (!result.chances) result.chances = store.getChances();
  if (!result.wearChances) result.wearChances = store.getWearChances();
  res.json(result);
});

app.post('/api/admin/chances/reset', auth, adminOnly, (req, res) => {
  res.json(store.resetChances());
});



// ===== Battles (1v1) =====
app.get('/api/battles', auth, (req, res) => {
  const list = store.getBattles().slice(0, 40).map(b => ({
    id: b.id,
    caseId: b.caseId,
    caseName: b.caseName,
    count: b.count,
    unitCost: b.unitCost,
    totalCost: b.totalCost,
    status: b.status,
    creatorId: b.creatorId,
    creatorName: b.creatorName,
    joinerId: b.joinerId || null,
    joinerName: b.joinerName || null,
    winnerId: b.winnerId || null,
    winnerName: b.winnerName || null,
    creatorTotal: b.creatorTotal,
    joinerTotal: b.joinerTotal,
    isDraw: !!b.isDraw,
    created_at: b.created_at,
    finished_at: b.finished_at || null
  }));
  res.json(list);
});

app.get('/api/battles/:id', auth, (req, res) => {
  const b = store.getBattle(req.params.id);
  if (!b) return res.status(404).json({ error: 'Батл не найден' });
  res.json(b);
});

app.post('/api/battles', auth, (req, res) => {
  const caseId = req.body && req.body.caseId;
  let count = parseInt(req.body && req.body.count, 10);
  if (![1, 2, 3, 5, 10].includes(count)) count = 1;
  const caseData = getCase(caseId);
  if (!caseData) return res.status(400).json({ error: 'Кейс не найден' });

  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const unitCost = caseData.price + caseData.keyPrice;
  const totalCost = unitCost * count;
  if (user.balance < totalCost) {
    return res.status(400).json({ error: 'Недостаточно средств' });
  }

  store.updateUser(user.id, { balance: user.balance - totalCost });

  const battle = store.createBattle({
    caseId: caseData.id,
    caseName: caseData.name,
    count,
    unitCost,
    totalCost,
    status: 'open',
    creatorId: user.id,
    creatorName: user.username,
    joinerId: null,
    joinerName: null,
    creatorSkins: null,
    joinerSkins: null,
    creatorTotal: null,
    joinerTotal: null,
    winnerId: null,
    winnerName: null,
    isDraw: false
  });

  const updated = store.findUserById(user.id);
  res.json({ battle, balance: updated.balance });
});

app.post('/api/battles/:id/join', auth, (req, res) => {
  const battle = store.getBattle(req.params.id);
  if (!battle) return res.status(404).json({ error: 'Батл не найден' });
  if (battle.status !== 'open') return res.status(400).json({ error: 'Батл уже недоступен' });
  if (battle.creatorId === req.user.id) {
    return res.status(400).json({ error: 'Нельзя вступить в свой батл' });
  }

  const joiner = store.findUserById(req.user.id);
  if (!joiner) return res.status(404).json({ error: 'Пользователь не найден' });
  if (joiner.balance < battle.totalCost) {
    return res.status(400).json({ error: 'Недостаточно средств' });
  }

  const caseData = getCase(battle.caseId);
  if (!caseData) return res.status(400).json({ error: 'Кейс не найден' });

  const creator = store.findUserById(battle.creatorId);
  if (!creator) return res.status(400).json({ error: 'Создатель не найден' });

  store.updateUser(joiner.id, { balance: joiner.balance - battle.totalCost });

  const creatorPers = creator.personalChances || null;
  const joinerPers = joiner.personalChances || null;

  const creatorSkins = [];
  const joinerSkins = [];
  for (let i = 0; i < battle.count; i++) {
    creatorSkins.push(rollSkin(caseData, creatorPers));
    joinerSkins.push(rollSkin(caseData, joinerPers));
  }

  const creatorTotal = creatorSkins.reduce((s, x) => s + (Number(x.price) || 0), 0);
  const joinerTotal = joinerSkins.reduce((s, x) => s + (Number(x.price) || 0), 0);

  let winnerId = null;
  let winnerName = null;
  let isDraw = false;
  if (creatorTotal > joinerTotal) {
    winnerId = creator.id;
    winnerName = creator.username;
  } else if (joinerTotal > creatorTotal) {
    winnerId = joiner.id;
    winnerName = joiner.username;
  } else {
    isDraw = true;
  }

  const allSkins = creatorSkins.concat(joinerSkins);

  if (isDraw) {
    for (const sk of creatorSkins) {
      store.recordOpen(creator.id, sk.rarity, sk.statTrak);
      store.addInventoryItem(creator.id, sk);
    }
    for (const sk of joinerSkins) {
      store.recordOpen(joiner.id, sk.rarity, sk.statTrak);
      store.addInventoryItem(joiner.id, sk);
    }
  } else {
    const winId = winnerId;
    const winUser = store.findUserById(winId);
    for (const sk of allSkins) {
      store.recordOpen(winId, sk.rarity, sk.statTrak);
      if (winUser) store.addDrop(winUser.username, sk, { source: 'case', caseName: 'Battle · ' + caseData.name, revealDelayMs: 2500 });
      store.addInventoryItem(winId, sk);
    }
  }

  store.updateUser(creator.id, {
    opened_count: (creator.opened_count || 0) + battle.count
  });
  const joinerFresh = store.findUserById(joiner.id);
  store.updateUser(joiner.id, {
    opened_count: ((joinerFresh && joinerFresh.opened_count) || joiner.opened_count || 0) + battle.count
  });

  const finished = store.updateBattle(battle.id, {
    status: 'finished',
    joinerId: joiner.id,
    joinerName: joiner.username,
    creatorSkins,
    joinerSkins,
    creatorTotal,
    joinerTotal,
    winnerId,
    winnerName,
    isDraw,
    finished_at: new Date().toISOString()
  });

  const me = store.findUserById(req.user.id);
  res.json({ battle: finished, balance: me.balance });
});

app.post('/api/battles/:id/cancel', auth, (req, res) => {
  const battle = store.getBattle(req.params.id);
  if (!battle) return res.status(404).json({ error: 'Батл не найден' });
  if (battle.status !== 'open') return res.status(400).json({ error: 'Нельзя отменить' });
  if (battle.creatorId !== req.user.id && !req.user.isAdmin) {
    return res.status(403).json({ error: 'Только создатель' });
  }
  const creator = store.findUserById(battle.creatorId);
  if (creator) {
    store.updateUser(creator.id, { balance: creator.balance + battle.totalCost });
  }
  store.updateBattle(battle.id, { status: 'cancelled' });
  const me = store.findUserById(req.user.id);
  res.json({ ok: true, balance: me ? me.balance : 0 });
});

// ===== Chat =====
app.get('/api/chat', auth, (req, res) => {
  // открытие чата сбрасывает упоминания
  store.clearMentions(req.user.id);
  res.json({
    messages: store.getMessages(80),
    unreadMentions: 0
  });
});

app.get('/api/chat/mentions', auth, (req, res) => {
  res.json({ unreadMentions: store.getUnreadMentions(req.user.id) });
});

app.post('/api/chat', auth, (req, res) => {
  const text = (req.body && req.body.text) || '';
  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  const msg = store.addMessage(user.id, user.username, text);
  if (!msg) return res.status(400).json({ error: 'Пустое сообщение (макс. 200 символов)' });

  // @ник @Ник
  const tags = String(text).match(/@([A-Za-z0-9_а-яА-ЯёЁ]{2,20})/g) || [];
  const names = tags.map(t => t.slice(1));
  const mentioned = store.addMentionsForUsernames(user.id, names);
  msg.mentions = mentioned;
  res.json(msg);
});

app.delete('/api/chat', auth, adminOnly, (req, res) => {
  store.clearMessages();
  res.json({ ok: true });
});




// ===== Backup =====
app.get('/api/admin/backup', auth, adminOnly, (req, res) => {
  const data = store.exportData();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="case-opener-backup.json"');
  res.send(JSON.stringify(data, null, 2));
});

app.get('/api/admin/backups', auth, adminOnly, (req, res) => {
  res.json({
    dataDir: store.getDataDir(),
    dbPath: store.getDbPath(),
    backups: store.listBackups()
  });
});

app.post('/api/admin/backup/create', auth, adminOnly, (req, res) => {
  const info = store.createManualBackup();
  res.json({ ok: true, ...info, backups: store.listBackups() });
});

app.post('/api/admin/backup/restore', auth, adminOnly, (req, res) => {
  const { name, data } = req.body || {};
  try {
    if (name) {
      const parsed = store.readBackup(name);
      if (!parsed) return res.status(404).json({ error: 'Бэкап не найден' });
      store.restoreFromObject(parsed);
    } else if (data) {
      store.restoreFromObject(typeof data === 'string' ? JSON.parse(data) : data);
    } else {
      return res.status(400).json({ error: 'Укажите name или data' });
    }
    res.json({ ok: true, message: 'Восстановлено. Обновите страницу.' });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Ошибка восстановления' });
  }
});

// ===== Leaderboard =====
app.get('/api/leaderboard', auth, (req, res) => {
  const users = store.getAllUsers().filter(u => !u.is_admin);
  const rows = users.map(u => {
    const inv = u.inventory || [];
    const invValue = inv.reduce((sum, i) => sum + (Number(i.price) || 0), 0);
    return {
      id: u.id,
      username: u.username,
      balance: u.balance || 0,
      invValue,
      invCount: inv.length,
      opened: u.opened_count || 0,
      totalWealth: (u.balance || 0) + invValue
    };
  });

  const byWealth = [...rows].sort((a, b) => b.totalWealth - a.totalWealth).slice(0, 20);
  const byOpens = [...rows].sort((a, b) => b.opened - a.opened).slice(0, 20);
  const byInv = [...rows].sort((a, b) => b.invValue - a.invValue).slice(0, 20);

  res.json({ byWealth, byOpens, byInv });
});

// ===== Gift & Trades =====
app.get('/api/trade/user/:username', auth, (req, res) => {
  const user = store.findUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'Игрок не найден' });
  if (user.id === req.user.id) return res.status(400).json({ error: 'Нельзя трейдить с собой' });
  res.json({
    id: user.id,
    username: user.username,
    inventory: user.inventory || []
  });
});

app.post('/api/gift', auth, (req, res) => {
  const { inventoryId, toUsername } = req.body || {};
  if (!inventoryId || !toUsername) {
    return res.status(400).json({ error: 'Укажите предмет и игрока' });
  }
  const toUser = store.findUserByUsername(String(toUsername).trim());
  if (!toUser) return res.status(404).json({ error: 'Игрок не найден' });
  if (toUser.id === req.user.id) return res.status(400).json({ error: 'Нельзя подарить себе' });

  const item = store.takeItem(req.user.id, inventoryId);
  if (!item) return res.status(404).json({ error: 'Предмет не найден' });

  const given = store.giveItem(toUser.id, item);
  const me = store.findUserById(req.user.id);
  res.json({ ok: true, given, inventory: me.inventory, balance: me.balance });
});

app.get('/api/trades', auth, (req, res) => {
  const list = store.getTradesForUser(req.user.id);
  // дополняем предметами
  const enriched = list.map(t => {
    const from = store.findUserById(t.fromId);
    const to = store.findUserById(t.toId);
    const offerItems = (from?.inventory || []).filter(i => t.offerIds.includes(i.id));
    const requestItems = (to?.inventory || []).filter(i => t.requestIds.includes(i.id));
    // если предметов уже нет — помечаем
    return {
      ...t,
      offerItems,
      requestItems,
      offerMissing: t.offerIds.length - offerItems.length,
      requestMissing: t.requestIds.length - requestItems.length
    };
  });
  res.json(enriched);
});

app.post('/api/trades', auth, (req, res) => {
  const { toUsername, offerIds, requestIds } = req.body || {};
  if (!toUsername || !Array.isArray(offerIds) || offerIds.length === 0) {
    return res.status(400).json({ error: 'Выберите игрока и свои предметы' });
  }
  const toUser = store.findUserByUsername(String(toUsername).trim());
  if (!toUser) return res.status(404).json({ error: 'Игрок не найден' });
  if (toUser.id === req.user.id) return res.status(400).json({ error: 'Нельзя трейдить с собой' });

  const me = store.findUserById(req.user.id);
  const myIds = offerIds.map(Number);
  const theirIds = (requestIds || []).map(Number);

  for (const id of myIds) {
    if (!(me.inventory || []).some(i => i.id === id)) {
      return res.status(400).json({ error: 'У вас нет одного из предметов' });
    }
  }
  for (const id of theirIds) {
    if (!(toUser.inventory || []).some(i => i.id === id)) {
      return res.status(400).json({ error: 'У игрока нет одного из запрошенных предметов' });
    }
  }
  if (myIds.length > 8 || theirIds.length > 8) {
    return res.status(400).json({ error: 'Максимум 8 предметов с каждой стороны' });
  }

  const trade = store.createTrade({
    fromId: me.id,
    fromUsername: me.username,
    toId: toUser.id,
    toUsername: toUser.username,
    offerIds: myIds,
    requestIds: theirIds
  });
  res.json(trade);
});

app.post('/api/trades/:id/accept', auth, (req, res) => {
  const trade = store.findTrade(req.params.id);
  if (!trade || trade.status !== 'pending') {
    return res.status(404).json({ error: 'Трейд не найден' });
  }
  if (trade.toId !== req.user.id) {
    return res.status(403).json({ error: 'Принять может только получатель' });
  }

  const from = store.findUserById(trade.fromId);
  const to = store.findUserById(trade.toId);
  if (!from || !to) return res.status(400).json({ error: 'Игрок не найден' });

  // Проверка что все предметы на месте
  for (const id of trade.offerIds) {
    if (!(from.inventory || []).some(i => i.id === id)) {
      store.updateTrade(trade.id, { status: 'cancelled' });
      return res.status(400).json({ error: 'У отправителя уже нет предметов — трейд отменён' });
    }
  }
  for (const id of trade.requestIds) {
    if (!(to.inventory || []).some(i => i.id === id)) {
      store.updateTrade(trade.id, { status: 'cancelled' });
      return res.status(400).json({ error: 'У вас уже нет нужных предметов — трейд отменён' });
    }
  }

  const offered = trade.offerIds.map(id => store.takeItem(from.id, id)).filter(Boolean);
  const requested = trade.requestIds.map(id => store.takeItem(to.id, id)).filter(Boolean);

  for (const it of offered) store.giveItem(to.id, it);
  for (const it of requested) store.giveItem(from.id, it);

  store.updateTrade(trade.id, { status: 'accepted', finished_at: new Date().toISOString() });
  const me = store.findUserById(req.user.id);
  res.json({ ok: true, inventory: me.inventory });
});

app.post('/api/trades/:id/decline', auth, (req, res) => {
  const trade = store.findTrade(req.params.id);
  if (!trade || trade.status !== 'pending') {
    return res.status(404).json({ error: 'Трейд не найден' });
  }
  if (trade.toId !== req.user.id && trade.fromId !== req.user.id) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  store.updateTrade(trade.id, { status: 'declined', finished_at: new Date().toISOString() });
  res.json({ ok: true });
});


app.get('/api/drops', (req, res) => {
  res.json(store.getRecentDrops(25));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  Case Opener запущен!');
  console.log('  Порт: ' + PORT);
  console.log('  Админ: admin / admin123');
  console.log('');
});
