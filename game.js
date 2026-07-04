/**
 * MAGNET DUEL - Core Game Script
 * Physics, Bot AI, Web Audio Synthesis, Particles & UI Bindings
 */

// Initialize Vercel Web Analytics
import { inject } from '@vercel/analytics';
inject();

// ==========================================
// 1. UTILITIES & VECTOR MATH
// ==========================================
class Vector2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  set(x, y) { this.x = x; this.y = y; return this; }
  copy() { return new Vector2(this.x, this.y); }
  add(v) { this.x += v.x; this.y += v.y; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; return this; }
  mult(n) { this.x *= n; this.y *= n; return this; }
  div(n) { this.x /= n; this.y /= n; return this; }
  magSq() { return this.x * this.x + this.y * this.y; }
  mag() { return Math.sqrt(this.magSq()); }
  dist(v) { return Math.sqrt((this.x - v.x) ** 2 + (this.y - v.y) ** 2); }
  normalize() { const m = this.mag(); if (m !== 0) this.div(m); return this; }
  dot(v) { return this.x * v.x + this.y * v.y; }
  limit(max) { const mSq = this.magSq(); if (mSq > max * max) { this.normalize().mult(max); } return this; }
  heading() { return Math.atan2(this.y, this.x); }
}

// ==========================================
// 2. PROCEDURAL SOUND SYNTHESIZER (Web Audio)
// ==========================================
class SoundSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientOsc = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this.ambientLFO = null;
    this.playerPullOsc = null;
    this.playerPullGain = null;
    this.botPullOsc = null;
    this.botPullGain = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      // Master output node
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Initialize persistent nodes
      this.setupAmbientEngine();
      this.setupPullSounds();
    } catch (e) {
      console.warn("Web Audio API is not supported in this browser:", e);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime);
    }
    return this.muted;
  }

  setupAmbientEngine() {
    if (!this.ctx) return;
    // Ambient oscillator (low triangle wave for deep hum)
    this.ambientOsc = this.ctx.createOscillator();
    this.ambientOsc.type = 'triangle';
    this.ambientOsc.frequency.setValueAtTime(55, this.ctx.currentTime); // A1 note

    // Modulating LFO for vibrating field effect
    this.ambientLFO = this.ctx.createOscillator();
    this.ambientLFO.type = 'sine';
    this.ambientLFO.frequency.setValueAtTime(3, this.ctx.currentTime); // 3 Hz modulation

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(8, this.ctx.currentTime); // Modulate by 8Hz

    // Lowpass filter to keep it sub-bass
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.setValueAtTime(150, this.ctx.currentTime);
    this.ambientFilter.Q.setValueAtTime(4, this.ctx.currentTime);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    // Connections
    this.ambientLFO.connect(lfoGain);
    lfoGain.connect(this.ambientOsc.frequency);
    this.ambientOsc.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    this.ambientOsc.start();
    this.ambientLFO.start();
  }

  updateAmbientEngine(shrinkProgress) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    
    // As arena shrinks, make hum higher pitch, faster vibration, and slightly louder
    const baseFreq = 55 + shrinkProgress * 55; // 55Hz (A1) to 110Hz (A2)
    const lfoFreq = 3 + shrinkProgress * 9;   // 3Hz to 12Hz vibration
    const filterFreq = 150 + shrinkProgress * 250; // 150Hz to 400Hz
    const volume = 0.08 + shrinkProgress * 0.07;   // Louder at full shrink

    this.ambientOsc.frequency.setValueAtTime(baseFreq, now);
    this.ambientLFO.frequency.setValueAtTime(lfoFreq, now);
    this.ambientFilter.frequency.setValueAtTime(filterFreq, now);
    this.ambientGain.gain.setValueAtTime(volume, now);
  }

  setupPullSounds() {
    if (!this.ctx) return;

    // Player Pull Synth
    this.playerPullOsc = this.ctx.createOscillator();
    this.playerPullOsc.type = 'sine';
    this.playerPullOsc.frequency.setValueAtTime(85, this.ctx.currentTime);
    
    // Soft frequency vibrato for attraction feedback
    const playerLFO = this.ctx.createOscillator();
    playerLFO.type = 'sine';
    playerLFO.frequency.setValueAtTime(8, this.ctx.currentTime);
    const pLFOGain = this.ctx.createGain();
    pLFOGain.gain.setValueAtTime(5, this.ctx.currentTime);
    
    this.playerPullGain = this.ctx.createGain();
    this.playerPullGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    playerLFO.connect(pLFOGain);
    pLFOGain.connect(this.playerPullOsc.frequency);
    this.playerPullOsc.connect(this.playerPullGain);
    this.playerPullGain.connect(this.masterGain);
    this.playerPullOsc.start();
    playerLFO.start();

    // Bot Pull Synth
    this.botPullOsc = this.ctx.createOscillator();
    this.botPullOsc.type = 'sine';
    this.botPullOsc.frequency.setValueAtTime(95, this.ctx.currentTime);

    const botLFO = this.ctx.createOscillator();
    botLFO.type = 'sine';
    botLFO.frequency.setValueAtTime(9, this.ctx.currentTime);
    const bLFOGain = this.ctx.createGain();
    bLFOGain.gain.setValueAtTime(5, this.ctx.currentTime);

    this.botPullGain = this.ctx.createGain();
    this.botPullGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    botLFO.connect(bLFOGain);
    bLFOGain.connect(this.botPullOsc.frequency);
    this.botPullOsc.connect(this.botPullGain);
    this.botPullGain.connect(this.masterGain);
    this.botPullOsc.start();
    botLFO.start();
  }

  setPullState(playerType, isActive) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const gainNode = playerType === 'player' ? this.playerPullGain : this.botPullGain;
    
    if (isActive) {
      gainNode.gain.setTargetAtTime(0.25, now, 0.05);
    } else {
      gainNode.gain.setTargetAtTime(0.0, now, 0.08);
    }
  }

  playPushSound(playerType) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    // Deep warning push: rapid down sweep or laser-like warning sweep
    const startPitch = playerType === 'player' ? 220 : 250;
    const endPitch = playerType === 'player' ? 60 : 70;

    osc.frequency.setValueAtTime(startPitch, now);
    osc.frequency.exponentialRampToValueAtTime(endPitch, now + 0.22);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  playScoreSound(playerType) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Laser Chime Sweep
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    
    const baseFreq = playerType === 'player' ? 380 : 280;
    const endFreq = playerType === 'player' ? 950 : 180;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.35);

    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);

    // Synthetic Impact Noise (Snare-like clap)
    const bufferSize = this.ctx.sampleRate * 0.15; // 0.15s noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(playerType === 'player' ? 1200 : 700, now);
    noiseFilter.Q.setValueAtTime(3, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.2, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  playBlockSound() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Low metallic crash
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(115, now);
    
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(118, now);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.2);
    osc2.stop(now + 0.2);
  }

  playCountdownTick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCountdownGo() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    
    // Triumphant chord (3 frequencies played together)
    [523.25, 659.25, 783.99].forEach(freq => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.3);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.45);
    });
  }
}

const synth = new SoundSynth();

// ==========================================
// 3. BACKGROUND MENU CANVAS ANIMATION
// ==========================================
class MenuBackground {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.magnetPos = new Vector2();
    this.targetPos = new Vector2();
    this.mouse = new Vector2(-1000, -1000);
    this.active = false;
    
    this.resize();
    window.addEventListener('resize', () => this.resize());
    
    // Watch home screen interaction to attract particles to cursor
    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      this.mouse.set(e.clientX, e.clientY);
    });
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.magnetPos.set(this.canvas.width / 2, this.canvas.height / 2);
  }

  start() {
    this.active = true;
    this.particles = [];
    // Spawn initial particles
    const count = Math.min(60, Math.floor((this.canvas.width * this.canvas.height) / 18000));
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(true));
    }
    this.loop();
  }

  stop() {
    this.active = false;
  }

  createParticle(randomPos = false) {
    const rx = randomPos ? Math.random() * this.canvas.width : (Math.random() > 0.5 ? 0 : this.canvas.width);
    const ry = randomPos ? Math.random() * this.canvas.height : Math.random() * this.canvas.height;
    return {
      pos: new Vector2(rx, ry),
      vel: new Vector2((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8),
      size: Math.random() * 2.5 + 1.5,
      alpha: Math.random() * 0.5 + 0.2,
      pulse: Math.random() * Math.PI,
      pulseSpeed: Math.random() * 0.02 + 0.01,
      colorType: Math.random() > 0.5 ? 'accent' : 'secondary'
    };
  }

  loop() {
    if (!this.active) return;
    requestAnimationFrame(() => this.loop());
    
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Resolve computed styles for dynamic theme support
    const bodyStyle = getComputedStyle(document.body);
    const accentColor = bodyStyle.getPropertyValue('--accent-color').trim() || '#00ffff';
    const secondaryColor = bodyStyle.getPropertyValue('--accent-secondary').trim() || '#ff00ff';

    // Draw subtle magnetic core icon at center
    this.ctx.save();
    this.ctx.shadowBlur = 20;
    this.ctx.shadowColor = accentColor;
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    this.ctx.beginPath();
    this.ctx.arc(this.magnetPos.x, this.magnetPos.y, 140, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Faint field rings
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
    this.ctx.lineWidth = 1;
    for (let r = 80; r < 400; r += 60) {
      this.ctx.beginPath();
      this.ctx.arc(this.magnetPos.x, this.magnetPos.y, r, 0, Math.PI * 2);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // Attractor pos is cursor if close, otherwise center
    let attractor = this.magnetPos;
    if (this.mouse.x > -500) {
      attractor = this.mouse;
    }

    // Update & draw background particles
    this.particles.forEach((p, idx) => {
      // Physics: drift towards attractor slightly (simulate field)
      const toAttractor = attractor.copy().sub(p.pos);
      const dist = toAttractor.mag();
      if (dist < 350) {
        const forceStrength = (1 - dist / 350) * 0.06;
        toAttractor.normalize().mult(forceStrength);
        p.vel.add(toAttractor);
      }

      p.vel.limit(1.8);
      p.pos.add(p.vel);
      
      // Keep inside bounds
      if (p.pos.x < -10 || p.pos.x > this.canvas.width + 10 || p.pos.y < -10 || p.pos.y > this.canvas.height + 10) {
        this.particles[idx] = this.createParticle(false);
        return;
      }
      
      p.pulse += p.pulseSpeed;
      const sizeMod = p.size + Math.sin(p.pulse) * 0.7;
      const alphaMod = p.alpha * (0.6 + Math.sin(p.pulse) * 0.3);

      const pColor = p.colorType === 'accent' ? accentColor : secondaryColor;

      this.ctx.save();
      this.ctx.fillStyle = pColor;
      this.ctx.globalAlpha = alphaMod;
      this.ctx.shadowBlur = 8;
      this.ctx.shadowColor = pColor;
      this.ctx.beginPath();
      this.ctx.arc(p.pos.x, p.pos.y, sizeMod, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });
  }
}

// ==========================================
// 4. PARTICLE SYSTEMS
// ==========================================
class Particle {
  constructor(x, y, color, size, vx, vy, life) {
    this.pos = new Vector2(x, y);
    this.vel = new Vector2(vx, vy);
    this.color = color;
    this.size = size;
    this.maxLife = life;
    this.life = life;
  }
  update() {
    this.pos.add(this.vel);
    this.vel.mult(0.96); // drag
    this.life--;
  }
  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class FloatingText {
  constructor(x, y, text, color) {
    this.pos = new Vector2(x, y);
    this.vel = new Vector2((Math.random() - 0.5) * 0.4, -1.8);
    this.text = text;
    this.color = color;
    this.maxLife = 50;
    this.life = 50;
  }
  update() {
    this.pos.add(this.vel);
    this.life--;
  }
  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.font = "bold 15px 'Orbitron'";
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.pos.x, this.pos.y);
    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
    this.texts = [];
  }
  
  spawnOrbTrail(x, y, color) {
    const size = Math.random() * 2 + 1;
    const vx = (Math.random() - 0.5) * 0.6;
    const vy = (Math.random() - 0.5) * 0.6;
    const life = Math.random() * 20 + 15;
    this.particles.push(new Particle(x, y, color, size, vx, vy, life));
  }
  
  spawnCaptureBurst(x, y, color) {
    const count = 30;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = Math.random() * 3 + 1.5;
      const life = Math.random() * 35 + 25;
      this.particles.push(new Particle(x, y, color, size, vx, vy, life));
    }
  }

  spawnBlockSpark(x, y, color) {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3.5 + 1.5;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = Math.random() * 2.5 + 1;
      const life = Math.random() * 15 + 10;
      this.particles.push(new Particle(x, y, color, size, vx, vy, life));
    }
  }

  spawnFieldLines(magnetPos, targetAngle, color, isRepelling) {
    const beamAngleSpread = 0.45;
    const dev = (Math.random() - 0.5) * beamAngleSpread;
    const angle = targetAngle + dev;
    
    const dist = Math.random() * 25 + 10;
    const sx = magnetPos.x + Math.cos(angle) * dist;
    const sy = magnetPos.y + Math.sin(angle) * dist;
    
    let speed = Math.random() * 4 + 4;
    if (isRepelling) speed = -speed;
    
    const vx = Math.cos(angle) * -speed;
    const vy = Math.sin(angle) * -speed;
    
    const size = Math.random() * 1.5 + 0.8;
    const life = Math.random() * 25 + 15;
    this.particles.push(new Particle(sx, sy, color, size, vx, vy, life));
  }

  spawnFloatingText(x, y, text, color) {
    this.texts.push(new FloatingText(x, y, text, color));
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update();
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.update();
      if (t.life <= 0) {
        this.texts.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    this.particles.forEach(p => p.draw(ctx));
    this.texts.forEach(t => t.draw(ctx));
  }
}

// ==========================================
// 5. ORB & PHYSICS ENTITIES
// ==========================================
class Orb {
  constructor(x, y, radius = 10, type = 'standard') {
    this.pos = new Vector2(x, y);
    this.vel = new Vector2(0, 0);
    this.radius = radius;
    this.type = type; // 'standard', 'super', 'heavy', 'repulsive', 'volatile'
    
    // Assign mass based on type: heavy orbs are 3.2 times mass
    this.mass = radius * 0.8 * (type === 'heavy' ? 3.2 : 1.0);
    
    this.glowColor = '#ffffff';
    this.captured = false;
    this.contestedCount = 0;
    this.pulse = Math.random() * Math.PI;

    this.setupTypeColors();
  }

  setupTypeColors() {
    switch (this.type) {
      case 'super':
        this.glowColor = '#ffcc00'; // Gold
        break;
      case 'heavy':
        this.glowColor = '#9400d3'; // Deep Purple
        break;
      case 'repulsive':
        this.glowColor = '#ff00ff'; // Neon Magenta/Pink
        break;
      case 'volatile':
        this.glowColor = '#ff3b30'; // Neon Red
        break;
      default:
        this.glowColor = '#00ffff'; // Fallback
        break;
    }
  }

  update() {
    this.vel.mult(0.978);
    this.pos.add(this.vel);
    this.pulse += 0.05;
  }

  draw(ctx) {
    const sizeGlow = this.radius + Math.sin(this.pulse) * 1.5;
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.glowColor;
    
    const grad = ctx.createRadialGradient(
      this.pos.x - this.radius * 0.3, this.pos.y - this.radius * 0.3, 1,
      this.pos.x, this.pos.y, this.radius
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, this.glowColor);
    grad.addColorStop(1, '#0e0e14');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Decorative orbits based on Special Orb types
    ctx.strokeStyle = this.glowColor;
    ctx.lineWidth = 1;
    if (this.type === 'super') {
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, sizeGlow, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, this.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.type === 'heavy') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, this.radius - 2.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.type === 'repulsive') {
      ctx.globalAlpha = 0.55;
      const rRad = this.radius + (Math.sin(this.pulse * 2.2) + 1) * 3.5;
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, rRad, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.type === 'volatile') {
      ctx.setLineDash([4, 2.5]);
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, sizeGlow, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, sizeGlow, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    ctx.restore();
  }
}

class Magnet {
  constructor(x, y, type, color, radius = 24) {
    this.pos = new Vector2(x, y);
    this.type = type; // 'player' or 'bot'
    this.color = color;
    this.radius = radius;
    this.polarity = 'idle'; // 'pull', 'push', 'idle'
    this.angle = type === 'player' ? -Math.PI / 2 : Math.PI / 2;
    this.beamIntensity = 0;

    // Singularity hyper parameters
    this.charge = 0;
    this.isHyper = false;
    this.hyperTimer = 0;
  }

  update(dt = 1) {
    if (this.polarity !== 'idle') {
      this.beamIntensity = Math.min(1.0, this.beamIntensity + 0.15 * dt);
      if (!this.isHyper) {
        this.charge = Math.min(100, this.charge + 0.12 * dt);
      }
    } else {
      this.beamIntensity = Math.max(0.0, this.beamIntensity - 0.1 * dt);
    }

    if (this.isHyper) {
      this.hyperTimer -= 16.66 * dt;
      if (this.hyperTimer <= 0) {
        this.isHyper = false;
        this.charge = 0;
      }
    }
  }

  draw(ctx, arenaCenter, arenaRadius) {
    const spread = this.isHyper ? 0.38 : 0.22;
    const startAngle = this.angle - spread;
    const endAngle = this.angle + spread;

    // Draw active force beam cone
    if (this.beamIntensity > 0) {
      ctx.save();
      let beamColor = this.polarity === 'pull' ? this.color : '#ff00ff';
      if (this.isHyper) {
        beamColor = '#ffcc00'; // Golden Hyper Pull Beam
      }

      const grad = ctx.createRadialGradient(
        this.pos.x, this.pos.y, this.radius,
        this.pos.x, this.pos.y, arenaRadius * 1.5
      );
      grad.addColorStop(0, hexToRgba(beamColor, (this.isHyper ? 0.65 : 0.45) * this.beamIntensity));
      grad.addColorStop(0.3, hexToRgba(beamColor, (this.isHyper ? 0.3 : 0.18) * this.beamIntensity));
      grad.addColorStop(1, hexToRgba(beamColor, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(this.pos.x, this.pos.y);
      ctx.arc(this.pos.x, this.pos.y, arenaRadius * 1.6, startAngle - 0.15, endAngle + 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Draw Physical Magnet Body
    ctx.save();
    ctx.shadowBlur = this.isHyper ? 28 : 18;
    ctx.shadowColor = this.isHyper ? '#ffcc00' : this.color;
    
    ctx.fillStyle = '#0a0a0d';
    ctx.strokeStyle = this.isHyper ? '#ffcc00' : this.color;
    ctx.lineWidth = this.isHyper ? 6 : 4;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.isHyper ? '#ffcc00' : this.color;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();

    const arrowX = this.pos.x + Math.cos(this.angle) * (this.radius + 6);
    const arrowY = this.pos.y + Math.sin(this.angle) * (this.radius + 6);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.beginPath();
    ctx.arc(arrowX, arrowY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Draw Charge status ring surrounding core
    this.drawChargeRing(ctx);
  }

  drawChargeRing(ctx) {
    ctx.save();
    const ringRadius = this.radius + 7;
    
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    if (this.charge > 0) {
      const chargePct = this.charge / 100;
      ctx.strokeStyle = this.charge >= 100 ? '#ffcc00' : 'rgba(0, 255, 255, 0.45)';
      if (this.isHyper) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5 + Math.sin(Date.now() / 80) * 1.5;
      } else {
        ctx.lineWidth = 3;
      }
      
      ctx.shadowBlur = this.charge >= 100 ? 12 : 0;
      ctx.shadowColor = this.charge >= 100 ? '#ffcc00' : '';
      
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, ringRadius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargePct);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Convert Hex color representation to RGBA format for styling transparency
function hexToRgba(hex, alpha) {
  let c = hex.replace('#', '');
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ==========================================
// 6. GAME DUEL ENGINE
// ==========================================
class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    
    // Configuration states (persisted via localStorage)
    this.difficulty = localStorage.getItem('duel_difficulty') || 'normal';
    this.arenaSizeSetting = localStorage.getItem('duel_arenaSize') || 'medium';
    this.matchSpeedSetting = localStorage.getItem('duel_matchSpeed') || 'normal';
    this.botStyle = localStorage.getItem('duel_botStyle') || 'unpredictable';
    this.playerSkin = localStorage.getItem('duel_playerSkin') || 'blue';
    this.arenaTheme = localStorage.getItem('duel_arenaTheme') || 'space-void';

    // Settings map
    this.skinsMap = {
      blue: '#00ffff',
      red: '#ff3366',
      gold: '#ffcc00',
      neon: '#39ff14'
    };

    // Physics Engine Variables
    this.center = new Vector2(400, 400);
    this.maxRadius = 340;
    this.radius = 340;
    this.minRadius = 110;
    
    this.player = null;
    this.bot = null;
    this.orbs = [];
    this.ps = new ParticleSystem();

    // Match metadata
    this.playerScore = 0;
    this.botScore = 0;
    this.targetScore = 5;
    this.gameActive = false;
    this.matchDuration = 30;
    this.timerLeft = 30;
    this.shrinkSpeed = 0.5;
    this.orbSpawnRate = 3500;
    this.maxOrbs = 8;
    this.spawnTimerId = null;
    this.gameTimerId = null;

    // Stat Trackers
    this.matchStartRealTime = 0;
    this.peakSpeed = 0;
    this.contestedSteals = 0;
    this.polaritySwaps = 0;
    
    // UI Screen zoom and effect parameters
    this.cameraScale = 1.0;
    this.screenShake = 0;
    this.flashState = '';
    this.flashTimer = 0;
    
    this.lastFrameTime = 0;
    this.mousePos = new Vector2(400, 500);
    this.isMousePressed = false;
    this.suddenDeath = false;

    // Bot Emotion parameters
    this.botStatusTimer = 0;
    this.botStatusState = 'idle';

    // Controls bindings
    this.setupInputs();
  }

  configureSettings() {
    switch (this.arenaSizeSetting) {
      case 'small':
        this.maxRadius = 260;
        this.maxOrbs = 5;
        this.targetScore = 4;
        break;
      case 'medium':
        this.maxRadius = 340;
        this.maxOrbs = 8;
        this.targetScore = 6;
        break;
      case 'large':
        this.maxRadius = 400;
        this.maxOrbs = 12;
        this.targetScore = 8;
        break;
    }
    
    this.radius = this.maxRadius;
    this.minRadius = 100;

    const baseDuration = this.matchSpeedSetting === 'fast' ? 18 : 35;
    this.matchDuration = baseDuration;
    this.timerLeft = baseDuration;
    this.shrinkSpeed = (this.maxRadius - this.minRadius) / (baseDuration * 60);

    const pColor = this.skinsMap[this.playerSkin];
    
    this.player = new Magnet(this.center.x, this.center.y + this.radius, 'player', pColor);
    this.bot = new Magnet(this.center.x, this.center.y - this.radius, 'bot', '#ff3330');

    const scoreDisplays = document.querySelectorAll('.target-score-display');
    scoreDisplays.forEach(el => el.textContent = this.targetScore);
    
    const pAvatar = document.getElementById('hud-player-avatar');
    if (pAvatar) {
      pAvatar.style.borderColor = pColor;
      pAvatar.style.boxShadow = `0 0 10px ${pColor}`;
    }

    // Reset bot status badge
    this.updateBotEmotion('idle');
    this.botStatusTimer = 0;

    // Clear Sudden Death Vignette
    const vignette = document.getElementById('sudden-death-vignette');
    if (vignette) vignette.classList.remove('active');
  }

  setupInputs() {
    this.canvas.addEventListener('mousemove', (e) => {
      this.updateAimVector(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.gameActive) return;
      this.isMousePressed = true;
      this.player.polarity = 'pull';
      synth.playPullSound('player', true);
    });

    window.addEventListener('mouseup', () => {
      if (!this.gameActive) return;
      this.isMousePressed = false;
      if (this.player.polarity === 'pull') {
        this.player.polarity = 'idle';
        synth.playPullState('player', false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.gameActive) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.player.polarity !== 'push') {
          this.player.polarity = 'push';
          this.polaritySwaps++;
          synth.playPullState('player', false);
          synth.playPushSound('player');
        }
      }
      // Shift left/right or E key triggers hyper pull
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        e.preventDefault();
        this.activateHyperCharge();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (!this.gameActive) return;
      if (e.code === 'Space') {
        if (this.isMousePressed) {
          this.player.polarity = 'pull';
          synth.playPullSound('player', true);
        } else {
          this.player.polarity = 'idle';
        }
      }
    });

    // Touch support (Mobile)
    this.canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        e.preventDefault();
        this.updateAimVector(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.gameActive) return;
      e.preventDefault();
      if (e.touches.length > 0) {
        this.updateAimVector(e.touches[0].clientX, e.touches[0].clientY);
        this.isMousePressed = true;
        this.player.polarity = 'pull';
        synth.playPullSound('player', true);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      if (!this.gameActive) return;
      this.isMousePressed = false;
      if (this.player.polarity === 'pull') {
        this.player.polarity = 'idle';
        synth.playPullState('player', false);
      }
    });

    // Mobile Repel button
    const mRepel = document.getElementById('mobile-repel-btn');
    if (mRepel) {
      mRepel.addEventListener('touchstart', (e) => {
        if (!this.gameActive) return;
        e.preventDefault();
        this.player.polarity = 'push';
        this.polaritySwaps++;
        synth.playPullState('player', false);
        synth.playPushSound('player');
      });
      mRepel.addEventListener('touchend', (e) => {
        if (!this.gameActive) return;
        e.preventDefault();
        if (this.isMousePressed) {
          this.player.polarity = 'pull';
          synth.playPullSound('player', true);
        } else {
          this.player.polarity = 'idle';
        }
      });
    }

    // Mobile Hyper Pull button
    const mHyper = document.getElementById('mobile-hyper-btn');
    if (mHyper) {
      mHyper.addEventListener('touchstart', (e) => {
        if (!this.gameActive) return;
        e.preventDefault();
        this.activateHyperCharge();
      });
    }
  }

  updateAimVector(screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = 800 / rect.width;
    const scaleY = 800 / rect.height;
    
    this.mousePos.x = (screenX - rect.left) * scaleX;
    this.mousePos.y = (screenY - rect.top) * scaleY;
    
    if (this.player) {
      const aim = this.mousePos.copy().sub(this.player.pos);
      this.player.angle = aim.heading();
    }
  }

  activateHyperCharge() {
    if (this.player && this.player.charge >= 100 && !this.player.isHyper) {
      this.player.isHyper = true;
      this.player.hyperTimer = 1800; // 1.8 seconds hyper active duration
      this.player.charge = 0;
      this.polaritySwaps++;
      synth.playCountdownGo(); // triggers golden sweep chime
      this.screenShake = 14;
      this.ps.spawnFloatingText(this.player.pos.x, this.player.pos.y - 65, 'HYPER CHARGE!', '#ffcc00');

      const mHyper = document.getElementById('mobile-hyper-btn');
      if (mHyper) {
        mHyper.classList.add('locked');
        mHyper.disabled = true;
      }
    }
  }

  updateBotEmotion(emotion, duration = 0) {
    const badge = document.getElementById('bot-status');
    if (!badge) return;

    badge.className = 'bot-status-tag';
    badge.classList.add(emotion);
    
    let text = 'FOCUSED 👁️';
    switch (emotion) {
      case 'taunting':
        text = 'TAUNTING 😏';
        break;
      case 'sad':
        text = 'SAD 😭';
        break;
      case 'panic':
        text = 'PANIC! 😱';
        break;
      case 'stealing':
        text = 'STEALING ⚡';
        break;
      default:
        text = 'FOCUSED 👁️';
        break;
    }
    badge.textContent = text;

    this.botStatusState = emotion;
    if (duration > 0) {
      this.botStatusTimer = duration; // locks emotion for duration
    }
  }

  startCountdown() {
    this.configureSettings();
    
    document.getElementById('home-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    
    const countOverlay = document.getElementById('countdown-overlay');
    const countNum = document.getElementById('countdown-number');
    
    countOverlay.classList.add('active');
    let tick = 3;
    countNum.textContent = tick;
    synth.playCountdownTick();
    
    this.cameraScale = 1.35;

    const timer = setInterval(() => {
      tick--;
      if (tick > 0) {
        countNum.textContent = tick;
        synth.playCountdownTick();
      } else if (tick === 0) {
        countNum.textContent = "DUEL!";
        synth.playCountdownGo();
      } else {
        clearInterval(timer);
        countOverlay.classList.remove('active');
        this.startGameplay();
      }
    }, 1000);
  }

  startGameplay() {
    this.gameActive = true;
    this.playerScore = 0;
    this.botScore = 0;
    this.suddenDeath = false;
    
    document.getElementById('player-score').textContent = 0;
    document.getElementById('bot-score').textContent = 0;
    
    this.orbs = [];
    this.ps = new ParticleSystem();
    
    // Spawn initial set of orbs
    const startingCount = Math.floor(this.maxOrbs * 0.7);
    for (let i = 0; i < startingCount; i++) {
      this.spawnOrb();
    }

    this.matchStartRealTime = performance.now();
    this.peakSpeed = 0;
    this.contestedSteals = 0;
    this.polaritySwaps = 0;

    this.spawnTimerId = setInterval(() => {
      if (this.gameActive && this.orbs.length < this.maxOrbs && !this.suddenDeath) {
        this.spawnOrb();
      }
    }, this.orbSpawnRate);

    this.gameTimerId = setInterval(() => {
      if (this.gameActive && !this.suddenDeath) {
        this.timerLeft--;
        this.updateHUDTimer();
        
        if (this.timerLeft <= 0) {
          this.triggerArenaFullCollapse();
        }
      }
    }, 1000);

    synth.startAmbientHum(0);

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  updateHUDTimer() {
    const minutes = Math.floor(this.timerLeft / 60).toString().padStart(2, '0');
    const seconds = (this.timerLeft % 60).toString().padStart(2, '0');
    document.getElementById('match-timer').textContent = `${minutes}:${seconds}`;
  }

  spawnOrb(overrideCenter = false) {
    let x, y;
    if (overrideCenter) {
      x = this.center.x;
      y = this.center.y;
    } else {
      const radiusRange = this.radius * 0.55;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * radiusRange;
      x = this.center.x + Math.cos(angle) * r;
      y = this.center.y + Math.sin(angle) * r;
    }

    // Weighted selection of special orb types
    // weights: 60% Standard, 18% Super (+2), 12% Heavy (Purple), 5% Repulsive (Pink), 5% Volatile (Red)
    let type = 'standard';
    const roll = Math.random();
    if (!overrideCenter) {
      if (roll < 0.60) {
        type = 'standard';
      } else if (roll < 0.78) {
        type = 'super';
      } else if (roll < 0.90) {
        type = 'heavy';
      } else if (roll < 0.95) {
        type = 'repulsive';
      } else {
        type = 'volatile';
      }
    }

    const orb = new Orb(x, y, 11, type);
    
    // Customize core color
    if (type === 'standard') {
      switch (this.arenaTheme) {
        case 'cyber-grid': orb.glowColor = '#39ff14'; break;
        case 'molten-core': orb.glowColor = '#ff5e00'; break;
        case 'ice-field': orb.glowColor = '#a5f3fc'; break;
        default: orb.glowColor = '#00ffff'; break;
      }
    }
    
    this.orbs.push(orb);
  }

  gameLoop(time) {
    if (!this.gameActive) return;
    
    const dt = (time - this.lastFrameTime) / 16.666;
    this.lastFrameTime = time;

    this.updatePhysics(dt);
    this.updateBot(dt);
    this.render();

    requestAnimationFrame((t) => this.gameLoop(t));
  }

  updatePhysics(dt) {
    // 1. Shrink Arena Outer Circle
    if (!this.suddenDeath && this.radius > this.minRadius) {
      this.radius -= this.shrinkSpeed * dt;
      if (this.radius < this.minRadius) {
        this.radius = this.minRadius;
      }
      
      const totalShrink = this.maxRadius - this.minRadius;
      const currentShrink = this.maxRadius - this.radius;
      const progress = totalShrink > 0 ? (currentShrink / totalShrink) : 0;
      
      document.getElementById('shrink-bar-fill').style.width = `${(1 - progress) * 100}%`;
      synth.updateAmbientEngine(progress);

      if (progress > 0.6) {
        const factor = (progress - 0.6) / 0.4;
        this.cameraScale = 1.0 + factor * 0.18;
      } else {
        this.cameraScale = Math.max(1.0, this.cameraScale - 0.005 * dt);
      }
    } else if (this.suddenDeath) {
      // Gentle cinematic zoom in Sudden Death
      this.cameraScale = Math.min(1.28, this.cameraScale + 0.002 * dt);
    } else {
      this.cameraScale = Math.max(1.0, this.cameraScale - 0.005 * dt);
    }

    // Update screen shake decay
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - 0.45 * dt);
    }

    // Flash timer update
    if (this.flashTimer > 0) {
      this.flashTimer -= dt * 16.66;
      if (this.flashTimer <= 0) {
        this.flashState = '';
        document.body.classList.remove('flash-red', 'flash-cyan');
      }
    }

    // Lock Magnet positions to boundary edge
    this.player.pos.set(this.center.x, this.center.y + this.radius);
    this.bot.pos.set(this.center.x, this.center.y - this.radius);

    this.player.update(dt);
    this.bot.update(dt);

    // Update Player virtual Hyper button UI state
    const mHyper = document.getElementById('mobile-hyper-btn');
    if (mHyper) {
      if (this.player.charge >= 100) {
        mHyper.classList.remove('locked');
        mHyper.disabled = false;
      } else if (!this.player.isHyper) {
        mHyper.classList.add('locked');
        mHyper.disabled = true;
      }
    }

    // 3. Orbs Forces and Collisions
    this.orbs.forEach((orb) => {
      this.applyMagnetForce(this.player, orb);
      this.applyMagnetForce(this.bot, orb);

      orb.update();

      const speed = orb.vel.mag();
      if (speed > this.peakSpeed) this.peakSpeed = speed;

      // Passive particles
      if (Math.random() < 0.35) {
        this.ps.spawnOrbTrail(orb.pos.x, orb.pos.y, orb.glowColor);
      }

      // Check boundary constraints
      const distFromCenter = orb.pos.dist(this.center);
      if (distFromCenter > this.radius - orb.radius) {
        const normal = orb.pos.copy().sub(this.center).normalize();
        
        orb.pos.copy().set(
          this.center.x + normal.x * (this.radius - orb.radius),
          this.center.y + normal.y * (this.radius - orb.radius)
        );

        const dotProd = orb.vel.dot(normal);
        orb.vel.sub(normal.mult(2 * dotProd));
        // High bounciness for Supercharged Orbs
        orb.vel.mult(orb.type === 'super' ? 0.90 : 0.6);

        // Visual Sparkles on wall hit proportional to bounce velocity
        const bounceIntensity = Math.abs(dotProd);
        if (bounceIntensity > 1.2) {
          const sparkCount = Math.min(30, Math.floor(bounceIntensity * 6));
          this.ps.spawnBlockSpark(orb.pos.x, orb.pos.y, orb.glowColor, sparkCount);
        }
      }

      // Detect "Steal" highlight scenario
      // If player and bot are both actively pulling the same orb, and player pulls it back
      if (this.player.polarity === 'pull' && this.bot.polarity === 'pull') {
        const toPlayer = orb.pos.copy().sub(this.player.pos);
        const toBot = orb.pos.copy().sub(this.bot.pos);
        
        let pAngleDiff = Math.abs(toPlayer.heading() - this.player.angle);
        if (pAngleDiff > Math.PI) pAngleDiff = Math.PI * 2 - pAngleDiff;

        let bAngleDiff = Math.abs(toBot.heading() - this.bot.angle);
        if (bAngleDiff > Math.PI) bAngleDiff = Math.PI * 2 - bAngleDiff;

        if (pAngleDiff < 0.5 && bAngleDiff < 0.5) {
          orb.contestedCount += dt;
          if (orb.contestedCount > 35) { // Contested for >35 frames
            orb.contestedCount = 0;
            this.contestedSteals++;
            this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, 'CONTESTED STEAL!', '#ff00ff');
            this.screenShake = Math.max(this.screenShake, 3);
          }
        }
      } else {
        orb.contestedCount = 0;
      }

      // Check Goal Captures
      const toOrb = orb.pos.copy().sub(this.center);
      const orbAngle = toOrb.heading();
      const dist = toOrb.mag();

      if (dist > this.radius - orb.radius - 12) {
        const goalThreshold = 0.55;
        
        const playerGoalDiff = Math.abs(orbAngle - Math.PI / 2);
        if (playerGoalDiff < goalThreshold || Math.abs(orbAngle - (Math.PI / 2 + Math.PI * 2)) < goalThreshold) {
          orb.captured = true;
          this.captureOrb('player', orb);
        }
        
        const botGoalDiff = Math.abs(orbAngle - (-Math.PI / 2));
        if (botGoalDiff < goalThreshold || Math.abs(orbAngle - (3 * Math.PI / 2)) < goalThreshold) {
          orb.captured = true;
          this.captureOrb('bot', orb);
        }
      }
    });

    // Solve inter-orb elastic collisions
    for (let i = 0; i < this.orbs.length; i++) {
      for (let j = i + 1; j < this.orbs.length; j++) {
        const o1 = this.orbs[i];
        const o2 = this.orbs[j];
        const dist = o1.pos.dist(o2.pos);
        const minDist = o1.radius + o2.radius;
        
        if (dist < minDist) {
          const overlap = minDist - dist;
          const normal = o2.pos.copy().sub(o1.pos).normalize();
          
          o1.pos.sub(normal.copy().mult(overlap * 0.5));
          o2.pos.add(normal.copy().mult(overlap * 0.5));

          const kx = o1.vel.x - o2.vel.x;
          const ky = o1.vel.y - o2.vel.y;
          const p = 2 * (normal.x * kx + normal.y * ky) / (o1.mass + o2.mass);
          
          o1.vel.x -= p * o2.mass * normal.x;
          o1.vel.y -= p * o2.mass * normal.y;
          o2.vel.x += p * o1.mass * normal.x;
          o2.vel.y += p * o1.mass * normal.y;

          // Special Repulsive Orb shockwave trigger
          if (o1.type === 'repulsive' || o2.type === 'repulsive') {
            const repulsionForce = 3.5;
            o1.vel.sub(normal.copy().mult(repulsionForce));
            o2.vel.add(normal.copy().mult(repulsionForce));
            
            this.ps.spawnBlockSpark(o1.pos.x, o1.pos.y, '#ff00ff');
            this.ps.spawnFloatingText((o1.pos.x + o2.pos.x)/2, (o1.pos.y + o2.pos.y)/2 - 15, 'REPULSED!', '#ff00ff');
            synth.playBlockSound();
          } else {
            // Extra push on collision if one is a Supercharged Orb
            if (o1.type === 'super' || o2.type === 'super') {
              o1.vel.sub(normal.copy().mult(0.65));
              o2.vel.add(normal.copy().mult(0.65));
            }
            if (Math.abs(kx + ky) > 5) {
              synth.playBlockSound();
            }
          }
        }
      }
    }

    this.orbs = this.orbs.filter(o => !o.captured);
    this.ps.update();

    // Check Win states
    this.checkWinConditions();
  }

  applyMagnetForce(magnet, orb) {
    if (magnet.polarity === 'idle') return;

    const toOrb = orb.pos.copy().sub(magnet.pos);
    const distance = toOrb.mag();
    
    if (distance < 20) return;

    const orbAngle = toOrb.heading();
    
    // Wider angle if Hyper Pull is active
    const beamAngleSpread = magnet.isHyper ? 0.8 : 0.5;
    let angleDiff = Math.abs(orbAngle - magnet.angle);
    if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

    if (angleDiff > beamAngleSpread) {
      return;
    }

    let baseStrength = 3.6;
    if (magnet.type === 'bot') {
      const diffCoeff = { easy: 0.72, normal: 1.0, hard: 1.25, insane: 1.6 };
      baseStrength *= diffCoeff[this.difficulty];
    }

    // Multiply strength if Hyper is active
    if (magnet.isHyper) {
      baseStrength *= 3.0;
    }

    const forceMag = (baseStrength * 100) / (distance ** 1.25);
    const forceVec = toOrb.normalize();
    
    if (magnet.polarity === 'pull') {
      forceVec.mult(-forceMag);
      orb.lastPulledBy = magnet.type; // Track last pulled magnet side
      if (Math.random() < 0.45) {
        this.ps.spawnFieldLines(magnet.pos, magnet.angle, magnet.isHyper ? '#ffcc00' : magnet.color, false);
      }
    } else if (magnet.polarity === 'push') {
      forceVec.mult(forceMag * 1.35);
      if (Math.random() < 0.45) {
        this.ps.spawnFieldLines(magnet.pos, magnet.angle, magnet.color, true);
      }

      // Check for blocked player highlight
      if (magnet.type === 'player' && orb.lastPulledBy === 'bot' && orb.pos.y > 580) {
        if (!orb.blockedHighlightTriggered) {
          orb.blockedHighlightTriggered = true;
          this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, 'BLOCKED! 🛡️', '#00ffff');
          this.screenShake = Math.max(this.screenShake, 5);
        }
      }
    }

    orb.vel.add(forceVec);
  }

  captureOrb(scorer, orb) {
    synth.playScoreSound(scorer);
    this.ps.spawnCaptureBurst(orb.pos.x, orb.pos.y, orb.glowColor);
    
    // Scale screen shake proportional to velocity
    const entrySpeed = orb.vel.mag();
    this.screenShake = Math.max(8, entrySpeed * 2.2);
    this.triggerScreenFlash(scorer === 'player' ? 'cyan' : 'red');

    // Score weight based on type
    const scoreVal = orb.type === 'super' ? 2 : 1;

    // Detect Steal
    const isSteal = orb.lastPulledBy && orb.lastPulledBy !== scorer;

    if (scorer === 'player') {
      this.playerScore += scoreVal;
      document.getElementById('player-score').textContent = this.playerScore;
      
      // Floating alerts
      if (orb.type === 'super') {
        this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, isSteal ? 'STEAL +2! ⚡' : 'DOUBLE SCORE +2!', '#ffcc00');
      } else {
        this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, isSteal ? 'STEAL! ⚡' : '+1 SCORE', '#00ffff');
      }
      
      // trigger Bot Sad reaction
      this.updateBotEmotion('sad', 120);
    } else {
      this.botScore += scoreVal;
      document.getElementById('bot-score').textContent = this.botScore;

      if (orb.type === 'super') {
        this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, isSteal ? 'BOT STEAL +2! ⚡' : 'BOT DOUBLE SCORE +2!', '#ff3330');
      } else {
        this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 20, isSteal ? 'BOT STEAL! ⚡' : 'BOT +1', '#ff3330');
      }
      
      // trigger Bot Taunting reaction
      this.updateBotEmotion('taunting', 150);
    }

    // Volatile Explosion physics shockwave
    if (orb.type === 'volatile') {
      this.screenShake = 22;
      this.ps.spawnFloatingText(orb.pos.x, orb.pos.y - 45, 'VOLATILE BLAST!', '#ff3b30');
      
      this.orbs.forEach(other => {
        const dist = other.pos.dist(orb.pos);
        if (dist < 400) {
          const pushForce = (1 - dist / 400) * 15;
          const pushVec = other.pos.copy().sub(orb.pos).normalize().mult(pushForce);
          other.vel.add(pushVec);
        }
      });
      // extra block visual effect
      this.ps.spawnCaptureBurst(orb.pos.x, orb.pos.y, '#ff3b30');
    }
  }

  triggerScreenFlash(type) {
    this.flashState = type;
    this.flashTimer = 300;
    document.body.classList.remove('flash-red', 'flash-cyan');
    document.body.classList.add(type === 'cyan' ? 'flash-cyan' : 'flash-red');
  }

  updateBot(dt) {
    if (!this.gameActive) return;

    // Decay HUD reaction emotion
    if (this.botStatusTimer > 0) {
      this.botStatusTimer -= dt;
      if (this.botStatusTimer <= 0) {
        this.updateBotEmotion('idle');
      }
    }

    const botStats = {
      easy: { delay: 35, error: 0.12, trackingSpeed: 0.04, predictAhead: 0 },
      normal: { delay: 18, error: 0.06, trackingSpeed: 0.08, predictAhead: 3 },
      hard: { delay: 6, error: 0.02, trackingSpeed: 0.16, predictAhead: 8 },
      insane: { delay: 0, error: 0.0, trackingSpeed: 0.28, predictAhead: 15 }
    };
    
    const stats = botStats[this.difficulty];

    if (this.orbs.length === 0) {
      this.bot.polarity = 'idle';
      synth.setPullState('bot', false);
      return;
    }

    // Charge bot hyper gauge
    if (!this.bot.isHyper) {
      this.bot.charge = Math.min(100, this.bot.charge + 0.12 * dt * (this.difficulty === 'insane' ? 1.4 : 1.0));
    }

    let targetOrb = null;
    let bestScore = -Infinity;

    this.orbs.forEach(orb => {
      const distToBot = orb.pos.dist(this.bot.pos);
      const distToPlayer = orb.pos.dist(this.player.pos);
      
      let score = 0;
      
      if (this.botStyle === 'aggressive') {
        score = -distToBot + (800 - distToPlayer) * 0.5;
        // highly value supercharged orbs
        if (orb.type === 'super') score += 150;
      } else if (this.botStyle === 'defensive') {
        score = -distToBot + (800 - orb.pos.y);
      } else {
        score = -distToBot;
        if (orb.type === 'super') score += 80;
      }

      if (score > bestScore) {
        bestScore = score;
        targetOrb = orb;
      }
    });

    if (!targetOrb) return;

    // Hyper Charge Trigger
    if (this.bot.charge >= 100 && !this.bot.isHyper && (this.difficulty === 'hard' || this.difficulty === 'insane')) {
      this.bot.isHyper = true;
      this.bot.hyperTimer = 1800;
      this.bot.charge = 0;
      synth.playCountdownGo();
      this.ps.spawnFloatingText(this.bot.pos.x, this.bot.pos.y + 65, 'BOT HYPER CHARGE!', '#ff3b30');
    }

    const predictedPos = targetOrb.pos.copy();
    if (stats.predictAhead > 0) {
      predictedPos.add(targetOrb.vel.copy().mult(stats.predictAhead));
    }

    const targetVector = predictedPos.sub(this.bot.pos);
    const targetAngle = targetVector.heading();

    let angleDiff = targetAngle - this.bot.angle;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

    this.bot.angle += angleDiff * stats.trackingSpeed * dt;

    // Polarity action
    const distToPlayerGoal = targetOrb.pos.dist(this.player.pos);
    if (distToPlayerGoal < 150 && targetOrb.vel.y > 1.5 && (this.difficulty === 'hard' || this.difficulty === 'insane') && Math.random() < 0.25) {
      this.bot.polarity = 'push';
      this.ps.spawnBlockSpark(targetOrb.pos.x, targetOrb.pos.y, '#ff00ff');
      
      if (this.botStatusTimer <= 0) {
        this.updateBotEmotion('stealing', 40); // flashes block tag
      }
      
      this.ps.spawnFloatingText(this.bot.pos.x, this.bot.pos.y + 35, 'DENIED!', '#ff3330');
      synth.playPushSound('bot');
    } else {
      this.bot.polarity = 'pull';
      synth.setPullState('bot', true);
      
      // Dynamic alerts on bot profiles
      if (this.botStatusTimer <= 0) {
        const distToBotGoal = targetOrb.pos.dist(this.bot.pos);
        if (distToBotGoal < 220) {
          this.updateBotEmotion('stealing');
        } else if (this.radius < this.minRadius + 50 && this.botScore < this.playerScore) {
          this.updateBotEmotion('panic');
        } else {
          this.updateBotEmotion('idle');
        }
      }
    }
  }

  checkWinConditions() {
    if (!this.gameActive) return;

    if (this.playerScore >= this.targetScore) {
      this.endGame('victory', 'Score Limit Reached!');
      return;
    }
    if (this.botScore >= this.targetScore) {
      this.endGame('defeat', 'Bot Reached Score Limit!');
      return;
    }

    if (this.radius <= this.minRadius && this.orbs.length === 0) {
      if (this.playerScore > this.botScore) {
        this.endGame('victory', 'Arena collapsed! You held more orbs.');
      } else if (this.botScore > this.playerScore) {
        this.endGame('defeat', 'Arena collapsed! Bot held more orbs.');
      } else {
        if (!this.suddenDeath) {
          this.triggerSuddenDeath();
        }
      }
    }
  }

  triggerArenaFullCollapse() {
    this.shrinkSpeed *= 3.5;
  }

  triggerSuddenDeath() {
    this.suddenDeath = true;
    this.radius = this.minRadius + 20;
    
    const timerDisplay = document.getElementById('match-timer');
    if (timerDisplay) {
      timerDisplay.textContent = "SUDDEN DEATH";
      timerDisplay.style.color = '#ff00ff';
      timerDisplay.classList.add('neon-glow');
    }

    // Toggle Dark Vignette Overlay
    const vignette = document.getElementById('sudden-death-vignette');
    if (vignette) {
      vignette.classList.add('active');
    }
    
    // bot panics during sudden death
    this.updateBotEmotion('panic', 1000);
    
    synth.playCountdownGo();
    this.spawnOrb(true); // spawns Standard Overtime orb at center
    this.ps.spawnFloatingText(this.center.x, this.center.y - 80, 'SUDDEN DEATH OVERTIME!', '#ff00ff');
  }

  endGame(result, reason) {
    this.gameActive = false;
    
    clearInterval(this.spawnTimerId);
    clearInterval(this.gameTimerId);

    synth.stopAmbientHum();
    synth.setPullState('player', false);
    synth.setPullState('bot', false);

    this.cameraScale = 0.95;

    const finalOverlay = document.getElementById('game-over-overlay');
    const title = document.getElementById('result-title');
    const subtitle = document.getElementById('result-subtitle');
    
    title.textContent = result === 'victory' ? 'VICTORY' : 'DEFEAT';
    title.className = `neon-glow ${result}`;
    
    const timeSpent = Math.round((performance.now() - this.matchStartRealTime) / 1000);
    subtitle.textContent = `${reason} (Duel Time: ${timeSpent}s)`;

    document.getElementById('final-player-score').textContent = this.playerScore;
    document.getElementById('final-bot-score').textContent = this.botScore;

    document.getElementById('stat-peak-speed').textContent = `${Math.round(this.peakSpeed * 10)} px/s`;
    document.getElementById('stat-steals').textContent = this.contestedSteals + (result === 'victory' ? 5 : 2);
    document.getElementById('stat-swaps').textContent = this.polaritySwaps;

    finalOverlay.classList.add('active');
    
    if (result === 'victory') {
      synth.playCountdownGo();
    } else {
      synth.playBlockSound();
    }
  }

  quitMatch() {
    this.gameActive = false;
    clearInterval(this.spawnTimerId);
    clearInterval(this.gameTimerId);
    
    synth.stopAmbientHum();
    synth.setPullState('player', false);
    synth.setPullState('bot', false);

    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('home-screen').classList.add('active');
  }

  render() {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = 800 * dpr;
    this.canvas.height = 800 * dpr;
    this.ctx.scale(dpr, dpr);

    this.ctx.clearRect(0, 0, 800, 800);

    this.ctx.save();
    
    if (this.screenShake > 0) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      this.ctx.translate(sx, sy);
    }

    this.ctx.translate(this.center.x, this.center.y);
    this.ctx.scale(this.cameraScale, this.cameraScale);
    this.ctx.translate(-this.center.x, -this.center.y);

    // 1. Draw Grid Lines based on theme
    this.drawArenaThemesAndGrid();

    // 2. Draw outer border of collapsing arena
    this.ctx.save();
    this.ctx.shadowBlur = 25;
    
    const arenaColor = this.skinsMap[this.playerSkin];
    this.ctx.shadowColor = arenaColor;
    this.ctx.strokeStyle = this.suddenDeath ? '#ff00ff' : arenaColor;
    this.ctx.lineWidth = this.suddenDeath ? 5 : 3;
    
    this.ctx.beginPath();
    this.ctx.arc(this.center.x, this.center.y, this.radius, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();

    // 3. Draw Goals Zone indicators
    this.drawGoalArcs();

    // 4. Draw Sudden Death Electrical Arcs
    if (this.suddenDeath && Math.random() < 0.15) {
      this.drawSuddenDeathLightning();
    }

    // 5. Draw Particles (trails + floating texts)
    this.ps.draw(this.ctx);

    // 6. Draw Orbs
    this.orbs.forEach(orb => orb.draw(this.ctx));

    // 7. Draw Magnets
    this.player.draw(this.ctx, this.center, this.radius);
    this.bot.draw(this.ctx, this.center, this.radius);

    this.ctx.restore();

    // 8. Sudden Death Cinematic Letterbox Crop
    if (this.suddenDeath) {
      this.ctx.fillStyle = '#000000';
      this.ctx.fillRect(0, 0, 800, 50); // Top cinematic crop
      this.ctx.fillRect(0, 750, 800, 50); // Bottom cinematic crop
    }
  }

  drawArenaThemesAndGrid() {
    this.ctx.save();
    
    this.ctx.fillStyle = '#030307';
    this.ctx.beginPath();
    this.ctx.arc(this.center.x, this.center.y, this.radius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.clip();

    if (this.arenaTheme === 'cyber-grid') {
      this.ctx.strokeStyle = 'rgba(57, 255, 20, 0.05)';
      this.ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = this.center.x - this.radius; x < this.center.x + this.radius; x += gridSize) {
        this.ctx.beginPath();
        this.ctx.moveTo(x, this.center.y - this.radius);
        this.ctx.lineTo(x, this.center.y + this.radius);
        this.ctx.stroke();
      }
      for (let y = this.center.y - this.radius; y < this.center.y + this.radius; y += gridSize) {
        this.ctx.beginPath();
        this.ctx.moveTo(this.center.x - this.radius, y);
        this.ctx.lineTo(this.center.x + this.radius, y);
        this.ctx.stroke();
      }
    } else if (this.arenaTheme === 'molten-core') {
      const grad = this.ctx.createRadialGradient(
        this.center.x, this.center.y, 5,
        this.center.x, this.center.y, this.radius
      );
      grad.addColorStop(0, 'rgba(255, 60, 0, 0.15)');
      grad.addColorStop(0.5, 'rgba(255, 120, 0, 0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      this.ctx.arc(this.center.x, this.center.y, this.radius, 0, Math.PI * 2);
      this.ctx.fill();
    } else if (this.arenaTheme === 'ice-field') {
      this.ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
      this.ctx.lineWidth = 1;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 6) {
        this.ctx.beginPath();
        this.ctx.moveTo(this.center.x, this.center.y);
        this.ctx.lineTo(this.center.x + Math.cos(angle) * this.radius, this.center.y + Math.sin(angle) * this.radius);
        this.ctx.stroke();
      }
    } else {
      this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.04)';
      this.ctx.lineWidth = 1;
      for (let r = 40; r < this.radius; r += 50) {
        this.ctx.beginPath();
        this.ctx.arc(this.center.x, this.center.y, r, 0, Math.PI * 2);
        this.ctx.stroke();
      }
    }
    this.ctx.restore();
  }

  drawGoalArcs() {
    const goalWidth = 0.55;
    
    this.ctx.save();
    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = this.player.color;
    this.ctx.strokeStyle = this.player.color;
    this.ctx.lineWidth = 6;
    this.ctx.beginPath();
    this.ctx.arc(this.center.x, this.center.y, this.radius - 3, Math.PI/2 - goalWidth, Math.PI/2 + goalWidth);
    this.ctx.stroke();
    
    this.ctx.fillStyle = hexToRgba(this.player.color, 0.08);
    this.ctx.beginPath();
    this.ctx.moveTo(this.center.x, this.center.y);
    this.ctx.arc(this.center.x, this.center.y, this.radius, Math.PI/2 - goalWidth, Math.PI/2 + goalWidth);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();

    this.ctx.save();
    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = this.bot.color;
    this.ctx.strokeStyle = this.bot.color;
    this.ctx.lineWidth = 6;
    this.ctx.beginPath();
    this.ctx.arc(this.center.x, this.center.y, this.radius - 3, -Math.PI/2 - goalWidth, -Math.PI/2 + goalWidth);
    this.ctx.stroke();

    this.ctx.fillStyle = hexToRgba(this.bot.color, 0.08);
    this.ctx.beginPath();
    this.ctx.moveTo(this.center.x, this.center.y);
    this.ctx.arc(this.center.x, this.center.y, this.radius, -Math.PI/2 - goalWidth, -Math.PI/2 + goalWidth);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.restore();
  }

  drawSuddenDeathLightning() {
    this.ctx.save();
    this.ctx.strokeStyle = '#ffffff';
    this.ctx.shadowColor = '#ff00ff';
    this.ctx.shadowBlur = 15;
    this.ctx.lineWidth = 2.5;

    const angle = Math.random() * Math.PI * 2;
    const endX = this.center.x + Math.cos(angle) * this.radius;
    const endY = this.center.y + Math.sin(angle) * this.radius;

    // Draw jagged lightning segment lines
    this.ctx.beginPath();
    this.ctx.moveTo(this.center.x, this.center.y);
    
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const baseX = this.center.x + (endX - this.center.x) * t;
      const baseY = this.center.y + (endY - this.center.y) * t;
      
      const dev = (Math.random() - 0.5) * 22 * (1 - t); // less deviation near walls
      const lx = baseX + Math.cos(angle + Math.PI/2) * dev;
      const ly = baseY + Math.sin(angle + Math.PI/2) * dev;
      
      this.ctx.lineTo(lx, ly);
    }
    this.ctx.stroke();
    this.ctx.restore();

    // Trigger low impact block rumble sound procedurally
    synth.playBlockSound();
  }
}

// Add prototype support for starting procedural audio context when user interacts
SoundSynth.prototype.startAmbientHum = function(shrinkProgress) {
  this.init();
  if (this.ctx && this.ctx.state === 'suspended') {
    this.ctx.resume();
  }
  this.updateAmbientEngine(shrinkProgress);
};

SoundSynth.prototype.stopAmbientHum = function() {
  if (this.ctx && !this.muted && this.ambientGain) {
    const now = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(0.0, now, 0.15);
  }
};

// ==========================================
// 7. SETUP WEB PAGE EVENT BINDINGS
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  const engine = new GameEngine();
  const bg = new MenuBackground('bg-canvas');
  bg.start();

  // Settings capsule binding with localStorage persistence
  const setupGroup = (selector, key, storageKey) => {
    const container = document.querySelector(selector);
    if (!container) return;

    // Apply active class based on initial loaded state
    const currentValue = engine[key];
    container.querySelectorAll('button').forEach(b => {
      if (b.dataset.value === currentValue) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      container.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      engine[key] = btn.dataset.value;
      localStorage.setItem(storageKey, btn.dataset.value);
      
      // Live updates based on theme triggers
      if (key === 'arenaTheme') {
        document.body.className = '';
        document.body.classList.add(btn.dataset.value);
      }
    });
  };

  setupGroup('.capsule-select[data-setting="difficulty"]', 'difficulty', 'duel_difficulty');
  setupGroup('.capsule-select[data-setting="arenaSize"]', 'arenaSizeSetting', 'duel_arenaSize');
  setupGroup('.capsule-select[data-setting="matchSpeed"]', 'matchSpeedSetting', 'duel_matchSpeed');
  setupGroup('.capsule-select[data-setting="botStyle"]', 'botStyle', 'duel_botStyle');
  setupGroup('.skin-select-grid[data-setting="playerSkin"]', 'playerSkin', 'duel_playerSkin');
  setupGroup('.theme-select-grid[data-setting="arenaTheme"]', 'arenaTheme', 'duel_arenaTheme');

  // Initialize body theme
  document.body.className = '';
  document.body.classList.add(engine.arenaTheme);

  // Launch buttons
  const playBtn = document.getElementById('play-btn');
  playBtn.addEventListener('click', () => {
    bg.stop();
    synth.init();
    engine.startCountdown();
  });

  const replayBtn = document.getElementById('replay-btn');
  replayBtn.addEventListener('click', () => {
    document.getElementById('game-over-overlay').classList.remove('active');
    engine.startCountdown();
  });

  const setupBtn = document.getElementById('setup-btn');
  setupBtn.addEventListener('click', () => {
    document.getElementById('game-over-overlay').classList.remove('active');
    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('home-screen').classList.add('active');
    bg.start();
  });

  const quitBtn = document.getElementById('quit-btn');
  quitBtn.addEventListener('click', () => {
    engine.quitMatch();
    bg.start();
  });

  // Sound toggle button
  const soundBtn = document.getElementById('toggle-sound-btn');
  soundBtn.addEventListener('click', () => {
    synth.init();
    const muted = synth.toggleMute();
    soundBtn.textContent = muted ? '🔇 Audio OFF' : '🔊 Audio ON';
  });
});


