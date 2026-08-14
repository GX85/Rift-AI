import { useEffect, useRef } from 'react';

// Elite Cellular Dark Design Background
// Multiple layers: animated grid, particles, glowing cells, scanlines

const VERT = `
attribute vec2 a_pos;
void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_intensity;

// Hash function
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Smooth noise
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// FBM
float fbm(vec2 p, int octaves) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    value += amplitude * noise(p);
    p *= 2.0;
    amplitude *= 0.5;
  }
  return value;
}

// Cellular / Voronoi
float cellular(vec2 p, out vec2 cellCenter) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float minDist = 10.0;
  cellCenter = vec2(0.0);
  
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = hash(i + neighbor) * 2.0 - 1.0; // -1 to 1
      point = i + neighbor + 0.5 + 0.5 * point; // cell center
      float dist = distance(f, point - i);
      if (dist < minDist) {
        minDist = dist;
        cellCenter = point;
      }
    }
  }
  return minDist;
}

// Rot
mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// Glow
float glow(float d, float intensity) {
  return intensity / (d * d + 0.001);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  vec2 mouse = u_mouse * 2.0 - 1.0;
  mouse.x *= u_res.x / u_res.y;
  float t = u_time * 0.15;
  
  // Base dark color
  vec3 bg = vec3(0.015, 0.018, 0.025);
  vec3 col = bg;
  
  // ─── Layer 1: Animated Cellular Grid ───
  float gridScale = 8.0 + 4.0 * sin(t * 0.3);
  vec2 gridUV = uv * gridScale;
  vec2 cellCenter;
  float cellDist = cellular(gridUV, cellCenter);
  
  // Cell edges glow
  float edge = smoothstep(0.02, 0.0, cellDist - 0.45);
  vec3 cellColor = mix(vec3(0.0, 0.15, 0.2), vec3(0.0, 0.3, 0.5), sin(t + cellCenter.x * 0.5) * 0.5 + 0.5);
  col += cellColor * edge * 0.4 * u_intensity;
  
  // Cell centers - pulsing dots
  float centerDist = distance(uv * gridScale, cellCenter);
  float pulse = sin(t * 2.0 + cellCenter.x * 3.0 + cellCenter.y * 2.0) * 0.5 + 0.5;
  float centerGlow = glow(centerDist * 0.1, 0.02 * pulse * u_intensity);
  col += vec3(0.0, 0.5, 0.8) * centerGlow;
  
  // ─── Layer 2: Flow Field Lines ───
  vec2 flowUV = uv * 4.0;
  float flowAngle = noise(flowUV + t * 0.2) * 6.28;
  vec2 flowDir = vec2(cos(flowAngle), sin(flowAngle));
  
  for (int i = 0; i < 3; i++) {
    float offset = float(i) * 0.33 + t * 0.15;
    float line = sin(dot(uv * 20.0, flowDir) * 3.14 + offset) * 0.5 + 0.5;
    float lineWidth = smoothstep(0.05, 0.0, abs(line - 0.5));
    col += vec3(0.0, 0.2, 0.4) * lineWidth * 0.1 * u_intensity;
  }
  
  // ─── Layer 3: Mouse-reactive Ripple ───
  float mouseDist = distance(uv, mouse);
  float ripple = sin(mouseDist * 40.0 - t * 8.0) * exp(-mouseDist * 3.0);
  col += vec3(0.0, 0.6, 1.0) * max(ripple, 0.0) * 0.15 * u_intensity;
  
  // ─── Layer 4: Floating Particles ───
  for (int i = 0; i < 8; i++) {
    float seed = float(i) * 1.7 + t * 0.05;
    vec2 particlePos = vec2(
      fract(sin(seed * 12.9898) * 43758.5453),
      fract(sin(seed * 78.233) * 43758.5453)
    );
    particlePos = particlePos * 2.0 - 1.0;
    particlePos.x *= u_res.x / u_res.y;
    
    // Slow orbit
    float orbitAngle = t * 0.1 + seed * 6.28;
    particlePos = rot(orbitAngle) * particlePos;
    
    float pDist = distance(uv, particlePos);
    float particleGlow = glow(pDist * 2.0, 0.008 * u_intensity);
    col += vec3(0.0, 0.4, 0.8) * particleGlow;
  }
  
  // ─── Layer 5: Scanlines / CRT Effect ───
  float scanline = sin(gl_FragCoord.y * 2.0 + t * 10.0) * 0.02;
  col += vec3(scanline) * u_intensity;
  
  // ─── Layer 6: Vignette ───
  float vig = 1.0 - length(uv) * 0.6;
  col *= vig * vig;
  
  // ─── Color Grading ───
  col = pow(col, vec3(0.9)); // slight gamma
  col = col * vec3(1.0, 1.02, 1.05); // cool tint
  
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function FractalBackground({ intensity = 1.0 }: { intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    
    const gl = canvas.getContext('webgl', { 
      antialias: false, 
      alpha: false,
      preserveDrawingBuffer: false 
    }) as WebGLRenderingContext | null;
    
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uIntensity = gl.getUniformLocation(prog, 'u_intensity');

    const scale = 0.8; // Slightly higher quality
    function resize() {
      const c = canvas;
      const g = gl;
      if (!c || !g) return;
      const w = Math.max(1, Math.floor(window.innerWidth * scale));
      const h = Math.max(1, Math.floor(window.innerHeight * scale));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        g.viewport(0, 0, w, h);
      }
    }
    resize();
    window.addEventListener('resize', resize);

    // Mouse tracking
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = {
        x: e.clientX / window.innerWidth,
        y: 1.0 - e.clientY / window.innerHeight
      };
    };
    window.addEventListener('mousemove', handleMouseMove);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const start = performance.now();
    
    function frame(now: number) {
      const c = canvas;
      const g = gl;
      if (!c || !g) return;
      resize();
      g.uniform2f(uRes, c.width, c.height);
      g.uniform1f(uTime, (now - start) / 1000);
      g.uniform2f(uMouse, mouseRef.current.x, mouseRef.current.y);
      g.uniform1f(uIntensity, intensity);
      g.drawArrays(g.TRIANGLES, 0, 3);
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      const g = gl;
      if (g) {
        g.deleteProgram(prog);
        g.deleteBuffer(buf);
      }
    };
  }, [intensity]);

  return <canvas ref={ref} className="fractal-bg" aria-hidden="true" />;
}