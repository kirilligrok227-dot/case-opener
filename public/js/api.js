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
  openCase(caseId) {
    return this.request('POST', '/open-case', { caseId });
  },
  sell(inventoryId) {
    return this.request('POST', '/sell', { inventoryId });
  },
  sellAll() {
    return this.request('POST', '/sell-all');
  },
  getUpgradeTargets(minPrice) {
    return this.request('GET', `/upgrade/targets?minPrice=${minPrice || 0}`);
  },
  upgrade(inventoryId, targetSkinId) {
    return this.request('POST', '/upgrade', { inventoryId, targetSkinId });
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
  }
};
