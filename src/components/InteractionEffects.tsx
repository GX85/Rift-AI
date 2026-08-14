import { useEffect, useRef, useState } from 'react';

// Elite Interaction Effects
// - Subtle ambient audio synthesizer
// - Haptic feedback simulation
// - Particle bursts on click
// - Magnetic cursor effect
// - Keyboard sound synthesis

type AudioKit = {
  ctx: AudioContext;
  master: GainNode;
  ambient: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
  lfo: OscillatorNode;
  lfoGain: GainNode;
  noiseBuffer: AudioBuffer;
};

function createNoiseBuffer(ctx: AudioContext) {
  const length = ctx.sampleRate * 0.5; // 0.5 seconds
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const fade = 1 - i / length;
    data[i] = (Math.random() * 2 - 1) * fade * 0.1;
  }
  return buffer;
}

function createAudioKit(): AudioKit | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null;

  const ctx = new window.AudioContext();
  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const ambient = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const noiseBuffer = createNoiseBuffer(ctx);

  master.gain.value = 0.1;
  filter.type = 'lowpass';
  filter.frequency.value = 800;
  filter.Q.value = 0.5;
  ambient.gain.value = 0.02;

  ambient.connect(filter);
  filter.connect(master);
  master.connect(ctx.destination);

  lfo.type = 'sine';
  lfo.frequency.value = 0.05;
  lfoGain.gain.value = 0.01;
  lfo.connect(lfoGain);
  lfoGain.connect(ambient.gain);
  lfo.start();

  // Subtle harmonic drones
  const baseFreqs = [55, 82.41, 110, 164.81]; // A1, E2, A2, E3
  const oscillators = baseFreqs.map((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.008 * (1 - i * 0.15);
    osc.connect(gain);
    gain.connect(ambient);
    osc.start();
    return osc;
  });

  return { ctx, master, ambient, filter, oscillators, lfo, lfoGain, noiseBuffer };
}

// Particle burst for clicks
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

let particleCanvas: HTMLCanvasElement | null = null;
let particleCtx: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let particleRaf = 0;

function initParticleCanvas() {
  if (particleCanvas) return;
  particleCanvas = document.createElement('canvas');
  particleCanvas.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 9999;
    mix-blend-mode: screen;
  `;
  particleCanvas.width = window.innerWidth;
  particleCanvas.height = window.innerHeight;
  particleCtx = particleCanvas.getContext('2d')!;
  document.body.appendChild(particleCanvas);

  window.addEventListener('resize', () => {
    if (particleCanvas) {
      particleCanvas.width = window.innerWidth;
      particleCanvas.height = window.innerHeight;
    }
  });

  function animate() {
    if (!particleCtx || !particleCanvas) return;
    particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    
    particles = particles.filter(p => {
      p.life -= 16;
      if (p.life <= 0) return false;
      
      p.x += p.vx * 0.016;
      p.y += p.vy * 0.016;
      p.vy += 200 * 0.016; // gravity
      p.vx *= 0.99;
      p.vy *= 0.99;
      
      const alpha = p.life / p.maxLife;
      particleCtx!.globalAlpha = alpha;
      particleCtx!.beginPath();
      particleCtx!.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      particleCtx!.fillStyle = p.color;
      particleCtx!.fill();
      
      return true;
    });
    
    if (particles.length > 0) {
      particleRaf = requestAnimationFrame(animate);
    }
  }
  particleRaf = requestAnimationFrame(animate);
}

function spawnParticles(x: number, y: number, color = '#00d4ff') {
  if (!particleCtx) initParticleCanvas();
  const count = 12 + Math.floor(Math.random() * 8);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 200;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 100,
      life: 800 + Math.random() * 400,
      maxLife: 1200,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function InteractionEffects() {
  const kitRef = useRef<AudioKit | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const lastKeyRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    let touchTimer = 0;

    // CSS custom properties for magnetic/mouse effects
    function setPointer(x: number, y: number) {
      root.style.setProperty('--pointer-x', `${(x / window.innerWidth) * 100}%`);
      root.style.setProperty('--pointer-y', `${(y / window.innerHeight) * 100}%`);
      root.style.setProperty('--pointer-tilt-x', `${(x / window.innerWidth - 0.5) * 12}deg`);
      root.style.setProperty('--pointer-tilt-y', `${(y / window.innerHeight - 0.5) * -12}deg`);
    }

    function ensureAudio() {
      if (!kitRef.current) kitRef.current = createAudioKit();
      if (kitRef.current?.ctx.state === 'suspended') {
        kitRef.current.ctx.resume().then(() => setAudioEnabled(true));
      }
      return kitRef.current;
    }

    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false;
      return target instanceof HTMLInputElement || 
             target instanceof HTMLTextAreaElement || 
             target.isContentEditable;
    }

    async function enableAudio() {
      if (audioEnabled) return;
      const kit = ensureAudio();
      if (kit) {
        try {
          await kit.ctx.resume();
          setAudioEnabled(true);
        } catch {}
      }
    }

    function markTouch(x: number, y: number) {
      root.style.setProperty('--touch-x', `${(x / window.innerWidth) * 100}%`);
      root.style.setProperty('--touch-y', `${(y / window.innerHeight) * 100}%`);
      root.classList.add('fx-touching');
      window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => root.classList.remove('fx-touching'), 600);
    }

    function playKeySound(soft = false) {
      const kit = ensureAudio();
      if (!kit || !audioEnabled) return;
      
      const now = kit.ctx.currentTime;
      if (now - lastKeyRef.current < 0.02) return;
      lastKeyRef.current = now;

      // Noise click
      const noise = kit.ctx.createBufferSource();
      const noiseGain = kit.ctx.createGain();
      const noiseFilter = kit.ctx.createBiquadFilter();
      noise.buffer = kit.noiseBuffer;
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = soft ? 1000 : 2000;
      noiseFilter.Q.value = soft ? 2 : 6;
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.exponentialRampToValueAtTime(soft ? 0.05 : 0.1, now + 0.003);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + (soft ? 0.05 : 0.03));
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(kit.master);
      noise.start(now);
      noise.stop(now + 0.1);

      // Thock
      const thock = kit.ctx.createOscillator();
      const thockGain = kit.ctx.createGain();
      thock.type = 'triangle';
      thock.frequency.setValueAtTime(soft ? 150 : 180 + Math.random() * 20, now);
      thockGain.gain.setValueAtTime(0.001, now);
      thockGain.gain.exponentialRampToValueAtTime(soft ? 0.03 : 0.05, now + 0.005);
      thockGain.gain.exponentialRampToValueAtTime(0.001, now + (soft ? 0.1 : 0.06));
      thock.connect(thockGain);
      thockGain.connect(kit.master);
      thock.start(now);
      thock.stop(now + 0.12);
    }

    // Event listeners
    const onPointerMove = (event: PointerEvent) => setPointer(event.clientX, event.clientY);
    
    const onPointerDown = (event: PointerEvent) => {
      setPointer(event.clientX, event.clientY);
      markTouch(event.clientX, event.clientY);
      enableAudio();
      playKeySound(true);
      spawnParticles(event.clientX, event.clientY, '#00d4ff');
    };

    const onKeyDown = (event: KeyboardEvent) => {
      enableAudio();
      if (isTypingTarget(event.target) && event.key.length === 1) return;
      if (!event.repeat) {
        root.classList.add('fx-keying');
        window.setTimeout(() => root.classList.remove('fx-keying'), 100);
        playKeySound();
        // Spawn particles at center for keyboard
        spawnParticles(window.innerWidth / 2, window.innerHeight / 2, '#7c5cff');
      }
    };

    const onInput = (event: Event) => {
      if (!isTypingTarget(event.target)) return;
      enableAudio();
      root.classList.add('fx-keying');
      window.setTimeout(() => root.classList.remove('fx-keying'), 100);
      playKeySound(true);
    };

    // Touch support
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      setPointer(touch.clientX, touch.clientY);
      markTouch(touch.clientX, touch.clientY);
      enableAudio();
      playKeySound(true);
      spawnParticles(touch.clientX, touch.clientY, '#00d4ff');
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('input', onInput, true);
    window.addEventListener('touchstart', onTouchStart, { passive: true });

    // Initialize particle system
    initParticleCanvas();

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('input', onInput, true);
      window.removeEventListener('touchstart', onTouchStart);
      window.clearTimeout(touchTimer);
      
      const kit = kitRef.current;
      kitRef.current = null;
      if (!kit) return;
      [...kit.oscillators, kit.lfo].forEach(osc => {
        try { osc.stop(); } catch {}
      });
      kit.ctx.close();
      
      if (particleRaf) cancelAnimationFrame(particleRaf);
      if (particleCanvas) particleCanvas.remove();
      particleCanvas = null;
      particleCtx = null;
      particles = [];
    };
  }, [audioEnabled]);

  return null;
}