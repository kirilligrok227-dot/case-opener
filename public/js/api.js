// API клиент
const API = {
  token: localStorage.getItem('token') || null,

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  },

  async request(method, path, body) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (this.token) opts.headers['Authorization'] = `Bearer ${this.token}`;
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`/api${path}`, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
    return data;
  },

  register(username, password) {
    return this.request('POST', '/register', { username, password });
  },
  login(username, password) {
    return this.request('POST', '/login', { username, password });
  },
  me() {
    return this.request('GET', '/me');
  },
  dailyClaim() {
    return this.request('POST', '/daily-claim');
  },
  openCase(caseId, count = 1) {
    return this.request('POST', '/open-case', { caseId, count });
  },
  getBattles() {
    return this.request('GET', '/battles');
  },
  getBattle(id) {
    return this.request('GET', '/battles/' + id);
  },
  createBattle(caseId, count) {
    return this.request('POST', '/battles', { caseId, count });
  },
  joinBattle(id) {
    return this.request('POST', '/battles/' + id + '/join');
  },
  cancelBattle(id) {
    return this.request('POST', '/battles/' + id + '/cancel');
  },
  sell(inventoryId) {
    return this.request('POST', '/sell', { inventoryId });
  },
  sellAll() {
    return this.request('POST', '/sell-all');
  },
  sellMany(ids) {
    return this.request('POST', '/sell-many', { ids });
  },
  getUpgradeTargets(inventoryId) {
    return this.request('GET', `/upgrade/targets?inventoryId=${inventoryId || 0}`);
  },
  upgrade(inventoryId, opts) {
    const body = { inventoryId };
    if (opts && typeof opts === 'object') {
      if (opts.desiredChance != null) body.desiredChance = opts.desiredChance;
      if (opts.targetSkinId != null) body.targetSkinId = opts.targetSkinId;
    } else if (opts != null) {
      // legacy: second arg = desiredChance number
      body.desiredChance = opts;
    }
    return this.request('POST', '/upgrade', body);
  },

  // Admin
  getUsers() {
    return this.request('GET', '/admin/users');
  },
  getUser(id) {
    return this.request('GET', `/admin/users/${id}`);
  },
  setBalance(id, balance) {
    return this.request('PATCH', `/admin/users/${id}/balance`, { balance });
  },
  deleteInventoryItem(userId, itemId) {
    return this.request('DELETE', `/admin/users/${userId}/inventory/${itemId}`);
  },
  addInventoryItem(userId, skin) {
    return this.request('POST', `/admin/users/${userId}/inventory`, skin);
  },
  deleteUser(id) {
    return this.request('DELETE', `/admin/users/${id}`);
  },
  getChances() {
    return this.request('GET', '/admin/chances');
  },
  setChances(chances, wearChances) {
    return this.request('POST', '/admin/chances', { chances, wearChances });
  },
  resetChances() {
    return this.request('POST', '/admin/chances/reset');
  },
  getUserChances(id) {
    return this.request('GET', `/admin/users/${id}/chances`);
  },
  setUserChances(id, chances, enabled) {
    return this.request('POST', `/admin/users/${id}/chances`, { chances, enabled });
  },
  setUpgradeLuck(id, upgradeLuck) {
    return this.request('POST', `/admin/users/${id}/upgrade-luck`, { upgradeLuck });
  },
  getDrops() {
    return this.request('GET', '/drops');
  },
  getLeaderboard() {
    return this.request('GET', '/leaderboard');
  },
  getTradeUser(username) {
    return this.request('GET', `/trade/user/${encodeURIComponent(username)}`);
  },
  sendGift(inventoryId, toUsername) {
    return this.request('POST', '/gift', { inventoryId, toUsername });
  },
  getTrades() {
    return this.request('GET', '/trades');
  },
  createTrade(toUsername, offerIds, requestIds) {
    return this.request('POST', '/trades', { toUsername, offerIds, requestIds });
  },
  acceptTrade(id) {
    return this.request('POST', `/trades/${id}/accept`);
  },
  declineTrade(id) {
    return this.request('POST', `/trades/${id}/decline`);
  },
  getChat() {
    return this.request('GET', '/chat');
  },
  getMentions() {
    return this.request('GET', '/chat/mentions');
  },
  sendChat(text) {
    return this.request('POST', '/chat', { text });
  },
  clearChat() {
    return this.request('DELETE', '/chat');
  },
  changeUsername(username) {
    return this.request('POST', '/profile/username', { username });
  },
  checkUsername(username) {
    return this.request('GET', '/profile/check-username?username=' + encodeURIComponent(username));
  },
  changePassword(currentPassword, newPassword) {
    return this.request('POST', '/profile/password', { currentPassword, newPassword });
  },
  getBackups() {
    return this.request('GET', '/admin/backups');
  },
  createBackup() {
    return this.request('POST', '/admin/backup/create');
  },
  restoreBackup(name) {
    return this.request('POST', '/admin/backup/restore', { name });
  },
  restoreBackupData(data) {
    return this.request('POST', '/admin/backup/restore', { data });
  },
  async downloadBackupFile() {
    const headers = { Authorization: `Bearer ${this.token}` };
    const res = await fetch(this.base + '/admin/backup', { headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Ошибка скачивания');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'case-opener-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }
};
