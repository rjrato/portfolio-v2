"use client";

import { useEffect, useRef } from "react";

const VERT = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Noise helpers + warpedFbm for organic cloud shapes.
const NOISE_LIB = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

float warpedFbm(vec2 p, float t) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, t * 0.05)),
    fbm(p + vec2(5.2, -t * 0.04))
  );
  return fbm(p + 3.5 * q + vec2(1.7, 9.2));
}
`;

const FRAG = `
precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_scroll;
uniform vec3 u_bg;

${NOISE_LIB}

void main() {
  vec2 res = u_resolution;
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - 0.5 * res) / res.y;
  uv.y -= u_scroll * 0.4;

  float t = u_time * 0.50;

  float cloudsLow = warpedFbm(uv * 1.1 + vec2(0.0, t * 0.10), u_time * 0.25);
  float cloudsHi  = warpedFbm(uv * 3.2 + vec2(t * 0.06, -t * 0.05), u_time * 0.45);

  float density = cloudsLow * 0.65 + cloudsHi * 0.35;
  density = smoothstep(0.30, 0.60, density);

  // Subtle neutral-gray lift on cloud peaks — no accent colour involved.
  vec3 cloudTone = u_bg + vec3(0.050, 0.052, 0.054);
  vec3 col = mix(u_bg, cloudTone, density);

  // Static film grain to break banding.
  col += (hash(frag) - 0.5) * 0.014;

  // Soft vignette: edges stay close to background.
  float vig = smoothstep(1.35, 0.40, length(uv));
  col = mix(col * 0.82, col, vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

export function AuroraBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;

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

    const aPos    = gl.getAttribLocation(program, "a_position");
    const uTime   = gl.getUniformLocation(program, "u_time");
    const uRes    = gl.getUniformLocation(program, "u_resolution");
    const uScroll = gl.getUniformLocation(program, "u_scroll");
    const uBg     = gl.getUniformLocation(program, "u_bg");

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    // Resolve --background from the design system.
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const probeCtx = probe.getContext("2d");
    const bgVec = ((): [number, number, number] => {
      if (!probeCtx) return [0.05, 0.08, 0.13];
      try {
        probeCtx.fillStyle = "rgb(15, 23, 42)";
        const raw = getComputedStyle(document.documentElement)
          .getPropertyValue("--background").trim();
        if (raw) probeCtx.fillStyle = raw;
        probeCtx.fillRect(0, 0, 1, 1);
        const px = probeCtx.getImageData(0, 0, 1, 1).data;
        if (px[0] + px[1] + px[2] > 0)
          return [px[0] / 255, px[1] / 255, px[2] / 255];
      } catch { /* fall through */ }
      return [0.05, 0.08, 0.13];
    })();

    // Lower pixel ratio on mobile — clouds don't need full resolution.
    const dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.0 : 1.5);

    let visible = !document.hidden;
    const onVis = () => { visible = !document.hidden; };
    document.addEventListener("visibilitychange", onVis);

    const resize = () => {
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);

    const start = performance.now();
    let raf = 0;

    const renderFrame = (t: number) => {
      gl.uniform1f(uTime, t);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uScroll, window.scrollY / window.innerHeight);
      gl.uniform3f(uBg, bgVec[0], bgVec[1], bgVec[2]);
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
      ro.disconnect();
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
      className="fixed inset-0 -z-10 h-full w-full pointer-events-none"
      style={{ display: "block" }}
    />
  );
}
