"use client";

import { useEffect, useRef } from "react";

const VERT = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;

uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
uniform vec3 uColor;
uniform vec3 uBg;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / uResolution.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.4;
  vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0) * 1.4;

  float t = uTime * 0.05;

  // Domain-warped fbm — defines the flowing band pattern
  vec2 q = vec2(fbm(p + t), fbm(p - t + 5.2));
  vec2 r = vec2(
    fbm(p + 1.8 * q + vec2(1.7, 9.2) + 0.15 * t),
    fbm(p + 1.8 * q + vec2(8.3, 2.8) + 0.15 * t)
  );
  float n = fbm(p + 2.0 * r);

  // Cursor-driven warp: pulls bands toward pointer
  float md = length(p - m);
  float pull = exp(-md * 1.4);
  n += pull * 0.35 * fbm(p * 2.8 - t * 1.5);

  // Sharp band definition (no fade — relying on tone contrast for subtlety)
  float band = smoothstep(0.38, 0.62, n);

  // Ambient: barely-perceptible band over background
  float ambient = band * 0.10;

  // Cursor glow: strong cobalt where the pointer is
  float glow = pull * (0.45 + band * 0.45);

  // Total cobalt presence in this pixel
  float intensity = clamp(ambient + glow, 0.0, 1.0);

  vec3 col = mix(uBg, uColor, intensity);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function AuroraBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const aPos = gl.getAttribLocation(program, "aPosition");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uRes = gl.getUniformLocation(program, "uResolution");
    const uColor = gl.getUniformLocation(program, "uColor");
    const uBg = gl.getUniformLocation(program, "uBg");

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const probeCtx = probe.getContext("2d");

    const readColorVar = (
      name: string,
      fallbackCss: string,
      fallbackVec: [number, number, number]
    ): [number, number, number] => {
      if (!probeCtx) return fallbackVec;
      try {
        probeCtx.fillStyle = fallbackCss;
        const raw = getComputedStyle(document.documentElement)
          .getPropertyValue(name)
          .trim();
        if (raw) probeCtx.fillStyle = raw;
        probeCtx.fillRect(0, 0, 1, 1);
        const px = probeCtx.getImageData(0, 0, 1, 1).data;
        if (px[0] + px[1] + px[2] > 0) {
          return [px[0] / 255, px[1] / 255, px[2] / 255];
        }
      } catch {
        // fall through
      }
      return fallbackVec;
    };

    const colorVec = readColorVar("--primary", "rgb(69, 125, 244)", [0.27, 0.49, 0.95]);
    const bgVec = readColorVar("--background", "rgb(15, 23, 42)", [0.05, 0.08, 0.13]);

    let mouseX = 0.5;
    let mouseY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;

    const onPointerMove = (e: PointerEvent) => {
      mouseX = e.clientX / window.innerWidth;
      mouseY = 1 - e.clientY / window.innerHeight;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!e.touches.length) return;
      mouseX = e.touches[0].clientX / window.innerWidth;
      mouseY = 1 - e.touches[0].clientY / window.innerHeight;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });

    let visible = !document.hidden;
    const onVis = () => {
      visible = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVis);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    const start = performance.now();
    let raf = 0;

    const renderFrame = (t: number) => {
      smoothX += (mouseX - smoothX) * 0.05;
      smoothY += (mouseY - smoothY) * 0.05;

      gl.uniform1f(uTime, t);
      gl.uniform2f(uMouse, smoothX, smoothY);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform3f(uColor, colorVec[0], colorVec[1], colorVec[2]);
      gl.uniform3f(uBg, bgVec[0], bgVec[1], bgVec[2]);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    if (reduceMotion) {
      renderFrame(0);
    } else {
      const loop = (now: number) => {
        if (visible) renderFrame((now - start) / 1000);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="fixed inset-0 -z-10 pointer-events-none"
    />
  );
}
