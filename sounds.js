// Звуки через Web Audio API (без внешних файлов)

const SFX = {
  ctx: null,
  enabled: true,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  },

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  },

  // Короткий клик
  click() {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(800, t);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.05);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.07);
  },

  // Звук кручения барабана (петля тиканья)
  spinStart() {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    this._spinning = true;
    this._spinTick();
  },

  _spinTick() {
    if (!this._spinning || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = 120 + Math.random() * 40;
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.05);
    this._spinTimer = setTimeout(() => this._spinTick(), 70 + Math.random() * 30);
  },

  spinStop() {
    this._spinning = false;
    if (this._spinTimer) clearTimeout(this._spinTimer);
  },

  // Обычный выигрыш
  win(rarity) {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    this.spinStop();

    if (rarity === 'special' || rarity === 'covert') {
      this._rareWin();
    } else if (rarity === 'classified') {
      this._goodWin();
    } else {
      this._normalWin();
    }
  },

  _normalWin() {
    const t = this.ctx.currentTime;
    [523, 659, 784].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t + i * 0.08);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.25);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t + i * 0.08);
      o.stop(t + i * 0.08 + 0.3);
    });
  },

  _goodWin() {
    const t = this.ctx.currentTime;
    [392, 523, 659, 784, 1046].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t + i * 0.07);
      g.gain.linearRampToValueAtTime(0.14, t + i * 0.07 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.35);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.4);
    });
  },

  _rareWin() {
    const t = this.ctx.currentTime;
    // Восходящий блеск
    const o1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(200, t);
    o1.frequency.exponentialRampToValueAtTime(1200, t + 0.5);
    g1.gain.setValueAtTime(0.18, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o1.connect(g1);
    g1.connect(this.ctx.destination);
    o1.start(t);
    o1.stop(t + 0.85);

    // Аккорд
    [523, 659, 784, 1046].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t + 0.3 + i * 0.05);
      g.gain.linearRampToValueAtTime(0.15, t + 0.35 + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t + 0.3 + i * 0.05);
      o.stop(t + 1.3);
    });
  },

  // Продажа
  sell() {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(600, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.1);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.16);
  },

  // Ошибка
  error() {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(200, t);
    o.frequency.linearRampToValueAtTime(100, t + 0.2);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.26);
  }
};

// Разблокировка звука после первого тапа (требование браузеров)
document.addEventListener('touchstart', () => SFX.resume(), { once: true });
document.addEventListener('click', () => SFX.resume(), { once: true });
