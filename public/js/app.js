// ========== State ==========
const state = {
  user: null,          // { id, username, isAdmin, balance, openedCount, inventory }
  currentCase: null,
  isSpinning: false,
  openCount: 1,
  battleCount: 1,
  adminUsers: [],
  adminSelectedUser: null,
  upgradeSelectedId: null,
  upgradeTargetId: null,
  upgradeDesiredChance: null,
  upgradeTargets: [],
  upgradeTiers: [],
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
  const adminBtn = $('#nav-admin-btn') || document.querySelector('[data-section="admin"]');
  if (adminBtn) {
    const isAdm = !!(state.user && (state.user.isAdmin || state.user.is_admin));
    if (isAdm) {
      adminBtn.hidden = false;
      adminBtn.style.display = '';
    } else {
      adminBtn.hidden = true;
      adminBtn.style.display = 'none';
    }
  }
  updateDailyBanner();
  startLiveDrops();
  updateChatBadge(state.user.unreadMentions || 0);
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
      if (data.user && data.user.isAdmin) state.user.isAdmin = true;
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
  closeSideMenu();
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
  if (!container) return;
  try {
    const raw = state.user?.inventory || [];
    const inv = raw.map(it => {
      let rarity = it.rarity || 'milspec';
      try {
        if (typeof resolveSkinRarity === 'function') rarity = resolveSkinRarity(it) || rarity;
      } catch (_) {}
      return Object.assign({}, it, { rarity });
    });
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
          const rarity = (typeof RARITIES !== 'undefined' && RARITIES[item.rarity]) || { color: '#888', name: item.rarity || '' };
          const img = typeof getSkinImage === 'function' ? getSkinImage(item) : 'assets/ak47.jpg';
          const wearText = item.wearName || '';
          const stBadge = item.statTrak ? '<span class="st-badge">ST</span>' : '';
          const rClass = 'rarity-' + (item.rarity || 'milspec');
          const price = Number(item.price) || 0;
          const name = String(item.name || 'Скин').replace(/</g, '&lt;');
          return `
            <div class="inv-item ${rClass}">
              <div class="rarity-bar" style="background:${rarity.color};color:${rarity.color}"></div>
              <img src="${img}" alt="" />
              <div class="name">${stBadge}${name}</div>
              <div class="wear-label">${wearText}</div>
              <div class="price">${price.toLocaleString('ru-RU')} 🪙</div>
              <button class="sell-btn" onclick="sellItem(${item.id})">Продать</button>
            </div>`;
        }).join('')}
      </div>`;
  } catch (err) {
    console.error('renderInventory', err);
    container.innerHTML = '<p class="upgrade-hint">Ошибка отображения инвентаря. Обнови страницу (Ctrl+F5).</p>';
  }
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
      if (target === 'cases') {
        renderCases();
        // если были на экране открытия — вернуться к списку кейсов
        const openSec = $('#section-open');
        if (openSec) openSec.classList.remove('active');
        $('#section-cases')?.classList.add('active');
      }
      if (target === 'battles') loadBattles();
      if (target === 'leaderboard') loadLeaderboard();
      if (target === 'admin') { loadAdminBackup(); fillAdminGrantSelects(); }
      if (target === 'stats') renderStats();
      if (target === 'admin') renderAdminUsers();
      if (target === 'upgrade') renderUpgrade();
      if (target === 'trades') renderTradesPage();
      if (target === 'chat') startChat();
      else stopChatPolling();
      if (target === 'profile') renderProfile();
      closeSideMenu();
    });
  });
}

function toggleSideMenu() {
  const menu = $('#side-menu');
  const overlay = $('#side-menu-overlay');
  const btn = $('#menu-btn');
  if (!menu) return;
  const open = !menu.classList.contains('open');
  menu.classList.toggle('open', open);
  if (overlay) overlay.classList.toggle('open', open);
  if (btn) btn.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', open ? 'false' : 'true');
  document.body.style.overflow = open ? 'hidden' : '';
  // не ставим inline transform — иначе меню нельзя закрыть
  menu.style.removeProperty('transform');
}

function openProfile() {
  closeSideMenu();
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === 'profile'));
  $$('.section').forEach(s => s.classList.remove('active'));
  $('#section-profile')?.classList.add('active');
  renderProfile();
}

function renderProfile() {
  if (!state.user) return;
  const nameEl = $('#profile-username');
  const idEl = $('#profile-id');
  if (nameEl) nameEl.textContent = state.user.username;
  if (idEl) idEl.textContent = state.user.id;
  const input = $('#profile-new-username');
  if (input) input.value = state.user.username || '';
}

let usernameCheckTimer = null;

function scheduleUsernameCheck() {
  const status = $('#profile-username-status');
  const btn = $('#profile-save-username-btn');
  if (status) {
    status.textContent = 'Проверка…';
    status.style.color = 'var(--text-muted)';
  }
  if (btn) btn.disabled = true;
  clearTimeout(usernameCheckTimer);
  usernameCheckTimer = setTimeout(checkUsernameAvailable, 400);
}

async function checkUsernameAvailable() {
  const username = ($('#profile-new-username')?.value || '').trim();
  const status = $('#profile-username-status');
  const btn = $('#profile-save-username-btn');
  if (!username) {
    if (status) {
      status.textContent = 'Введи ник';
      status.style.color = 'var(--text-muted)';
    }
    if (btn) btn.disabled = true;
    return false;
  }
  // свой текущий ник — ок
  if (state.user && username.toLowerCase() === String(state.user.username).toLowerCase()) {
    if (status) {
      status.textContent = 'Это ваш текущий ник';
      status.style.color = 'var(--text-muted)';
    }
    if (btn) btn.disabled = true;
    return false;
  }
  try {
    const data = await API.checkUsername(username);
    if (status) {
      status.textContent = data.reason || (data.available ? 'Ник свободен' : 'Ник занят');
      status.style.color = data.available ? 'var(--success)' : 'var(--danger)';
    }
    if (btn) btn.disabled = !data.available;
    return !!data.available;
  } catch (err) {
    if (status) {
      status.textContent = err.message || 'Ошибка проверки';
      status.style.color = 'var(--danger)';
    }
    if (btn) btn.disabled = true;
    return false;
  }
}

async function changeUsername() {
  const username = ($('#profile-new-username')?.value || '').trim();
  if (!username) return showToast('Введи ник', 'error');
  const ok = await checkUsernameAvailable();
  if (!ok) return showToast('Ник недоступен', 'error');
  try {
    const data = await API.changeUsername(username);
    if (data.token) API.setToken(data.token);
    state.user.username = data.username;
    const header = $('#header-username');
    if (header) header.textContent = data.username;
    renderProfile();
    showToast('Ник обновлён', 'success');
    const status = $('#profile-username-status');
    if (status) {
      status.textContent = 'Ник сохранён';
      status.style.color = 'var(--success)';
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function changePassword() {
  const cur = $('#profile-current-password')?.value || '';
  const n1 = $('#profile-new-password')?.value || '';
  const n2 = $('#profile-new-password2')?.value || '';
  if (!cur || !n1) return showToast('Заполни поля', 'error');
  if (n1 !== n2) return showToast('Новые пароли не совпадают', 'error');
  if (n1.length < 4) return showToast('Пароль минимум 4 символа', 'error');
  try {
    await API.changePassword(cur, n1);
    $('#profile-current-password').value = '';
    $('#profile-new-password').value = '';
    $('#profile-new-password2').value = '';
    showToast('Пароль изменён', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function closeSideMenu() {
  const menu = $('#side-menu');
  const overlay = $('#side-menu-overlay');
  const btn = $('#menu-btn');
  if (!menu) return;
  menu.classList.remove('open');
  if (overlay) overlay.classList.remove('open');
  if (btn) btn.classList.remove('open');
  menu.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  menu.style.removeProperty('transform');
}

function openSideMenu() {
  const menu = $('#side-menu');
  if (menu && !menu.classList.contains('open')) toggleSideMenu();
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
  // Меню остаётся: подсвечиваем «Кейсы», шапка с ☰ всегда видна
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === 'cases'));

  $('#open-case-icon').innerHTML = `<img src="${caseData.image}" alt="${caseData.name}" />`;
  $('#open-case-name').textContent = caseData.name;
  const unit = caseData.price + caseData.keyPrice;
  const count = state.openCount || 1;
  const total = unit * count;
  if (count > 1) {
    $('#open-case-price').innerHTML =
      `<span class="open-meta">×${count}: кейс ${caseData.price} + ключ ${caseData.keyPrice} = <b style="color:var(--gold)">${unit} 🪙</b> · итого <b style="color:var(--gold)">${total.toLocaleString('ru-RU')} 🪙</b></span>`;
  } else {
    $('#open-case-price').innerHTML =
      `<span class="open-meta">Кейс ${caseData.price} + Ключ ${caseData.keyPrice} = <b style="color:var(--gold)">${unit} 🪙</b></span>`;
  }

  renderCaseContents(caseData);

  // sync count buttons (только блок открытия кейса)
  document.querySelectorAll('#open-count-btns .open-count-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.count) === count);
  });

  const btn = $('#open-btn');
  btn.disabled = state.user.balance < total || state.isSpinning;
  if (state.user.balance < total) btn.textContent = 'Недостаточно средств';
  else if (count > 1) btn.textContent = `Открыть ×${count}`;
  else btn.textContent = 'Открыть кейс';

  if (!state._keepOpenResult) {
    $('#result-area').style.display = 'none';
  }
  if (!state._keepOpenResult) {
    $('#reel-container').style.display = 'none';
    const contents = $('#case-contents');
    if (contents) contents.style.display = 'block';
  } else {
    // после дропа: результат виден, нижние «Открыть»/счётчик прячем (они дублируются в result-actions)
    $('#reel-container').style.display = 'none';
    const contents = $('#case-contents');
    if (contents) contents.style.display = 'none';
    const ra = $('#result-area');
    if (ra) ra.style.display = 'block';
    setOpenControlsVisible(false);
  }
  if (!state._keepOpenResult) setOpenControlsVisible(true);
  state._keepOpenResult = false;
}

function renderCaseContents(caseData) {
  const grid = $('#case-contents-grid');
  const odds = $('#case-contents-odds');
  if (!grid) return;

  const order = ['special', 'covert', 'classified', 'restricted', 'milspec'];
  const skins = [...(caseData.skins || [])].sort((a, b) => {
    const da = order.indexOf(a.rarity);
    const db = order.indexOf(b.rarity);
    if (da !== db) return da - db;
    return (b.price || 0) - (a.price || 0);
  });

  // Шансы: глобальные, для Legend — свои covert/special
  const ch = { ...((state.user && state.user.chances) || {}) };
  const defaults = { milspec: 79.92, restricted: 15.98, classified: 3.2, covert: 0.64, special: 0.26 };
  for (const k of Object.keys(defaults)) {
    if (ch[k] == null) ch[k] = defaults[k];
  }
  if (caseData && caseData.id === 'legend') {
    ch.covert = 0.26;
    ch.special = 0.64;
  }
  const labels = [
    ['special', '★ Special'],
    ['covert', 'Covert'],
    ['classified', 'Classified'],
    ['restricted', 'Restricted'],
    ['milspec', 'Mil-Spec']
  ];
  if (odds) {
    odds.innerHTML = labels.map(([key, name]) => {
      const r = RARITIES[key] || { color: '#888' };
      const val = ch[key];
      return `<span class="odds-chip" style="border-color:${r.color};color:${r.color}">${name} ${Number(val).toFixed(2)}%</span>`;
    }).join('');
  }

  grid.innerHTML = skins.map(skin => {
    const rarity = RARITIES[skin.rarity] || { color: '#888', name: skin.rarity };
    const img = getSkinImage(skin);
    return `<div class="content-skin" style="border-color:${rarity.color}">
      <div class="content-rarity-bar" style="background:${rarity.color}"></div>
      <img src="${img}" alt="" />
      <div class="content-name">${skin.name}</div>
      <div class="content-meta" style="color:${rarity.color}">${rarity.name || skin.rarity}</div>
      <div class="content-price">${Number(skin.price).toLocaleString('ru-RU')} 🪙</div>
    </div>`;
  }).join('');
}

function backToCases() {
  if (state.isSpinning) return;
  const ra = $('#result-area');
  if (ra) {
    ra.style.display = 'none';
    ra.innerHTML = '';
  }
  setOpenControlsVisible(true);
  state.currentCase = null;
  state._keepOpenResult = false;
  $$('.section').forEach(s => s.classList.remove('active'));
  $('#section-cases')?.classList.add('active');
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.section === 'cases'));
  closeSideMenu();
  renderCases();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}



function setOpenControlsVisible(visible) {
  const row = $('#open-count-row');
  const btn = $('#open-btn');
  if (row) row.style.display = visible ? '' : 'none';
  if (btn) {
    btn.style.display = visible ? '' : 'none';
    if (visible) btn.disabled = !!state.isSpinning;
  }
}

function setOpenCount(n) {
  const allowed = [1, 2, 3, 5, 10];
  state.openCount = allowed.includes(Number(n)) ? Number(n) : 1;
  document.querySelectorAll('#open-count-btns .open-count-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.count) === state.openCount);
  });
  if (state.currentCase) showOpenScreen(state.currentCase);
}

function setBattleCount(n) {
  const allowed = [1, 2, 3, 5, 10];
  state.battleCount = allowed.includes(Number(n)) ? Number(n) : 1;
  document.querySelectorAll('#battle-count-btns .open-count-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.count) === state.battleCount);
  });
  updateBattleCreateCost();
}

function fillBattleCaseSelect() {
  const list = $('#battle-case-list');
  const hidden = $('#battle-case');
  if (!list || typeof CASES === 'undefined') return;
  const cur = (hidden && hidden.value) || (CASES[0] && CASES[0].id) || '';
  list.innerHTML = CASES.map(c => {
    const unit = c.price + c.keyPrice;
    const active = c.id === cur ? ' active' : '';
    return `<button type="button" class="battle-case-btn${active}" data-case="${c.id}" onclick="selectBattleCase('${c.id}')">
      <span class="battle-case-name">${c.name}</span>
      <span class="battle-case-price">${unit} 🪙</span>
    </button>`;
  }).join('');
  if (hidden && !hidden.value && CASES[0]) hidden.value = CASES[0].id;
  // highlight
  if (hidden && hidden.value) selectBattleCase(hidden.value, true);
  updateBattleCreateCost();
}

function selectBattleCase(caseId, silent) {
  const hidden = $('#battle-case');
  if (hidden) hidden.value = caseId;
  document.querySelectorAll('.battle-case-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.case === caseId);
  });
  if (!silent) updateBattleCreateCost();
}

function updateBattleCreateCost() {
  const el = $('#battle-create-cost');
  if (!el || typeof CASES === 'undefined') return;
  const id = $('#battle-case')?.value;
  const c = CASES.find(x => x.id === id) || CASES[0];
  if (!c) { el.textContent = '—'; return; }
  const unit = c.price + c.keyPrice;
  const n = state.battleCount || 1;
  const total = unit * n;
  el.innerHTML = `Стоимость входа: <b style="color:var(--gold)">${total.toLocaleString('ru-RU')} 🪙</b> (${n} × ${unit})`;
}

async function loadBattles() {
  fillBattleCaseSelect();
  const box = $('#battles-list');
  if (!box) return;
  box.innerHTML = '<p class="upgrade-hint">Загрузка…</p>';
  try {
    const list = await API.getBattles();
    if (!list.length) {
      box.innerHTML = '<p class="upgrade-hint">Пока нет батлов — создай первый</p>';
      return;
    }
    box.innerHTML = list.map(b => {
      const statusMap = { open: 'Ожидание', finished: 'Завершён', cancelled: 'Отменён' };
      const st = statusMap[b.status] || b.status;
      let actions = '';
      if (b.status === 'open') {
        if (state.user && b.creatorId === state.user.id) {
          actions = `<button class="btn btn-secondary" style="margin-top:8px" onclick="cancelBattle(${b.id})">Отменить</button>`;
        } else {
          actions = `<button class="btn btn-gold" style="margin-top:8px" onclick="joinBattle(${b.id})">Вступить · ${Number(b.totalCost).toLocaleString('ru-RU')} 🪙</button>`;
        }
      } else if (b.status === 'finished') {
        const result = b.isDraw
          ? 'Ничья — каждый забрал своё'
          : `Победитель: <b>${escapeHtml(b.winnerName || '')}</b>`;
        actions = `<div style="font-size:12px;margin-top:6px">${result}</div>
          <div style="font-size:11px;color:var(--text-muted)">${escapeHtml(b.creatorName)} ${Number(b.creatorTotal||0).toLocaleString('ru-RU')} vs ${escapeHtml(b.joinerName||'—')} ${Number(b.joinerTotal||0).toLocaleString('ru-RU')}</div>
          <button class="btn btn-secondary" style="margin-top:8px;width:auto;padding:6px 12px;font-size:12px" onclick="showBattleDetails(${b.id})">Подробнее</button>`;
      }
      return `<div class="odds-card" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <div>
            <div style="font-weight:800">${escapeHtml(b.caseName)} ×${b.count}</div>
            <div style="font-size:12px;color:var(--text-muted)">от ${escapeHtml(b.creatorName)} · ${st}</div>
          </div>
          <div style="font-weight:800;color:var(--gold)">${Number(b.totalCost).toLocaleString('ru-RU')} 🪙</div>
        </div>
        ${actions}
      </div>`;
    }).join('');
  } catch (err) {
    box.innerHTML = `<p class="upgrade-hint">${escapeHtml(err.message)}</p>`;
  }
}

async function createBattle() {
  const caseId = $('#battle-case')?.value;
  const count = state.battleCount || 1;
  try {
    const data = await API.createBattle(caseId, count);
    state.user.balance = data.balance;
    renderBalance();
    showToast('Батл создан, ждём соперника', 'success');
    loadBattles();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function joinBattle(id) {
  if (!confirm('Вступить в батл? С баланса спишется стоимость входа.')) return;
  try {
    const data = await API.joinBattle(id);
    state.user.balance = data.balance;
    renderBalance();
    try {
      const me = await API.me();
      state.user.inventory = me.inventory;
      state.user.openedCount = me.openedCount;
      renderInventory();
      renderStats();
    } catch (_) {}
    const won = data.battle && data.battle.winnerId === state.user.id;
    showToast(data.battle.isDraw ? 'Ничья!' : (won ? 'Победа! Дропы у тебя' : 'Поражение'), won ? 'success' : 'error');
    renderBattleResult(data.battle);
    loadBattles();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function cancelBattle(id) {
  if (!confirm('Отменить батл и вернуть монеты?')) return;
  try {
    const data = await API.cancelBattle(id);
    if (data.balance != null) {
      state.user.balance = data.balance;
      renderBalance();
    }
    showToast('Батл отменён, монеты возвращены', 'success');
    loadBattles();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function showBattleDetails(id) {
  try {
    const b = await API.getBattle(id);
    renderBattleResult(b);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderBattleResult(b) {
  const box = $('#battle-result');
  if (!box || !b) return;
  box.style.display = 'block';
  const skinCard = (sk) => {
    const rarity = (RARITIES && RARITIES[sk.rarity]) || { color: '#888' };
    const img = getSkinImage(sk);
    const name = String(sk.name || '').replace(/</g, '&lt;');
    return `<div class="multi-drop-card" style="border-color:${rarity.color}">
      <img src="${img}" alt="" />
      <div class="name">${name}</div>
      <div class="price" style="color:${rarity.color}">${Number(sk.price||0).toLocaleString('ru-RU')} 🪙</div>
    </div>`;
  };
  const left = (b.creatorSkins || []).map(skinCard).join('') || '<p class="upgrade-hint">—</p>';
  const right = (b.joinerSkins || []).map(skinCard).join('') || '<p class="upgrade-hint">—</p>';
  const head = b.isDraw
    ? 'Ничья — каждый забрал свои дропы'
    : `Победитель: ${escapeHtml(b.winnerName || '')}`;
  box.innerHTML = `
    <div class="odds-card">
      <div class="title">${escapeHtml(b.caseName)} ×${b.count}</div>
      <div style="text-align:center;font-weight:800;margin-bottom:12px">${head}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div>
          <div style="font-size:13px;font-weight:700;margin-bottom:6px">${escapeHtml(b.creatorName)} · ${Number(b.creatorTotal||0).toLocaleString('ru-RU')} 🪙</div>
          <div class="multi-drop-grid">${left}</div>
        </div>
        <div>
          <div style="font-size:13px;font-weight:700;margin-bottom:6px">${escapeHtml(b.joinerName || '—')} · ${Number(b.joinerTotal||0).toLocaleString('ru-RU')} 🪙</div>
          <div class="multi-drop-grid">${right}</div>
        </div>
      </div>
    </div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}



function startReelAnimation(wonSkin, opts) {
  opts = opts || {};
  const fast = !!opts.fast;
  const durationScale = opts.durationScale != null ? opts.durationScale : (fast ? 0.42 : 1);

  return new Promise((resolve) => {
    const reel = $('#reel');
    const container = $('#reel-container');
    if (!reel || !container || !state.currentCase) {
      state.reelDurationMs = 400;
      setTimeout(resolve, 400);
      return;
    }

    const spinItems = fast ? (28 + Math.floor(Math.random() * 8)) : (48 + Math.floor(Math.random() * 16));
    const winIndex = spinItems - 5 - Math.floor(Math.random() * 3);
    const pool = state.currentCase.skins || [];
    const items = [];
    for (let i = 0; i < spinItems; i++) {
      items.push(pool[Math.floor(Math.random() * Math.max(pool.length, 1))] || wonSkin);
    }
    items[winIndex] = wonSkin;

    reel.innerHTML = items.map((skin, i) => {
      const rarity = (RARITIES && RARITIES[skin.rarity]) || { color: '#888' };
      const img = getSkinImage(skin);
      let name = String(skin.name || '').replace(/^StatTrak™\s*/i, '').replace(/</g, '&lt;');
      const rKey = skin.rarity || 'milspec';
      const bg = rarity.color + '22';
      return `<div class="reel-item rarity-${rKey}${i === winIndex ? ' win' : ''}" style="border-color:${rarity.color};background:linear-gradient(180deg, ${bg} 0%, rgba(10,14,22,0.95) 70%)">
        <div class="rarity-bar" style="background:${rarity.color}"></div>
        <img src="${img}" alt="" />
        <div class="reel-name" style="color:${rarity.color}">${name}</div>
      </div>`;
    }).join('');

    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0px)';

    const duration = (fast ? 1.35 : 4.5) * durationScale + (fast ? Math.random() * 0.35 : Math.random() * 1.5);
    state.reelDurationMs = Math.round(duration * 1000);
    const easing = 'cubic-bezier(0.08, 0.65, 0.12, 1)';

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const firstItem = reel.querySelector('.reel-item');
        if (!firstItem) {
          state.reelDurationMs = 400;
          setTimeout(resolve, 400);
          return;
        }
        const itemWidth = firstItem.getBoundingClientRect().width || 120;
        const containerWidth = container.getBoundingClientRect().width || 320;
        const centerX = (containerWidth / 2) - (winIndex * itemWidth + itemWidth / 2);
        const jitter = (Math.random() * 0.5 - 0.25) * itemWidth;
        const targetX = centerX - jitter;
        void reel.offsetWidth;
        reel.style.transition = `transform ${duration.toFixed(2)}s ${easing}`;
        reel.style.transform = `translateX(${targetX}px)`;
        setTimeout(resolve, state.reelDurationMs + 80);
      });
    });
  });
}

async function openCase() {
  if (state.isSpinning || !state.currentCase || !state.user) return;

  const count = state.openCount || 1;
  const unitCost = state.currentCase.price + state.currentCase.keyPrice;
  const totalCost = unitCost * count;
  if (state.user.balance < totalCost) {
    showToast('Недостаточно монет', 'error');
    return;
  }

  state.isSpinning = true;
  $('#open-btn').disabled = true;
  $('#result-area').style.display = 'none';
  const contents = $('#case-contents');
  if (contents) contents.style.display = 'none';

  try {
    const data = await API.openCase(state.currentCase.id, count);
    const skins = data.skins || (data.skin ? [data.skin] : []);
    const items = data.items || (data.item ? [data.item] : []);

    state.user.balance = data.balance;
    state.user.openedCount = (state.user.openedCount || 0) + count;
    state.user.inventory = state.user.inventory || [];
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i]) state.user.inventory.unshift(items[i]);
    }
    if (data.stats) state.user.stats = data.stats;
    if (data.globalStats) state.user.globalStats = data.globalStats;
    renderBalance();
    renderStats();

    if (count === 1 && skins[0]) {
      $('#reel-container').style.display = 'block';
      setOpenControlsVisible(false);
      SFX.spinStart();
      await startReelAnimation(skins[0]);
      state.isSpinning = false;
      SFX.spinStop();
      SFX.win(skins[0].rarity);
      showResult(skins[0], items[0] && items[0].id);
      renderInventory();
      if (typeof renderUpgrade === 'function') renderUpgrade();
      // лента подтянется с задержкой сервера; ещё раз чуть позже
      setTimeout(() => loadLiveDrops(), 400);
      setTimeout(() => loadLiveDrops(), 2000);
      state._keepOpenResult = true;
      showOpenScreen(state.currentCase);
    } else {
      $('#reel-container').style.display = 'block';
      setOpenControlsVisible(false);
      const statusEl = $('#open-case-name');
      const baseName = state.currentCase.name;
      SFX.spinStart();
      for (let i = 0; i < skins.length; i++) {
        if (statusEl) statusEl.textContent = `${baseName} · ${i + 1}/${skins.length}`;
        await startReelAnimation(skins[i], { fast: true });
        SFX.win(skins[i].rarity);
        // короткая пауза между открытиями
        await new Promise(r => setTimeout(r, 180));
      }
      SFX.spinStop();
      // пауза 0.3с после последней остановки, потом окно со всем дропом
      await new Promise(r => setTimeout(r, 300));
      state.isSpinning = false;
      $('#reel-container').style.display = 'none';
      if (statusEl) statusEl.textContent = baseName;
      showMultiResults(skins, items);
      renderInventory();
      if (typeof renderUpgrade === 'function') renderUpgrade();
      setTimeout(() => loadLiveDrops(), 400);
      setTimeout(() => loadLiveDrops(), 2500);
      state._keepOpenResult = true;
      showOpenScreen(state.currentCase);
    }
  } catch (err) {
    state.isSpinning = false;
    SFX.spinStop();
    SFX.error();
    $('#reel-container').style.display = 'none';
    $('#open-btn').disabled = false;
    showToast(err.message, 'error');
  }
}

function showMultiResults(skins, items) {
  const resultArea = $('#result-area');
  if (!resultArea) return;
  resultArea.style.display = 'block';
  const cards = (skins || []).map((skin, idx) => {
    const rarity = (RARITIES && RARITIES[skin.rarity]) || { color: '#888', name: skin.rarity || '' };
    const img = getSkinImage(skin);
    const st = skin.statTrak ? '<span class="st-badge">ST</span>' : '';
    const wear = skin.wearName ? `<div class="wear-label">${skin.wearName}</div>` : '';
    const name = String(skin.name || '').replace(/</g, '&lt;');
    const price = Number(skin.price || 0).toLocaleString('ru-RU');
    const invId = items && items[idx] ? items[idx].id : null;
    const sellBtn = invId
      ? `<button type="button" class="btn btn-gold multi-sell-btn" onclick="sellItem(${invId})">Продать</button>`
      : '';
    const bg = (rarity.color || '#888') + '22';
    return `<div class="multi-drop-card rarity-${skin.rarity || 'milspec'}" style="border-color:${rarity.color};background:linear-gradient(180deg, ${bg} 0%, rgba(12,16,24,0.98) 65%)">
      <div class="rarity-bar" style="background:${rarity.color}"></div>
      <img src="${img}" alt="" />
      <div class="name">${st}${name}</div>
      ${wear}
      <div class="price" style="color:${rarity.color}">${price} 🪙</div>
      ${sellBtn}
    </div>`;
  }).join('');
  const totalVal = (skins || []).reduce((s, x) => s + (Number(x.price) || 0), 0);
  const ids = (items || []).map(i => i && i.id).filter(Boolean);
  state._lastMultiIds = ids;
  resultArea.innerHTML = `
    <div class="multi-drop-head">Выпало ×${(skins || []).length} · сумма ${totalVal.toLocaleString('ru-RU')} 🪙</div>
    <div class="multi-drop-grid">${cards}</div>
    <div class="result-actions multi-result-actions">
      <button type="button" class="btn btn-gold" id="sell-multi-all-btn" onclick="sellMultiDrops()">Продать все · ${totalVal.toLocaleString('ru-RU')} 🪙</button>
      <button type="button" class="btn btn-primary" onclick="openCase()">Открыть ещё</button>
      <button type="button" class="btn btn-secondary" onclick="backToCases()">Назад к кейсам</button>
    </div>`;
  // прокрутить к кнопкам, чтобы «Продать все» было видно
  setTimeout(() => {
    const btn = $('#sell-multi-all-btn');
    if (btn) btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);
}

async function sellMultiDrops() {
  const ids = state._lastMultiIds || [];
  if (!ids.length) {
    showToast('Нечего продавать', 'error');
    return;
  }
  if (!confirm(`Продать все выпавшие скины (${ids.length} шт.)?`)) return;
  try {
    const data = await API.sellMany(ids);
    state.user.balance = data.balance;
    const sold = new Set((data.soldIds || ids).map(Number));
    state.user.inventory = (state.user.inventory || []).filter(i => !sold.has(Number(i.id)));
    state._lastMultiIds = [];
    renderBalance();
    renderInventory();
    renderStats();
    if (typeof renderUpgrade === 'function') renderUpgrade();
    const ra = $('#result-area');
    if (ra) {
      const head = ra.querySelector('.multi-drop-head');
      if (head) head.textContent = `Продано на ${Number(data.soldTotal || 0).toLocaleString('ru-RU')} 🪙`;
      ra.querySelectorAll('.multi-sell-btn, .result-sell-btn').forEach(btn => {
        btn.disabled = true;
        btn.onclick = null;
        btn.removeAttribute('onclick');
        btn.classList.remove('btn-gold');
        btn.classList.add('btn-sold');
        btn.textContent = 'Продано';
      });
      const allBtn = $('#sell-multi-all-btn');
      if (allBtn) {
        allBtn.disabled = true;
        allBtn.classList.remove('btn-gold');
        allBtn.classList.add('btn-sold');
        allBtn.textContent = 'Всё продано';
        allBtn.onclick = null;
      }
    }
    showToast(`Продано всё: +${Number(data.soldTotal || 0).toLocaleString('ru-RU')} 🪙`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function showResult(skin, invId) {
  const rarity = (RARITIES && RARITIES[skin.rarity]) || { color: '#888', name: skin.rarity || 'Unknown' };
  const resultArea = $('#result-area');
  if (!resultArea) return;
  resultArea.style.display = 'block';
  const stLine = skin.statTrak ? '<div class="st-label">StatTrak™</div>' : '';
  const wearLine = skin.wearName ? `<div class="wear-label-big">${skin.wearName}</div>` : '';
  const rClass = 'rarity-' + (skin.rarity || 'milspec');
  const safeName = String(skin.name || '').replace(/</g, '&lt;');
  const price = Number(skin.price || 0).toLocaleString('ru-RU');
  const sellBtn = invId
    ? `<button type="button" class="btn btn-gold result-sell-btn" data-inv="${invId}" onclick="sellItem(${invId})">Продать · ${price} 🪙</button>`
    : '';
  resultArea.innerHTML = `
    <div class="result-card ${rClass}" style="border-color:${rarity.color}">
      <img src="${getSkinImage(skin)}" alt="" />
      ${stLine}
      <div class="skin-title">${safeName}</div>
      <div class="rarity-name" style="color:${rarity.color}">${rarity.name}</div>
      ${wearLine}
      <div class="skin-price">${price} 🪙</div>
    </div>
    <div class="result-actions">
      ${sellBtn}
      <button class="btn btn-primary" onclick="openCase()">Открыть ещё</button>
      <button class="btn btn-secondary" onclick="backToCases()">Назад к кейсам</button>
    </div>
  `;

  const unit = state.currentCase ? (state.currentCase.price + state.currentCase.keyPrice) : 0;
  const totalCost = unit * (state.openCount || 1);
  const openBtn = resultArea.querySelector('.btn-primary');
  if (openBtn && state.user && state.user.balance < totalCost) {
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
    state.user.inventory = (state.user.inventory || []).filter(
      i => i.id !== Number(inventoryId) && i.id !== inventoryId
    );
    if (state._lastMultiIds) {
      state._lastMultiIds = state._lastMultiIds.filter(
        id => id !== Number(inventoryId) && id !== inventoryId
      );
    }
    renderBalance();
    renderInventory();
    renderStats();
    if (typeof renderUpgrade === 'function') renderUpgrade();
    SFX.sell();

    // кнопки в окне дропа → серые «Продано»
    const markSold = (btn) => {
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.onclick = null;
      btn.removeAttribute('onclick');
      btn.classList.remove('btn-gold');
      btn.classList.add('btn-sold');
      btn.textContent = 'Продано';
    };
    document.querySelectorAll(
      `#result-area [onclick*="sellItem(${inventoryId})"], #result-area [data-inv="${inventoryId}"]`
    ).forEach(markSold);
    // на всякий случай по тексту/классу multi
    document.querySelectorAll('#result-area .multi-sell-btn, #result-area .result-sell-btn').forEach(btn => {
      const oc = btn.getAttribute('onclick') || '';
      const di = btn.getAttribute('data-inv') || '';
      if (oc.includes(`sellItem(${inventoryId})`) || di === String(inventoryId)) markSold(btn);
    });

    showToast(`+${Number(data.soldPrice || 0).toLocaleString('ru-RU')} 🪙`, 'success');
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


const ADMIN_WEAR = {
  bs: { id: 'bs', name: 'Закалённое в боях', priceMult: 0.55 },
  ww: { id: 'ww', name: 'Поношенное', priceMult: 0.75 },
  ft: { id: 'ft', name: 'После полевых испытаний', priceMult: 1.00 },
  mw: { id: 'mw', name: 'Немного поношенное', priceMult: 1.20 },
  fn: { id: 'fn', name: 'Прямо с завода', priceMult: 1.45 }
};
const ADMIN_ST_MULT = 2.5;

function getCatalogSkins() {
  const map = new Map();
  for (const c of (CASES || [])) {
    for (const s of (c.skins || [])) {
      if (!map.has(s.id)) map.set(s.id, s);
    }
  }
  // те же доп. ножи, что в апгрейде
  if (typeof EXTRA_SKINS !== 'undefined') {
    for (const s of EXTRA_SKINS) {
      if (!map.has(s.id)) map.set(s.id, s);
    }
  }
  return [...map.values()].sort((a, b) => b.price - a.price);
}

function fillAdminGrantSelects() {
  const order = { special: 0, covert: 1, classified: 2, restricted: 3, milspec: 4 };
  const skins = getCatalogSkins().sort((a, b) => {
    const ra = order[a.rarity] ?? 9;
    const rb = order[b.rarity] ?? 9;
    if (ra !== rb) return ra - rb;
    return (b.price || 0) - (a.price || 0);
  });
  const opts = skins.map(s => {
    const r = (RARITIES[s.rarity] || {}).name || s.rarity;
    return `<option value="${s.id}">[${r}] ${s.name} · ${Number(s.price).toLocaleString('ru-RU')} 🪙</option>`;
  }).join('');
  const a = $('#admin-grant-skin');
  const b = $('#admin-self-grant-skin');
  if (a) a.innerHTML = opts;
  if (b) b.innerHTML = opts;
}

function buildGrantSkinPayload(skinId, wearId, isST) {
  const base = getCatalogSkins().find(s => s.id === skinId);
  if (!base) throw new Error('Скин не найден');
  const wear = ADMIN_WEAR[wearId] || ADMIN_WEAR.ft;
  let price = Math.round(base.price * wear.priceMult);
  if (isST) price = Math.round(price * ADMIN_ST_MULT);
  const name = isST ? `StatTrak™ ${base.name}` : base.name;
  return {
    id: base.id,
    name,
    weapon: base.weapon,
    rarity: base.rarity,
    price,
    wear: wear.id,
    wearName: wear.name,
    statTrak: !!isST
  };
}

async function adminGrantSelectedSkin() {
  const userId = state.adminSelectedUser?.id;
  if (!userId) return;
  try {
    const skinId = $('#admin-grant-skin')?.value;
    const wearId = $('#admin-grant-wear')?.value || 'ft';
    const isST = !!$('#admin-grant-st')?.checked;
    const payload = buildGrantSkinPayload(skinId, wearId, isST);
    await API.addInventoryItem(userId, payload);
    showToast('Скин выдан', 'success');
    openAdminUser(userId);
    // если выдали себе — обновить свой инвентарь
    if (state.user && state.user.id === userId) {
      const me = await API.me();
      state.user.inventory = me.inventory;
      renderInventory();
      renderStats();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminGrantSkinToSelf() {
  if (!state.user?.id) return;
  try {
    const skinId = $('#admin-self-grant-skin')?.value;
    const wearId = $('#admin-self-grant-wear')?.value || 'ft';
    const isST = !!$('#admin-self-grant-st')?.checked;
    const payload = buildGrantSkinPayload(skinId, wearId, isST);
    await API.addInventoryItem(state.user.id, payload);
    const me = await API.me();
    state.user.inventory = me.inventory;
    state.user.balance = me.balance;
    renderInventory();
    renderStats();
    renderBalance();
    showToast('Скин добавлен в ваш инвентарь', 'success');
  } catch (err) {
    showToast(err.message, 'error');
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

    fillAdminGrantSelects();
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
  state.upgradeDesiredChance = null;
  updateUpgradeDial(0);
  const tiersBox = $('#upgrade-chance-tiers');
  if (tiersBox) {
    tiersBox.innerHTML = '<p class="upgrade-hint">Сначала выбери свой скин</p>';
  }
  renderUpgradeSlot('from', null);
  renderUpgradeSlot('to', null);
  $('#upgrade-btn').disabled = true;
  $('#upgrade-result').style.display = 'none';
  const lab = $('#upgrade-anim-label');
  if (lab) lab.style.display = 'none';
  const arrow = $('#up-dial-arrow');
  if (arrow) {
    arrow.style.transition = 'none';
    arrow.style.transform = 'translate(-50%, -100%) rotate(0deg)';
  }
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
  state.upgradeDesiredChance = null;
  $('#upgrade-btn').disabled = true;
  updateUpgradeDial(0);
  renderUpgradeSlot('to', null);
  $('#upgrade-result').style.display = 'none';
  const lab = $('#upgrade-anim-label');
  if (lab) lab.style.display = 'none';
  const itemSel = (state.user.inventory || []).find(i => i.id === id);
  renderUpgradeSlot('from', itemSel);

  (state.user.inventory || []).forEach(i => {
    const el = document.getElementById('up-item-' + i.id);
    if (el) el.classList.toggle('selected', i.id === id);
  });

  const item = (state.user.inventory || []).find(i => i.id === id);
  if (!item) return;

  try {
    const data = await API.getUpgradeTargets(item.id);
    const tiers = data.tiers || [];
    const targets = (data.targets || data || []);
    state.upgradeTiers = tiers;
    state.upgradeTargets = Array.isArray(targets) ? targets.filter(t => Number(t.price) > Number(item.price)) : [];
    renderUpgradeChanceTiers(tiers);
    renderUpgradeTargetList(item, state.upgradeTargets);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderUpgradeChanceTiers(tiers) {
  const box = $('#upgrade-chance-tiers');
  if (!box) return;
  const list = tiers && tiers.length
    ? tiers
    : [90, 75, 60, 50, 40, 25, 10].map(pct => ({ pct, available: false, count: 0 }));
  box.innerHTML = list.map(t => {
    const disabled = !t.available;
    const active = state.upgradeDesiredChance === t.pct ? ' active' : '';
    return `<button type="button" class="up-chance-btn${active}" data-pct="${t.pct}"
      ${disabled ? 'disabled' : ''}
      onclick="selectUpgradeChance(${t.pct})">${t.pct}%</button>`;
  }).join('');
  if (!list.some(t => t.available)) {
    box.innerHTML += '<p class="upgrade-hint" style="margin-top:10px">Нет доступных % для этого скина</p>';
  }
}

function renderUpgradeTargetList(item, targets) {
  const box = $('#upgrade-target-list');
  if (!box) return;
  if (!targets || !targets.length) {
    box.innerHTML = '<p class="upgrade-hint">Нет доступных целей (10–90%)</p>';
    return;
  }
  box.innerHTML = `<div class="upgrade-grid">${targets.map(t => {
    const rarity = RARITIES[t.rarity] || { color: '#888', name: t.rarity };
    let chance = (item.price / t.price) * 100;
    if (chance > 90) chance = 90;
    if (chance < 10) chance = 10;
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
        <div class="upgrade-card-price">${Number(t.price).toLocaleString('ru-RU')} 🪙</div>
      </div>`;
  }).join('')}</div>`;
}

function selectUpgradeChance(pct) {
  if (!state.upgradeSelectedId) return;
  state.upgradeDesiredChance = pct;
  state.upgradeTargetId = null;
  document.querySelectorAll('.up-chance-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.pct) === pct);
  });
  document.querySelectorAll('#upgrade-target-list .upgrade-card').forEach(el => {
    el.classList.remove('selected');
  });
  updateUpgradeDial(pct);
  renderUpgradeSlot('to', {
    name: `Случайный скин ≈${pct}%`,
    price: null,
    rarity: 'classified',
    _placeholder: true
  });
  $('#upgrade-btn').disabled = false;
}

function selectUpgradeTarget(targetId) {
  state.upgradeTargetId = targetId;
  state.upgradeDesiredChance = null;
  const item = (state.user.inventory || []).find(i => i.id === state.upgradeSelectedId);
  const target = (state.upgradeTargets || []).find(t => t.id === targetId);
  if (!item || !target) return;

  document.querySelectorAll('.up-chance-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('#upgrade-target-list .upgrade-card').forEach(el => {
    el.classList.toggle('selected', decodeURIComponent(el.getAttribute('data-tid') || '') === targetId);
  });

  let chance = (item.price / target.price) * 100;
  if (chance > 90) chance = 90;
  if (chance < 10) chance = 10;
  updateUpgradeDial(chance);
  renderUpgradeSlot('to', target);
  $('#upgrade-btn').disabled = false;
}

async function doUpgrade() {
  if (state.upgradeBusy || !state.upgradeSelectedId) return;
  if (!state.upgradeDesiredChance && !state.upgradeTargetId) return;
  state.upgradeBusy = true;
  $('#upgrade-btn').disabled = true;
  $('#upgrade-result').style.display = 'none';

  try {
    const opts = state.upgradeTargetId
      ? { targetSkinId: state.upgradeTargetId }
      : { desiredChance: state.upgradeDesiredChance };
    const data = await API.upgrade(state.upgradeSelectedId, opts);
    state.user.inventory = data.inventory;
    state.user.balance = data.balance;
    renderBalance();
    renderInventory();
    renderStats();

    if (data.target) renderUpgradeSlot('to', data.target);
    const animChance = data.chance != null ? data.chance : (state.upgradeDesiredChance || 50);
    await playUpgradeAnimation(animChance, data.success);
    setTimeout(() => loadLiveDrops(), 300);
    setTimeout(() => loadLiveDrops(), 1800);

    const box = $('#upgrade-result');
    box.style.display = 'block';
    if (data.success) {
      SFX.win('classified');
      const tName = data.item ? data.item.name : (data.target && data.target.name) || '';
      const tPrice = data.item ? data.item.price : (data.target && data.target.price) || 0;
      box.innerHTML = `
        <div class="result-card" style="border-color:var(--success)">
          <div class="skin-title">Успех!</div>
          <div class="rarity-name" style="color:var(--success)">Апгрейд прошёл</div>
          <div class="skin-title" style="font-size:16px;margin-top:8px">${tName}</div>
          <div class="skin-price">${Number(tPrice).toLocaleString('ru-RU')} 🪙</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px">Шанс был ${data.chance}%</div>
        </div>`;
      showToast('Апгрейд успешен!', 'success');
    } else {
      SFX.error();
      const tName = data.target ? data.target.name : '';
      box.innerHTML = `
        <div class="result-card" style="border-color:var(--danger)">
          <div class="skin-title">Неудача</div>
          <div class="rarity-name" style="color:var(--danger)">Скин потерян</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px">Цель была: ${tName}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:4px">Шанс был ${data.chance}%</div>
        </div>`;
      showToast('Апгрейд не удался', 'error');
    }
    renderUpgrade();
  } catch (err) {
    SFX.error();
    showToast(err.message, 'error');
    $('#upgrade-btn').disabled = false;
    const lab = $('#upgrade-anim-label');
    if (lab) lab.style.display = 'none';
  }
  state.upgradeBusy = false;
}

function playUpgradeAnimation(chance, success) {
  return new Promise((resolve) => {
    const track = $('#up-bar-track');
    const marker = $('#up-bar-marker');
    const green = $('#up-bar-green');
    const red = $('#up-bar-red');
    const label = $('#upgrade-anim-label');
    const chanceEl = $('#upgrade-chance');
    const sub = $('#up-dial-sub');

    let winPct = Number(chance);
    if (!isFinite(winPct) || winPct <= 0) winPct = 1;
    if (winPct > 0 && winPct <= 1) winPct *= 100;
    winPct = Math.max(1, Math.min(95, winPct));

    updateUpgradeDial(winPct);

    if (label) {
      label.style.display = 'block';
      label.textContent = 'Крутим...';
      label.style.color = 'var(--text-muted)';
    }
    if (!marker || !track) {
      setTimeout(resolve, 400);
      return;
    }

    // Позиция маркера 0–100% слева направо: 0..winPct = зелёный, winPct..100 = красный
    let land;
    if (success) {
      const pad = Math.max(3, winPct * 0.12);
      const lo = pad;
      const hi = Math.max(lo + 1, winPct - pad);
      land = lo + Math.random() * (hi - lo);
    } else {
      const pad = Math.max(3, (100 - winPct) * 0.12);
      const lo = winPct + pad;
      const hi = Math.max(lo + 1, 100 - pad);
      land = lo + Math.random() * (hi - lo);
    }
    // страховка
    if (success && land >= winPct) land = winPct * 0.5;
    if (!success && land < winPct) land = Math.min(99, winPct + 10);

    const durationMs = 4200 + Math.floor(Math.random() * 800);

    // несколько «проездов» туда-сюда, потом финал
    marker.style.transition = 'none';
    marker.style.left = '2%';
    void marker.offsetWidth;

    const steps = [
      { t: 0.18, p: 88 },
      { t: 0.36, p: 12 },
      { t: 0.55, p: 78 },
      { t: 0.72, p: 22 },
      { t: 1.0, p: land }
    ];

    let i = 0;
    const runStep = () => {
      if (i >= steps.length) {
        // финальная заливка трека цветом результата
        if (green) green.style.width = success ? '100%' : '0%';
        if (red) red.style.width = success ? '0%' : '100%';
        if (track) {
          track.style.boxShadow = success
            ? '0 0 20px rgba(61,214,140,0.5)'
            : '0 0 20px rgba(255,70,70,0.5)';
        }
        if (chanceEl) {
          chanceEl.textContent = success ? 'WIN' : 'LOSE';
          chanceEl.style.color = success ? '#7CFF9A' : '#ff6b6b';
        }
        if (sub) sub.textContent = success ? 'success' : 'failed';
        if (label) {
          label.textContent = success ? 'Успех!' : 'Мимо';
          label.style.color = success ? 'var(--success)' : 'var(--danger)';
        }
        setTimeout(resolve, 450);
        return;
      }
      const step = steps[i++];
      const dur = Math.max(200, durationMs * (step.t - (steps[i - 2] ? steps[i - 2].t : 0)));
      marker.style.transition = `left ${dur}ms cubic-bezier(0.2, 0.7, 0.2, 1)`;
      marker.style.left = step.p + '%';
      setTimeout(runStep, dur);
    };
    runStep();
  });
}

function updateUpgradeDial(chancePct) {
  const green = $('#up-bar-green');
  const red = $('#up-bar-red');
  const marker = $('#up-bar-marker');
  const track = $('#up-bar-track');
  const chanceEl = $('#upgrade-chance');
  const sub = $('#up-dial-sub');

  let p = Number(chancePct) || 0;
  if (p > 0 && p <= 1) p = p * 100;
  p = Math.max(0, Math.min(100, p));

  if (!state.upgradeBusy) {
    if (green) green.style.width = p + '%';
    if (red) red.style.width = (100 - p) + '%';
    if (marker) {
      marker.style.transition = 'none';
      marker.style.left = '0%';
    }
    if (track) track.style.boxShadow = '';
    if (chanceEl) {
      chanceEl.style.color = '';
      chanceEl.textContent = p ? (Math.round(p) + '%') : '—';
    }
    if (sub) {
      if (p >= 50) sub.textContent = 'high chance';
      else if (p >= 20) sub.textContent = 'medium chance';
      else if (p > 0) sub.textContent = 'low chance';
      else sub.textContent = 'chance';
    }
  }
}

function renderUpgradeSlot(which, item) {
  const body = $(which === 'from' ? '#up-slot-from-body' : '#up-slot-to-body');
  if (!body) return;
  if (!item) {
    body.innerHTML = '<span class="up-slot-empty">?</span>';
    return;
  }
  const rarity = RARITIES[item.rarity] || { color: '#888' };
  const img = getSkinImage(item);
  body.innerHTML = `
    <img src="${img}" alt="" />
    <div class="up-slot-name">${item.name}</div>
    <div class="up-slot-price" style="color:${rarity.color}">${Number(item.price).toLocaleString('ru-RU')} 🪙</div>
  `;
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

function tradeItemsSum(items) {
  return (items || []).reduce((s, i) => s + (Number(i.price) || 0), 0);
}

function renderTradeItemsGrid(items, emptyText) {
  if (!items || !items.length) {
    return `<p class="upgrade-hint">${emptyText || 'Пусто'}</p>`;
  }
  return `<div class="trade-items-grid">${items.map(item => {
    const rarity = RARITIES[item.rarity] || { color: '#888', name: item.rarity };
    const st = item.statTrak ? '<span class="st-badge">ST</span>' : '';
    const wear = item.wearName || '';
    return `<div class="trade-item-card" style="border-color:${rarity.color}">
      <div class="trade-item-bar" style="background:${rarity.color}"></div>
      <img src="${getSkinImage(item)}" alt="" />
      <div class="trade-item-name">${st}${escapeHtml(item.name)}</div>
      <div class="trade-item-meta">${escapeHtml(wear)}${wear ? ' · ' : ''}<span style="color:${rarity.color}">${rarity.name || ''}</span></div>
      <div class="trade-item-price">${Number(item.price).toLocaleString('ru-RU')} 🪙</div>
    </div>`;
  }).join('')}</div>`;
}


function updateMenuNotifyDot() {
  const dot = $('#menu-notify-dot');
  if (!dot) return;
  const trades = $('#trades-badge');
  const chat = $('#chat-badge');
  const tradesOn = trades && trades.style.display !== 'none' && Number(trades.textContent) > 0;
  const chatOn = chat && chat.style.display !== 'none' && Number(chat.textContent) > 0;
  dot.style.display = (tradesOn || chatOn) ? 'block' : 'none';
}

function updateTradesBadge(count) {
  const badge = $('#trades-badge');
  if (!badge) return;
  if (count > 0) {
    badge.style.display = 'inline-flex';
    badge.textContent = count > 99 ? '99+' : String(count);
  } else {
    badge.style.display = 'none';
    badge.textContent = '0';
  }
  updateMenuNotifyDot();
}

async function refreshTradesBadge() {
  try {
    const trades = await API.getTrades();
    state.pendingTrades = trades || [];
    const incoming = (trades || []).filter(t => t.toId === state.user?.id).length;
    updateTradesBadge(incoming);
  } catch (_) {}
}

async function loadTradesList() {
  const box = $('#trades-list');
  if (!box) return;
  try {
    const trades = await API.getTrades();
    state.pendingTrades = trades || [];
    const incomingCount = (trades || []).filter(t => t.toId === state.user?.id).length;
    updateTradesBadge(incomingCount);

    if (!trades.length) {
      box.innerHTML = '<p class="upgrade-hint">Нет активных трейдов</p>';
      return;
    }

    const incoming = trades.filter(t => t.toId === state.user.id);
    const outgoing = trades.filter(t => t.fromId === state.user.id);

    const renderCard = (t, isIncoming) => {
      const otherName = isIncoming ? t.fromUsername : t.toUsername;
      const offerSum = tradeItemsSum(t.offerItems);
      const reqSum = tradeItemsSum(t.requestItems);
      const warnOffer = t.offerMissing ? `<div class="trade-warn">⚠ Часть предметов отправителя уже недоступна</div>` : '';
      const warnReq = t.requestMissing ? `<div class="trade-warn">⚠ Часть запрашиваемых предметов уже недоступна</div>` : '';
      const actions = isIncoming
        ? `<div class="trade-actions">
             <button class="btn btn-primary" onclick="acceptTrade(${t.id})">Принять</button>
             <button class="btn btn-secondary" onclick="declineTrade(${t.id})">Отклонить</button>
           </div>`
        : `<div class="trade-actions">
             <button class="btn btn-secondary" onclick="declineTrade(${t.id})">Отменить трейд</button>
           </div>`;

      return `<div class="trade-card ${isIncoming ? 'incoming' : 'outgoing'}">
        <div class="trade-card-head">
          <div>
            <div class="trade-card-type">${isIncoming ? 'Входящий трейд' : 'Исходящий трейд'}</div>
            <div class="trade-card-user">${isIncoming ? 'От' : 'Для'} <span>${escapeHtml(otherName)}</span></div>
          </div>
          <div class="trade-card-id">#${t.id}</div>
        </div>
        ${warnOffer}${warnReq}
        <div class="trade-side">
          <div class="trade-side-title">${isIncoming ? 'Вам предлагают' : 'Вы отдаёте'} · <b>${offerSum.toLocaleString('ru-RU')} 🪙</b></div>
          ${renderTradeItemsGrid(t.offerItems, 'Нет предметов')}
        </div>
        <div class="trade-side">
          <div class="trade-side-title">${isIncoming ? 'У вас просят' : 'Вы просите'} · <b>${reqSum.toLocaleString('ru-RU')} 🪙</b></div>
          ${renderTradeItemsGrid(t.requestItems, 'Ничего (подарок / односторонний)')}
        </div>
        ${actions}
      </div>`;
    };

    let html = '';
    if (incoming.length) {
      html += `<div class="trade-group-title">Входящие (${incoming.length})</div>`;
      html += incoming.map(t => renderCard(t, true)).join('');
    }
    if (outgoing.length) {
      html += `<div class="trade-group-title">Исходящие (${outgoing.length})</div>`;
      html += outgoing.map(t => renderCard(t, false)).join('');
    }
    box.innerHTML = html;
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
    refreshTradesBadge();
    showToast('Трейд принят!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
    loadTradesList();
  }
}

async function declineTrade(id) {
  try {
    await API.declineTrade(id);
    await loadTradesList();
    refreshTradesBadge();
    showToast('Трейд отменён', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}



// ========== Admin backup ==========
async function loadAdminBackup() {
  const info = $('#admin-backup-info');
  const list = $('#admin-backup-list');
  if (!info) return;
  try {
    const data = await API.getBackups();
    info.textContent = `Папка: ${data.dataDir || '—'} · файл: ${data.dbPath || '—'}`;
    const backups = data.backups || [];
    if (!backups.length) {
      list.innerHTML = '<p class="upgrade-hint">Пока нет файлов бэкапа</p>';
      return;
    }
    list.innerHTML = backups.slice(0, 10).map(b => {
      const sizeKb = Math.round((b.size || 0) / 1024);
      const date = b.mtime ? new Date(b.mtime).toLocaleString('ru-RU') : '';
      return `<div class="lb-row" style="margin-bottom:6px">
        <div class="lb-info">
          <div class="lb-name" style="font-size:12px">${escapeHtml(b.name)}</div>
          <div class="lb-sub">${date} · ${sizeKb} КБ</div>
        </div>
        <button class="btn btn-secondary" style="width:auto;padding:8px 10px;font-size:11px" onclick="adminRestoreBackup('${b.name.replace(/'/g, "\\'")}')">Восстановить</button>
      </div>`;
    }).join('');
  } catch (err) {
    info.textContent = err.message;
  }
}

async function adminDownloadBackup() {
  try {
    await API.downloadBackupFile();
    showToast('Бэкап скачан', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminCreateBackup() {
  try {
    await API.createBackup();
    showToast('Бэкап создан на сервере', 'success');
    loadAdminBackup();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminRestoreBackup(name) {
  if (!confirm('Восстановить этот бэкап? Текущие данные будут заменены.')) return;
  try {
    await API.restoreBackup(name);
    showToast('Восстановлено. Обновите страницу (F5)', 'success');
    setTimeout(() => location.reload(), 1200);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function adminUploadBackupFile(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (!confirm('Восстановить прогресс из файла? Текущие данные на сервере будут заменены.')) {
    input.value = '';
    return;
  }
  try {
    const text = await file.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('Файл не JSON');
    }
    if (!data.users || !Array.isArray(data.users)) {
      throw new Error('В файле нет users — это не бэкап игры');
    }
    await API.restoreBackupData(data);
    showToast('Прогресс восстановлен! Обновляю...', 'success');
    setTimeout(() => location.reload(), 1200);
  } catch (err) {
    showToast(err.message || 'Ошибка загрузки', 'error');
  } finally {
    input.value = '';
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
  refreshTradesBadge();
  refreshChatBadge();
  stopLiveDrops();
  state.dropsTimer = setInterval(() => {
    loadLiveDrops();
    refreshTradesBadge();
    refreshChatBadge();
  }, 4000);
}

function stopLiveDrops() {
  if (state.dropsTimer) {
    clearInterval(state.dropsTimer);
    state.dropsTimer = null;
  }
}

async function loadLiveDrops() {
  try {
    // во время своей анимации не дёргаем ленту — не спойлерим
    if (state.isSpinning || state.upgradeBusy) return;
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
    const rarity = RARITIES[d.rarity] || { color: '#888' };
    const img = getSkinImage(d);
    let srcLine = '';
    if (d.source === 'upgrade') {
      let ch = d.chance != null ? Number(d.chance) : null;
      if (ch != null && ch > 0 && ch <= 1) ch = ch * 100;
      const chShow = ch != null ? ch.toFixed(1) + '%' : '—';
      srcLine = `<div class="live-drop-src upgrade">⬆ Апгрейд · ${chShow}</div>`;
    } else {
      const cname = d.caseName || 'Кейс';
      srcLine = `<div class="live-drop-src case">📦 ${escapeHtml(cname)}</div>`;
    }
    return `<div class="live-drop" style="border-color:${rarity.color}">
      <img src="${img}" alt="" />
      <div class="live-drop-info">
        <div class="live-drop-user">${escapeHtml(d.username)}</div>
        <div class="live-drop-name">${escapeHtml(d.name)}</div>
        ${srcLine}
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

function formatChatText(text) {
  const esc = escapeHtml(text);
  // подсветка @ника
  return esc.replace(/@([A-Za-z0-9_а-яА-ЯёЁ]{2,20})/g, (full, name) => {
    const me = state.user && String(state.user.username).toLowerCase() === String(name).toLowerCase();
    return `<span class="chat-mention ${me ? 'me' : ''}">@${escapeHtml(name)}</span>`;
  });
}

function updateChatBadge(count) {
  const badge = $('#chat-badge');
  if (!badge) return;
  if (count > 0) {
    badge.style.display = 'inline-flex';
    badge.textContent = count > 99 ? '99+' : String(count);
  } else {
    badge.style.display = 'none';
    badge.textContent = '0';
  }
  updateMenuNotifyDot();
}

async function refreshChatBadge() {
  try {
    const data = await API.getMentions();
    updateChatBadge(data.unreadMentions || 0);
  } catch (_) {}
}

async function loadChat(forceScroll) {
  try {
    const data = await API.getChat();
    // новый формат { messages, unreadMentions } или старый массив
    const messages = Array.isArray(data) ? data : (data.messages || []);
    if (!Array.isArray(data) && data.unreadMentions != null) {
      updateChatBadge(data.unreadMentions);
    } else if (forceScroll) {
      updateChatBadge(0);
    }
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
      <div class="chat-text">${formatChatText(m.text)}</div>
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
