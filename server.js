const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('./db');
const { getCase, rollSkin, getAllBaseSkins, findBaseSkin } = require('./gameData');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'case-opener-secret-change-me-in-production-2026';

app.use(cors());
app.use(express.json());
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
    inventory: user.inventory,
    stats: user.stats || {},
    globalStats: store.getGlobalStats(),
    chances: store.getChances(),
    dailyAvailable: canClaimDaily(user),
    lastDailyClaim: user.lastDailyClaim || null
  });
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
  if (!caseId) return res.status(400).json({ error: 'Укажите кейс' });

  const caseData = getCase(caseId);
  if (!caseData) return res.status(400).json({ error: 'Кейс не найден' });

  const totalCost = caseData.price + caseData.keyPrice;
  const user = store.findUserById(req.user.id);
  if (!user || user.balance < totalCost) {
    return res.status(400).json({ error: 'Недостаточно средств' });
  }

  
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

// Персональные шансы игрока, если админ их задал
  const personal = user.personalChances || null;
  const wonSkin = rollSkin(caseData, personal);

  store.updateUser(user.id, {
    balance: user.balance - totalCost,
    opened_count: user.opened_count + 1
  });

  store.recordOpen(user.id, wonSkin.rarity, wonSkin.statTrak);

  const item = store.addInventoryItem(user.id, wonSkin);
  const updated = store.findUserById(user.id);

  res.json({
    balance: updated.balance,
    item,
    skin: wonSkin,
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
app.get('/api/upgrade/targets', auth, (req, res) => {
  const minPrice = Number(req.query.minPrice) || 0;
  // Максимум x5 от цены скина — дешёвый не целится в нож
  const MAX_MULT = 5;
  const maxPrice = minPrice * MAX_MULT;
  const skins = getAllBaseSkins()
    .filter(s => s.price > minPrice && s.price <= maxPrice)
    .sort((a, b) => a.price - b.price)
    .map(s => ({
      id: s.id,
      name: s.name,
      weapon: s.weapon,
      rarity: s.rarity,
      price: s.price
    }));
  res.json(skins);
});

app.post('/api/upgrade', auth, (req, res) => {
  const { inventoryId, targetSkinId } = req.body || {};
  if (!inventoryId || !targetSkinId) {
    return res.status(400).json({ error: 'Выберите предмет и цель' });
  }

  const user = store.findUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

  const item = (user.inventory || []).find(i => i.id === Number(inventoryId));
  if (!item) return res.status(404).json({ error: 'Предмет не найден в инвентаре' });

  const target = findBaseSkin(targetSkinId);
  if (!target) return res.status(400).json({ error: 'Цель не найдена' });

  if (target.price <= item.price) {
    return res.status(400).json({ error: 'Цель должна быть дороже вашего скина' });
  }

  const MAX_MULT = 5;
  if (target.price > item.price * MAX_MULT) {
    return res.status(400).json({ error: 'Слишком дорогая цель. Максимум x5 от цены вашего скина' });
  }

  // Шанс = цена вашего / цена цели * 100 * персональный множитель
  const luck = Number(user.upgradeLuck) > 0 ? Number(user.upgradeLuck) : 1;
  let chance = (item.price / target.price) * 100 * luck;
  if (chance > 95) chance = 95;
  if (chance < 1) chance = 1;

  const roll = Math.random() * 100;
  const success = roll < chance;

  // Забираем исходный скин всегда
  store.removeInventoryItem(user.id, inventoryId);

  if (success) {
    // Победитель получает цель (средний износ FT, без ST — честный апгрейд)
    const wearName = 'После полевых испытаний';
    const newSkin = {
      id: target.id,
      name: target.name,
      weapon: target.weapon,
      rarity: target.rarity,
      price: target.price,
      wear: 'ft',
      wearName,
      statTrak: false
    };
    const added = store.addInventoryItem(user.id, newSkin);
    const updated = store.findUserById(user.id);
    return res.json({
      success: true,
      chance: Math.round(chance * 100) / 100,
      roll: Math.round(roll * 100) / 100,
      luck,
      item: added,
      inventory: updated.inventory,
      balance: updated.balance
    });
  }

  const updated = store.findUserById(user.id);
  res.json({
    success: false,
    chance: Math.round(chance * 100) / 100,
    roll: Math.round(roll * 100) / 100,
    luck,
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
