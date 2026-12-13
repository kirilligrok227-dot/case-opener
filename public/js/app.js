// ========== State ==========
const state = {
  user: null,          // { id, username, isAdmin, balance, openedCount, inventory }
  currentCase: null,
  isSpinning: false,
  adminUsers: [],
  adminSelectedUser: null,
  upgradeSelectedId: null,
  upgradeTargetId: null,
  upgradeTargets: [],
  upgradeBusy: false,
  chatTimer: null,
  lastChatId: 0,
  dropsTimer: null,
  giftSelectedId: null,
  tradeOfferIds: [],
  tradeRequestIds: [],
  tradePartner: null
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ========== Init ==========
async function init() {
  setupNavigation();
  setupAuthForms();

  if (API.token) {
    try {
      const me = await API.me();
      state.user = me;
      showApp();
    } catch {
      API.setToken(null);
      showAuth();
    }
  } else {
    showAuth();
  }
}

function showAuth() {
  $('#auth-screen').style.display = 'flex';
  $('#app-screen').style.display = 'none';
}

function showApp() {
  $('#auth-screen').style.display = 'none';
  $('#app-screen').style.display = 'flex';
  renderAll();
  // Показываем вкладку админа если админ
  const adminBtn = $('[data-section="admin"]');
  if (adminBtn) adminBtn.style.display = state.user?.isAdmin ? 'block' : 'none';
  updateDailyBanner();
  startLiveDrops();
}

function renderAll() {
  renderBalance();
  renderCases();
  renderInventory();
  renderStats();
  if (state.user?.isAdmin) renderAdminUsers();
}

// ========== Auth ==========
function setupAuthForms() {
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#login-username').value.trim();
    const password = $('#login-password').value;
    const errEl = $('#auth-error');
    errEl.textContent = '';
    try {
      const data = await API.login(username, password);
      API.setToken(data.token);
      const me = await API.me();
      state.user = me;
      showApp();
      showToast(`Добро пожаловать, ${me.username}!`, 'success');
    } catch (err) {
      errEl.textContent = err.message;
    }
  });

  $('#register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#reg-username').value.trim();
    const password = $('#reg-password').value;
    const errEl = $('#auth-error');
    errEl.textContent = '';
    try {
      const data = await API.register(username, password);
      API.setToken(data.token);
      const me = await API.me();
      state.user = me;
      showApp();
      showToast('Регистрация успешна!', 'success');
    } catch (err) {
      errEl.textContent = err.message;
    }
  });

  $$('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.auth-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const mode = tab.dataset.mode;
      $('#login-form').style.display = mode === 'login' ? 'block' : 'none';
      $('#register-form').style.display = mode === 'register' ? 'block' : 'none';
      $('#auth-error').textContent = '';
    });
  });
}

function logout() {
  stopChatPolling();
  stopLiveDrops();
  API.setToken(null);
  state.user = null;
  showAuth();
}

// ========== UI helpers ==========
function renderBalance() {
  if (!state.user) return;
  $('#balance-value').textContent = state.user.balance.toLocaleString('ru-RU');
  $('#header-username').textContent = state.user.username;
}

function renderStats() {
  if (!state.user) return;
  $('#stat-opened').textContent = state.user.openedCount || 0;
  $('#stat-items').textContent = (state.user.inventory || []).length;
  const totalValue = (state.user.inventory || []).reduce((s, i) => s + i.price, 0);
  $('#stat-value').textContent = totalValue.toLocaleString('ru-RU');

  const s = state.user.stats || {};
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v || 0; };
  set('#my-milspec', s.milspec);
  set('#my-restricted', s.restricted);
  set('#my-classified', s.classified);
  set('#my-covert', s.covert);
  set('#my-special', s.special);
  set('#my-stattrak', s.statTrak);

  const g = state.user.globalStats || {};
  set('#global-total', g.totalOpens);
  set('#g-milspec', g.milspec);
  set('#g-restricted', g.restricted);
  set('#g-classified', g.classified);
  set('#g-covert', g.covert);
  set('#g-special', g.special);

  const c = state.user.chances || {};
  const pct = (v) => (v != null ? v + '%' : '—');
  set('#ch-milspec', pct(c.milspec));
  set('#ch-restricted', pct(c.restricted));
  set('#ch-classified', pct(c.classified));
  set('#ch-covert', pct(c.covert));
  set('#ch-special', pct(c.special));
  set('#ch-stattrak', pct(c.statTrak));
}

function renderCases() {
  const container = $('#cases-list');
  container.innerHTML = CASES.map(c => `
    <div class="case-card" onclick="selectCase('${c.id}')">
      <div class="case-icon"><img src="${c.image}" alt="${c.name}" /></div>
      <div class="case-info">
        <div class="case-name">${c.name}</div>
        <div class="case-desc">${c.description}</div>
        <div class="case-price">
          <span class="price-tag">Кейс ${c.price} 🪙</span>
          <span class="price-tag">Ключ ${c.keyPrice} 🪙</span>
        </div>
      </div>
    </div>
  `).join('');
}

function renderInventory() {
  const container = $('#inventory-list');
  const inv = state.user?.inventory || [];
  if (inv.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">🎒</div>
        <p>Инвентарь пуст</p>
        <p class="inv-empty-hint">Открой кейсы — сюда попадут скины</p>
      </div>`;
    return;
  }
  container.innerHTML = `
    <div class="inventory-grid">
      ${inv.map(item => {
        const rarity = RARITIES[item.rarity] || { color: '#888' };
        const img = getSkinImage(item);
        const wearText = item.wearName || '';
        const stBadge = item.statTrak ? '<span class="st-badge">ST</span>' : '';
        const rClass = 'rarity-' + (item.rarity || 'milspec');
        return `
          <div class="inv-item ${rClass}">
            <div class="rarity-bar" style="background:${rarity.color};color:${rarity.color}"></div>
            <img src="${img}" alt="${item.name}" />
            <div class="name">${stBadge}${item.name}</div>
            <div class="wear-label">${wearText}</div>
            <div class="price">${item.price.toLocaleString('ru-RU')} 🪙</div>
            <button class="sell-btn" onclick="sellItem(${item.id})">Продать</button>
          </div>`;
      }).join('')}
    </div>`;
}

// ========== Navigation ==========
function setupNavigation() {
  $$('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.section;
      $$('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      $$('.section').forEach(s => s.classList.remove('active'));
      $(`#section-${target}`)?.classList.add('active');
      if (target === 'inventory') renderInventory();
      if (target === 'cases') renderCases();
      if (target === 'leaderboard') loadLeaderboard();
      if (target === 'stats') renderStats();
      if (target === 'admin') renderAdminUsers();
      if (target === 'upgrade') renderUpgrade();
      if (target === 'trades') renderTradesPage();
      if (target === 'chat') startChat();
      else stopChatPolling();
    });
  });
}

// ========== Cases ==========
function selectCase(caseId) {
  const caseData = CASES.find(c => c.id === caseId);
  if (!caseData) return;
  state.currentCase = caseData;
  showOpenScreen(caseData);
}

function showOpenScreen(caseData) {
  $$('.section').forEach(s => s.classList.remove('active'));
  $('#section-open').classList.add('active');
  $$('.nav-btn').forEach(b => b.classList.remove('active'));

  $('#open-case-icon').innerHTML = `<img src="${caseData.image}" alt="${caseData.name}" />`;
  $('#open-case-name').textContent = caseData.name;
  const total = caseData.price + caseData.keyPrice;
  $('#open-case-price').innerHTML =
    `<span class="open-meta">Кейс ${caseData.price} + Ключ ${caseData.keyPrice} = <b style="color:var(--gold)">${total} 🪙</b></span>`;

  const totalCost = caseData.price + caseData.keyPrice;
  const btn = $('#open-btn');
  btn.disabled = state.user.balance < totalCost || state.isSpinning;
  btn.textContent = state.user.balance < totalCost ? 'Недостаточно средств' : 'Открыть кейс';

  $('#result-area').style.display = 'none';
  $('#reel-container').style.display = 'none';
}

function backToCases() {
  $$('.section').forEach(s => s.classList.remove('active'));
  $('#section-cases').classList.add('active');
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === 'cases'));
}

async function openCase() {
  if (state.isSpinning || !state.currentCase || !state.user) return;

  const totalCost = state.currentCase.price + state.currentCase.keyPrice;
  if (state.user.balance < totalCost) {
    showToast('Недостаточно монет', 'error');
    return;
  }

  state.isSpinning = true;
  $('#open-btn').disabled = true;
  $('#result-area').style.display = 'none';
  $('#reel-container').style.display = 'block';
  SFX.spinStart();

  try {
    // Сервер сам роллит скин — клиент не может подставить нужный
    const data = await API.openCase(state.currentCase.id);
    const wonSkin = data.skin;

    state.user.balance = data.balance;
    state.user.openedCount = (state.user.openedCount || 0) + 1;
    state.user.inventory = state.user.inventory || [];
    state.user.inventory.unshift(data.item);
    if (data.stats) state.user.stats = data.stats;
    if (data.globalStats) state.user.globalStats = data.globalStats;
    renderBalance();
    renderStats();

    startReelAnimation(wonSkin);

    setTimeout(() => {
      state.isSpinning = false;
      SFX.spinStop();
      SFX.win(wonSkin.rarity);
      showResult(wonSkin, data.item.id);
      loadLiveDrops();
    }, 5100);
  } catch (err) {
    state.isSpinning = false;
    SFX.spinStop();
    SFX.error();
    $('#reel-container').style.display = 'none';
    $('#open-btn').disabled = false;
    showToast(err.message, 'error');
  }
}

function startReelAnimation(wonSkin) {
  const reel = $('#reel');
  const container = $('#reel-container');
  const spinItems = 50;
  // Выигрышный слот ближе к концу — барабан «проезжает» длиннее
  const winIndex = 42;

  const pool = state.currentCase.skins;
  const items = [];
  for (let i = 0; i < spinItems; i++) {
    items.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  // В ячейку под указатель кладём реальный дроп с сервера
  items[winIndex] = wonSkin;

  reel.innerHTML = items.map((skin, idx) => {
    const rarity = RARITIES[skin.rarity] || { color: '#888' };
    const label = (skin.name || '').split('|')[0].trim();
    return `
      <div class="reel-item" data-idx="${idx}">
        <img src="${getSkinImage(skin)}" alt="" />
        <div class="skin-name">${label}</div>
        <div class="rarity-bar" style="background:${rarity.color}"></div>
      </div>`;
  }).join('');

  // Сброс без анимации
  reel.style.transition = 'none';
  reel.style.transform = 'translateX(0px)';

  // После отрисовки меряем реальную ширину ячейки (с учётом CSS)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const firstItem = reel.querySelector('.reel-item');
      if (!firstItem) return;

      const itemWidth = firstItem.getBoundingClientRect().width;
      const containerWidth = container.getBoundingClientRect().width;

      // Центр контейнера = жёлтая линия. Центр выигрышной ячейки должен совпасть с ним.
      const targetX = (containerWidth / 2) - (winIndex * itemWidth + itemWidth / 2);

      // Небольшой принудительный reflow
      void reel.offsetWidth;

      reel.style.transition = 'transform 4.8s cubic-bezier(0.12, 0.75, 0.15, 1)';
      reel.style.transform = `translateX(${targetX}px)`;
    });
  });
}

function showResult(skin, invId) {
  const rarity = RARITIES[skin.rarity];
  const resultArea = $('#result-area');
  resultArea.style.display = 'block';
  const stLine = skin.statTrak ? '<div class="st-label">StatTrak™</div>' : '';
  const wearLine = skin.wearName ? `<div class="wear-label-big">${skin.wearName}</div>` : '';
  const rClass = 'rarity-' + (skin.rarity || 'milspec');
  resultArea.innerHTML = `
    <div class="result-card ${rClass}" style="border-color:${rarity.color}">
      <img src="${getSkinImage(skin)}" alt="${skin.name}" />
      ${stLine}
      <div class="skin-title">${skin.name}</div>
      <div class="rarity-name" style="color:${rarity.color}">${rarity.name}</div>
      ${wearLine}
      <div class="skin-price">${skin.price.toLocaleString('ru-RU')} 🪙</div>
    </div>
    <div class="result-actions">
      <button class="btn btn-primary" onclick="openCase()">Открыть ещё</button>
      <button class="btn btn-secondary" onclick="backToCases()">Назад к кейсам</button>
    </div>
  `;

  const totalCost = state.currentCase.price + state.currentCase.keyPrice;
  const openBtn = resultArea.querySelector('.btn-primary');
  if (state.user.balance < totalCost) {
    openBtn.disabled = true;
    openBtn.textContent = 'Недостаточно средств';
  }

  if (skin.rarity === 'special' || skin.rarity === 'covert') {
    showToast('🔥 Легендарный дроп!', 'success');
  } else if (skin.rarity === 'classified') {
    showToast('Крутой скин!', 'success');
  }
}

// ========== Sell ==========
async function sellItem(inventoryId) {
  try {
    const data = await API.sell(inventoryId);
    state.user.balance = data.balance;
    state.user.inventory = state.user.inventory.filter(i => i.id !== inventoryId);
    renderBalance();
    renderInventory();
    renderStats();
    SFX.sell();
    showToast(`+${data.soldPrice.toLocaleString('ru-RU')} 🪙`, 'success');
  } catch (err) {
    SFX.error();
    showToast(err.message, 'error');
  }
}

async function sellAll() {
  if (!state.user?.inventory?.length) return;
  try {
    const data = await API.sellAll();
    if (data.soldTotal === 0) return;
    state.user.balance = data.balance;
    state.user.inventory = [];
    renderBalance();
    renderInventory();
    renderStats();
    SFX.sell();
    showToast(`Продано всё: +${data.soldTotal.toLocaleString('ru-RU')} 🪙`, 'success');
  } catch (err) {
    SFX.error();
    showToast(err.message, 'error');
  }
}

// ========== Admin ==========
async function renderAdminUsers() {
  if (!state.user?.isAdmin) return;
  const container = $('#admin-users-list');
  container.innerHTML = '<p style="color:var(--text-muted);text-align:center">Загрузка...</p>';
  try {
    const users = await API.getUsers();
    state.adminUsers = users;
    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        ${users.map(u => `
          <div class="case-card" style="cursor:pointer" onclick="openAdminUser(${u.id})">
            <div class="case-info" style="width:100%">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div class="case-name">${u.username} ${u.is_admin ? '👑' : ''}</div>
                <div style="color:var(--gold);font-weight:700">${u.balance.toLocaleString('ru-RU')} 🪙</div>
              </div>
              <div class="case-desc">
                Открыто: ${u.opened_count} · Предметов: ${u.items_count} · ID: ${u.id}
              </div>
            </div>
          </div>
        `).join('')}
      </div>`;
  } catch (err) {
    container.innerHTML = `<p style="color:var(--danger)">${err.message}</p>`;
  }
}

async function openAdminUser(userId) {
  try {
    const user = await API.getUser(userId);
    state.adminSelectedUser = user;
    $$('.section').forEach(s => s.classList.remove('active'));
    $('#section-admin-user').classList.add('active');

    $('#admin-user-title').textContent = user.username;
    $('#admin-user-balance').value = user.balance;
    $('#admin-user-info').textContent =
      `ID: ${user.id} · Открыто кейсов: ${user.opened_count} · Админ: ${user.is_admin ? 'да' : 'нет'}`;

    // Персональные шансы
    const pc = user.personalChances;
    const enabled = !!pc;
    $('#admin-pc-enabled').checked = enabled;
    $('#admin-pc-fields').style.display = enabled ? 'flex' : 'none';
    $('#admin-pc-status').textContent = enabled
      ? 'Персональные шансы ВКЛ — этот игрок играет по своим %'
      : 'Персональные шансы выкл — игрок играет по общим шансам';
    const base = pc || (state.user && state.user.chances) || { milspec:79.92, restricted:15.98, classified:3.2, covert:0.64, special:0.26, statTrak:10 };
    $('#pc-milspec').value = base.milspec;
    $('#pc-restricted').value = base.restricted;
    $('#pc-classified').value = base.classified;
    $('#pc-covert').value = base.covert;
    $('#pc-special').value = base.special;
    $('#pc-stattrak').value = base.statTrak;

    const luck = user.upgradeLuck != null ? user.upgradeLuck : 1;
    $('#admin-upgrade-luck').value = luck;
    $('#admin-luck-status').textContent = luck === 1
      ? 'Обычный шанс апгрейда (×1)'
      : `Персональный множитель апгрейда: ×${luck}`;

    const invEl = $('#admin-user-inventory');
    if (!user.inventory.length) {
      invEl.innerHTML = '<p style="color:var(--text-muted)">Инвентарь пуст</p>';
    } else {
      invEl.innerHTML = user.inventory.map(item => {
        const rarity = RARITIES[item.rarity] || { color: '#888', name: item.rarity };
        return `
          <div class="inv-item" style="margin-bottom:8px">
            <div class="rarity-bar" style="background:${rarity.color}"></div>
            <div class="name">${item.name}</div>
            <div class="price">${item.price.toLocaleString('ru-RU')} 🪙 · ${rarity.name}</div>
            <button class="sell-btn" onclick="adminDeleteItem(${user.id}, ${item.id})">Удалить</button>
          </div>`;
      }).join('');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminSaveBalance() {
  const userId = state.adminSelectedUser?.id;
  const balance = parseInt($('#admin-user-balance').value, 10);
  if (!userId || isNaN(balance)) return;
  try {
    await API.setBalance(userId, balance);
    showToast('Баланс обновлён', 'success');
    state.adminSelectedUser.balance = balance;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteItem(userId, itemId) {
  try {
    await API.deleteInventoryItem(userId, itemId);
    showToast('Предмет удалён', 'success');
    openAdminUser(userId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminDeleteUser() {
  const userId = state.adminSelectedUser?.id;
  if (!userId) return;
  if (!confirm(`Удалить пользователя ${state.adminSelectedUser.username}?`)) return;
  try {
    await API.deleteUser(userId);
    showToast('Пользователь удалён', 'success');
    backToAdmin();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function backToAdmin() {
  $$('.section').forEach(s => s.classList.remove('active'));
  $('#section-admin').classList.add('active');
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === 'admin'));
  renderAdminUsers();
}




async function adminSaveUpgradeLuck() {
  const userId = state.adminSelectedUser?.id;
  if (!userId) return;
  let luck = parseFloat($('#admin-upgrade-luck').value);
  if (!Number.isFinite(luck) || luck < 0.1) luck = 1;
  if (luck > 50) luck = 50;
  try {
    const data = await API.setUpgradeLuck(userId, luck);
    state.adminSelectedUser.upgradeLuck = data.upgradeLuck;
    $('#admin-luck-status').textContent = data.upgradeLuck === 1
      ? 'Обычный шанс апгрейда (×1)'
      : `Персональный множитель апгрейда: ×${data.upgradeLuck}`;
    showToast('Удача в апгрейде сохранена', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function adminTogglePersonalChances() {
  const on = $('#admin-pc-enabled').checked;
  $('#admin-pc-fields').style.display = on ? 'flex' : 'none';
  if (!on) {
    adminSavePersonalChances(false);
  }
}

async function adminSavePersonalChances(forceEnable) {
  const userId = state.adminSelectedUser?.id;
  if (!userId) return;
  const enabled = forceEnable === false ? false : $('#admin-pc-enabled').checked;
  if (!enabled) {
    try {
      await API.setUserChances(userId, null, false);
      state.adminSelectedUser.personalChances = null;
      $('#admin-pc-status').textContent = 'Персональные шансы выкл — игрок играет по общим шансам';
      showToast('Персональные шансы отключены', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }
  const chances = {
    milspec: parseFloat($('#pc-milspec').value) || 0,
    restricted: parseFloat($('#pc-restricted').value) || 0,
    classified: parseFloat($('#pc-classified').value) || 0,
    covert: parseFloat($('#pc-covert').value) || 0,
    special: parseFloat($('#pc-special').value) || 0,
    statTrak: parseFloat($('#pc-stattrak').value) || 0
  };
  try {
    const data = await API.setUserChances(userId, chances, true);
    state.adminSelectedUser.personalChances = data.personalChances;
    $('#admin-pc-status').textContent = 'Персональные шансы ВКЛ — этот игрок играет по своим %';
    showToast('Персональные шансы сохранены', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}



// ========== Daily reward ==========
function updateDailyBanner() {
  const banner = $('#daily-banner');
  if (!banner) return;
  if (state.user?.dailyAvailable) {
    banner.style.display = 'flex';
  } else {
    banner.style.display = 'none';
  }
}

async function claimDaily() {
  try {
    const data = await API.dailyClaim();
    state.user.balance = data.balance;
    state.user.dailyAvailable = false;
    state.user.lastDailyClaim = data.lastDailyClaim;
    renderBalance();
    updateDailyBanner();
    SFX.sell();
    showToast(`Ежедневный подарок: +${data.reward} 🪙`, 'success');
  } catch (err) {
    SFX.error();
    showToast(err.message, 'error');
    updateDailyBanner();
  }
}

// ========== Upgrade ==========
function renderUpgrade() {
  const list = $('#upgrade-my-list');
  const inv = state.user?.inventory || [];
  state.upgradeSelectedId = null;
  state.upgradeTargetId = null;
  $('#upgrade-chance').textContent = '—';
  $('#upgrade-btn').disabled = true;
  $('#upgrade-result').style.display = 'none';
  $('#upgrade-target-list').innerHTML = '<p class="upgrade-hint">Сначала выбери свой скин</p>';

  if (!inv.length) {
    list.innerHTML = '<p class="upgrade-hint">Инвентарь пуст</p>';
    return;
  }

  list.innerHTML = `<div class="upgrade-grid">${inv.map(item => {
    const rarity = RARITIES[item.rarity] || { color: '#888', name: item.rarity };
    const img = getSkinImage(item);
    return `
      <div class="upgrade-card" id="up-item-${item.id}" onclick="selectUpgradeItem(${item.id})">
        <div class="upgrade-card-bar" style="background:${rarity.color}"></div>
        <img src="${img}" alt="" />
        <div class="upgrade-card-name">${item.name}</div>
        <div class="upgrade-card-meta">${item.wearName || ''} · ${rarity.name || ''}</div>
        <div class="upgrade-card-price">${item.price.toLocaleString('ru-RU')} 🪙</div>
      </div>`;
  }).join('')}</div>`;
}

async function selectUpgradeItem(id) {
  state.upgradeSelectedId = id;
  state.upgradeTargetId = null;
  $('#upgrade-btn').disabled = true;
  $('#upgrade-chance').textContent = '—';
  $('#upgrade-result').style.display = 'none';

  (state.user.inventory || []).forEach(i => {
    const el = document.getElementById('up-item-' + i.id);
    if (el) el.classList.toggle('selected', i.id === id);
  });

  const item = (state.user.inventory || []).find(i => i.id === id);
  if (!item) return;

  try {
    const targets = await API.getUpgradeTargets(item.id);
    state.upgradeTargets = targets;
    const box = $('#upgrade-target-list');
    if (!targets.length) {
      box.innerHTML = '<p class="upgrade-hint">Нет более дорогих скинов</p>';
      return;
    }
        box.innerHTML = `<div class="upgrade-grid">${targets.map(t => {
      const rarity = RARITIES[t.rarity] || { color: '#888', name: t.rarity };
      const chance = Math.min(95, Math.max(1, (item.price / t.price) * 100));
      const img = getSkinImage(t);
      const safeId = encodeURIComponent(t.id);
      const metaExtra = [t.wearName, t.statTrak ? 'StatTrak™' : ''].filter(Boolean).join(' · ');
      return `
        <div class="upgrade-card" data-tid="${safeId}" onclick="selectUpgradeTarget(decodeURIComponent('${safeId}'))">
          <div class="upgrade-card-bar" style="background:${rarity.color}"></div>
          <img src="${img}" alt="" />
          <div class="upgrade-card-name">${t.name}</div>
          <div class="upgrade-card-meta" style="color:${rarity.color}">${rarity.name || t.rarity}</div>
          <div class="upgrade-card-meta">${metaExtra}</div>
          <div class="upgrade-card-chance">шанс ${chance.toFixed(1)}%</div>
          <div class="upgrade-card-price">${t.price.toLocaleString('ru-RU')} 🪙</div>
        </div>`;
    }).join('')}</div>`;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function selectUpgradeTarget(targetId) {
  state.upgradeTargetId = targetId;
  const item = (state.user.inventory || []).find(i => i.id === state.upgradeSelectedId);
  const target = state.upgradeTargets.find(t => t.id === targetId);
  if (!item || !target) return;

  document.querySelectorAll('#upgrade-target-list .upgrade-card').forEach(el => {
    el.classList.toggle('selected', decodeURIComponent(el.getAttribute('data-tid') || '') === targetId);
  });

  let chance = (item.price / target.price) * 100;
  if (chance > 95) chance = 95;
  if (chance < 1) chance = 1;
  $('#upgrade-chance').textContent = chance.toFixed(1) + '%';
  $('#upgrade-btn').disabled = false;
}

async function doUpgrade() {
  if (state.upgradeBusy || !state.upgradeSelectedId || !state.upgradeTargetId) return;
  state.upgradeBusy = true;
  $('#upgrade-btn').disabled = true;
  $('#upgrade-result').style.display = 'none';

  try {
    const data = await API.upgrade(state.upgradeSelectedId, state.upgradeTargetId);
    state.user.inventory = data.inventory;
    state.user.balance = data.balance;
    renderBalance();
    renderInventory();
    renderStats();

    // Анимация: зелёная зона = шанс, маркер едет и останавливается
    await playUpgradeAnimation(data.chance, data.success);

    const box = $('#upgrade-result');
    box.style.display = 'block';
    if (data.success) {
      SFX.win('classified');
      box.innerHTML = `
        <div class="result-card" style="border-color:var(--success)">
          <div class="skin-title">Успех!</div>
          <div class="rarity-name" style="color:var(--success)">Апгрейд прошёл</div>
          <div class="skin-title" style="font-size:16px;margin-top:8px">${data.item.name}</div>
          <div class="skin-price">${data.item.price.toLocaleString('ru-RU')} 🪙</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px">Шанс был ${data.chance}%</div>
        </div>`;
      showToast('Апгрейд успешен!', 'success');
    } else {
      SFX.error();
      box.innerHTML = `
        <div class="result-card" style="border-color:var(--danger)">
          <div class="skin-title">Неудача</div>
          <div class="rarity-name" style="color:var(--danger)">Скин потерян</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px">Шанс был ${data.chance}%</div>
        </div>`;
      showToast('Апгрейд не удался', 'error');
    }
    renderUpgrade();
  } catch (err) {
    SFX.error();
    showToast(err.message, 'error');
    $('#upgrade-btn').disabled = false;
    const anim = $('#upgrade-anim');
    if (anim) anim.style.display = 'none';
  }
  state.upgradeBusy = false;
}

function playUpgradeAnimation(chance, success) {
  return new Promise((resolve) => {
    const anim = $('#upgrade-anim');
    const marker = $('#upgrade-marker');
    const winZone = $('#upgrade-zone-win');
    const loseZone = $('#upgrade-zone-lose');
    const label = $('#upgrade-anim-label');
    if (!anim || !marker) {
      resolve();
      return;
    }

    anim.style.display = 'block';
    label.textContent = 'Крутим...';
    label.style.color = 'var(--text-muted)';

    const winPct = Math.max(1, Math.min(95, Number(chance) || 1));
    winZone.style.width = winPct + '%';
    loseZone.style.width = (100 - winPct) + '%';

    marker.style.transition = 'none';
    marker.style.left = '0%';

    // Старт анимации
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // Финальная позиция: внутри зелёной или красной зоны
        let finalPct;
        if (success) {
          finalPct = 2 + Math.random() * Math.max(1, winPct - 4);
        } else {
          finalPct = winPct + 2 + Math.random() * Math.max(1, 100 - winPct - 4);
        }
        finalPct = Math.max(1, Math.min(99, finalPct));

        marker.style.transition = 'left 2.4s cubic-bezier(0.12, 0.7, 0.2, 1)';
        marker.style.left = finalPct + '%';

        setTimeout(() => {
          label.textContent = success ? 'Успех!' : 'Мимо';
          label.style.color = success ? 'var(--success)' : 'var(--danger)';
          setTimeout(resolve, 450);
        }, 2500);
      });
    });
  });
}




// ========== Trades & Gifts ==========
function renderTradesPage() {
  state.giftSelectedId = null;
  state.tradeOfferIds = [];
  state.tradeRequestIds = [];
  state.tradePartner = null;
  renderGiftList();
  renderTradeMyList();
  $('#trade-their-list').innerHTML = '<p class="upgrade-hint">Сначала найди игрока</p>';
  loadTradesList();
}

function renderGiftList() {
  const inv = state.user?.inventory || [];
  const box = $('#gift-my-list');
  if (!box) return;
  if (!inv.length) {
    box.innerHTML = '<p class="upgrade-hint">Инвентарь пуст</p>';
    return;
  }
  box.innerHTML = `<div class="upgrade-grid">${inv.map(item => {
    const rarity = RARITIES[item.rarity] || { color: '#888' };
    return `<div class="upgrade-card ${state.giftSelectedId===item.id?'selected':''}" onclick="selectGiftItem(${item.id})">
      <div class="upgrade-card-bar" style="background:${rarity.color}"></div>
      <img src="${getSkinImage(item)}" alt="" />
      <div class="upgrade-card-name">${item.name}</div>
      <div class="upgrade-card-price">${item.price.toLocaleString('ru-RU')} 🪙</div>
    </div>`;
  }).join('')}</div>`;
}

function selectGiftItem(id) {
  state.giftSelectedId = id;
  renderGiftList();
}

async function sendGift() {
  if (!state.giftSelectedId) return showToast('Выбери скин', 'error');
  const toUsername = ($('#gift-username')?.value || '').trim();
  if (!toUsername) return showToast('Введи логин', 'error');
  try {
    const data = await API.sendGift(state.giftSelectedId, toUsername);
    state.user.inventory = data.inventory;
    state.user.balance = data.balance;
    renderBalance();
    renderInventory();
    renderTradesPage();
    showToast('Подарок отправлен!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderTradeMyList() {
  const inv = state.user?.inventory || [];
  const box = $('#trade-my-list');
  if (!box) return;
  if (!inv.length) {
    box.innerHTML = '<p class="upgrade-hint">Инвентарь пуст</p>';
    return;
  }
  box.innerHTML = `<div class="upgrade-grid">${inv.map(item => {
    const rarity = RARITIES[item.rarity] || { color: '#888' };
    const sel = state.tradeOfferIds.includes(item.id);
    return `<div class="upgrade-card ${sel?'selected':''}" onclick="toggleTradeOffer(${item.id})">
      <div class="upgrade-card-bar" style="background:${rarity.color}"></div>
      <img src="${getSkinImage(item)}" alt="" />
      <div class="upgrade-card-name">${item.name}</div>
      <div class="upgrade-card-price">${item.price.toLocaleString('ru-RU')} 🪙</div>
    </div>`;
  }).join('')}</div>`;
}

function toggleTradeOffer(id) {
  const i = state.tradeOfferIds.indexOf(id);
  if (i >= 0) state.tradeOfferIds.splice(i, 1);
  else if (state.tradeOfferIds.length < 8) state.tradeOfferIds.push(id);
  renderTradeMyList();
}

async function loadTradePartner() {
  const username = ($('#trade-username')?.value || '').trim();
  if (!username) return showToast('Введи логин', 'error');
  try {
    const data = await API.getTradeUser(username);
    state.tradePartner = data;
    state.tradeRequestIds = [];
    const inv = data.inventory || [];
    const box = $('#trade-their-list');
    if (!inv.length) {
      box.innerHTML = '<p class="upgrade-hint">У игрока пустой инвентарь</p>';
      return;
    }
    box.innerHTML = `<div class="upgrade-grid">${inv.map(item => {
      const rarity = RARITIES[item.rarity] || { color: '#888' };
      return `<div class="upgrade-card" id="trade-req-${item.id}" onclick="toggleTradeRequest(${item.id})">
        <div class="upgrade-card-bar" style="background:${rarity.color}"></div>
        <img src="${getSkinImage(item)}" alt="" />
        <div class="upgrade-card-name">${item.name}</div>
        <div class="upgrade-card-price">${item.price.toLocaleString('ru-RU')} 🪙</div>
      </div>`;
    }).join('')}</div>`;
    showToast('Игрок найден', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function toggleTradeRequest(id) {
  const i = state.tradeRequestIds.indexOf(id);
  if (i >= 0) state.tradeRequestIds.splice(i, 1);
  else if (state.tradeRequestIds.length < 8) state.tradeRequestIds.push(id);
  state.tradePartner?.inventory?.forEach(item => {
    const el = document.getElementById('trade-req-' + item.id);
    if (el) el.classList.toggle('selected', state.tradeRequestIds.includes(item.id));
  });
}

async function createTrade() {
  const toUsername = ($('#trade-username')?.value || '').trim();
  if (!toUsername) return showToast('Введи логин', 'error');
  if (!state.tradeOfferIds.length) return showToast('Выбери свои предметы', 'error');
  try {
    await API.createTrade(toUsername, state.tradeOfferIds, state.tradeRequestIds);
    showToast('Трейд отправлен', 'success');
    state.tradeOfferIds = [];
    state.tradeRequestIds = [];
    renderTradeMyList();
    loadTradesList();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadTradesList() {
  const box = $('#trades-list');
  if (!box) return;
  try {
    const trades = await API.getTrades();
    if (!trades.length) {
      box.innerHTML = '<p class="upgrade-hint">Нет активных трейдов</p>';
      return;
    }
    box.innerHTML = trades.map(t => {
      const incoming = t.toId === state.user.id;
      const offerNames = (t.offerItems || []).map(i => i.name).join(', ') || '—';
      const reqNames = (t.requestItems || []).map(i => i.name).join(', ') || '—';
      const actions = incoming
        ? `<button class="btn btn-primary" style="margin-top:8px" onclick="acceptTrade(${t.id})">Принять</button>
           <button class="btn btn-secondary" style="margin-top:8px" onclick="declineTrade(${t.id})">Отклонить</button>`
        : `<button class="btn btn-secondary" style="margin-top:8px" onclick="declineTrade(${t.id})">Отменить</button>`;
      return `<div class="odds-card" style="margin-top:10px">
        <div style="font-size:13px;font-weight:700;margin-bottom:6px">${incoming ? 'Входящий от' : 'Исходящий к'} <span style="color:var(--accent)">${incoming ? t.fromUsername : t.toUsername}</span></div>
        <div style="font-size:12px;color:var(--text-muted)">Отдаёт: ${offerNames}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Просит: ${reqNames}</div>
        ${actions}
      </div>`;
    }).join('');
  } catch (err) {
    box.innerHTML = `<p class="upgrade-hint">${err.message}</p>`;
  }
}

async function acceptTrade(id) {
  try {
    const data = await API.acceptTrade(id);
    state.user.inventory = data.inventory;
    renderInventory();
    renderTradesPage();
    showToast('Трейд принят!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function declineTrade(id) {
  try {
    await API.declineTrade(id);
    loadTradesList();
    showToast('Трейд отклонён', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}


// ========== Leaderboard ==========
state.lbTab = 'wealth';
state.lbData = null;

async function loadLeaderboard() {
  const box = $('#leaderboard-list');
  if (box) box.innerHTML = '<p class="upgrade-hint">Загрузка...</p>';
  try {
    state.lbData = await API.getLeaderboard();
    renderLeaderboard();
  } catch (err) {
    if (box) box.innerHTML = `<p class="upgrade-hint">${err.message}</p>`;
  }
}

function switchLbTab(tab) {
  state.lbTab = tab;
  document.querySelectorAll('.lb-tab').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-lb') === tab);
  });
  renderLeaderboard();
}

function renderLeaderboard() {
  const box = $('#leaderboard-list');
  if (!box || !state.lbData) return;
  const tab = state.lbTab || 'wealth';
  const list = tab === 'opens' ? state.lbData.byOpens
    : tab === 'inv' ? state.lbData.byInv
    : state.lbData.byWealth;

  if (!list || !list.length) {
    box.innerHTML = '<p class="upgrade-hint">Пока никого нет</p>';
    return;
  }

  box.innerHTML = list.map((row, idx) => {
    const rank = idx + 1;
    const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
    const mine = state.user && row.id === state.user.id;
    const mainVal = tab === 'opens' ? `${row.opened} откр.`
      : tab === 'inv' ? `${row.invValue.toLocaleString('ru-RU')} 🪙`
      : `${row.totalWealth.toLocaleString('ru-RU')} 🪙`;
    const sub = tab === 'opens'
      ? `инв. ${row.invValue.toLocaleString('ru-RU')} · баланс ${row.balance.toLocaleString('ru-RU')}`
      : tab === 'inv'
        ? `${row.invCount} предметов · баланс ${row.balance.toLocaleString('ru-RU')}`
        : `инв. ${row.invValue.toLocaleString('ru-RU')} · баланс ${row.balance.toLocaleString('ru-RU')} · ${row.opened} откр.`;
    return `<div class="lb-row ${mine ? 'mine' : ''}">
      <div class="lb-rank">${medal}</div>
      <div class="lb-info">
        <div class="lb-name">${escapeHtml(row.username)}${mine ? ' (ты)' : ''}</div>
        <div class="lb-sub">${sub}</div>
      </div>
      <div class="lb-value">${mainVal}</div>
    </div>`;
  }).join('');
}

// ========== Live drops feed ==========
function startLiveDrops() {
  loadLiveDrops();
  stopLiveDrops();
  state.dropsTimer = setInterval(loadLiveDrops, 4000);
}

function stopLiveDrops() {
  if (state.dropsTimer) {
    clearInterval(state.dropsTimer);
    state.dropsTimer = null;
  }
}

async function loadLiveDrops() {
  try {
    const drops = await API.getDrops();
    renderLiveDrops(drops || []);
  } catch (e) {}
}

function renderLiveDrops(drops) {
  const track = $('#live-drops-track');
  if (!track) return;
  if (!drops.length) {
    track.innerHTML = '<div class="live-drop-empty">Пока нет дропов — открой кейс</div>';
    return;
  }
  track.innerHTML = drops.map(d => {
    const rarity = RARITIES[d.rarity] || { color: '#888', name: d.rarity };
    const img = getSkinImage(d);
    return `<div class="live-drop" style="border-color:${rarity.color}">
      <img src="${img}" alt="" />
      <div class="live-drop-info">
        <div class="live-drop-user">${escapeHtml(d.username)}</div>
        <div class="live-drop-name">${escapeHtml(d.name)}</div>
        <div class="live-drop-price" style="color:${rarity.color}">${Number(d.price).toLocaleString('ru-RU')} 🪙</div>
      </div>
    </div>`;
  }).join('');
}

// ========== Chat ==========
function startChat() {
  const clearBtn = $('#chat-clear-btn');
  if (clearBtn) clearBtn.style.display = state.user?.isAdmin ? 'block' : 'none';
  loadChat(true);
  stopChatPolling();
  state.chatTimer = setInterval(() => loadChat(false), 2500);
  const input = $('#chat-input');
  if (input && !input._chatBound) {
    input._chatBound = true;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendChatMessage();
    });
  }
}

function stopChatPolling() {
  if (state.chatTimer) {
    clearInterval(state.chatTimer);
    state.chatTimer = null;
  }
}

async function loadChat(forceScroll) {
  try {
    const messages = await API.getChat();
    renderChatMessages(messages, forceScroll);
  } catch (err) {
    // тихо при поллинге
  }
}

function renderChatMessages(messages, forceScroll) {
  const box = $('#chat-box');
  if (!box) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = (messages || []).map(m => {
    const mine = state.user && m.userId === state.user.id;
    const time = m.created_at ? new Date(m.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
    return `<div class="chat-msg ${mine ? 'mine' : ''}">
      <div class="chat-meta"><span class="chat-user">${escapeHtml(m.username)}</span><span class="chat-time">${time}</span></div>
      <div class="chat-text">${escapeHtml(m.text)}</div>
    </div>`;
  }).join('') || '<div class="upgrade-hint">Пока нет сообщений</div>';
  if (forceScroll || atBottom) box.scrollTop = box.scrollHeight;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendChatMessage() {
  const input = $('#chat-input');
  const text = (input?.value || '').trim();
  if (!text) return;
  try {
    await API.sendChat(text);
    input.value = '';
    await loadChat(true);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function clearChatMessages() {
  if (!confirm('Очистить весь чат?')) return;
  try {
    await API.clearChat();
    await loadChat(true);
    showToast('Чат очищен', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ========== Admin chances ==========
async function adminOpenChances() {
  try {
    const data = await API.getChances();
    const c = data.chances || {};
    $('#edit-milspec').value = c.milspec ?? 79.92;
    $('#edit-restricted').value = c.restricted ?? 15.98;
    $('#edit-classified').value = c.classified ?? 3.2;
    $('#edit-covert').value = c.covert ?? 0.64;
    $('#edit-special').value = c.special ?? 0.26;
    $('#edit-stattrak').value = c.statTrak ?? 10;
    $$('.section').forEach(s => s.classList.remove('active'));
    $('#section-admin-chances').classList.add('active');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminSaveChances() {
  const chances = {
    milspec: parseFloat($('#edit-milspec').value) || 0,
    restricted: parseFloat($('#edit-restricted').value) || 0,
    classified: parseFloat($('#edit-classified').value) || 0,
    covert: parseFloat($('#edit-covert').value) || 0,
    special: parseFloat($('#edit-special').value) || 0,
    statTrak: parseFloat($('#edit-stattrak').value) || 0
  };
  const sum = chances.milspec + chances.restricted + chances.classified + chances.covert + chances.special;
  if (sum < 99 || sum > 101) {
    if (!confirm(`Сумма редкостей = ${sum.toFixed(2)}% (обычно ~100%). Сохранить всё равно?`)) return;
  }
  try {
    const data = await API.setChances(chances);
    if (state.user) state.user.chances = data.chances;
    renderStats();
    showToast('Шансы сохранены', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminResetChances() {
  if (!confirm('Сбросить шансы к стандартным CS2?')) return;
  try {
    const data = await API.resetChances();
    if (state.user) state.user.chances = data.chances;
    $('#edit-milspec').value = data.chances.milspec;
    $('#edit-restricted').value = data.chances.restricted;
    $('#edit-classified').value = data.chances.classified;
    $('#edit-covert').value = data.chances.covert;
    $('#edit-special').value = data.chances.special;
    $('#edit-stattrak').value = data.chances.statTrak;
    renderStats();
    showToast('Шансы сброшены', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ========== Sound ==========
function toggleSound() {
  const on = SFX.toggle();
  const btn = document.getElementById('sound-btn');
  if (btn) btn.textContent = on ? '🔊' : '🔇';
  if (on) SFX.click();
}

// ========== Toast ==========
function showToast(message, type = '') {
  const toast = $('#toast');
  toast.textContent = message;
  toast.className = 'toast show ' + type;
  setTimeout(() => toast.classList.remove('show'), 2500);
}

document.addEventListener('DOMContentLoaded', init);
