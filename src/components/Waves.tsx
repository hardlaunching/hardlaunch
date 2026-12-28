"use client";

import { useEffect, useRef } from "react";
import { getRiso, subscribeRiso } from "../lib/riso";
import { WAVES, onSkyMotion, skyMoving, waveAt, wavesUp } from "../lib/skyMotion";
import { RISO_RESOLUTION, VERTEX, compile } from "./Clouds";

// The blog's and about page's strip of color: the pastels in the clouds' edge, lifted out
// of it. Three soft bands, light blue, yellow and pink, rise one after the
// other from where the clouds' edge is and rest as a thin strip across the
// top of the page, each melting into the next, with the white (Clouds.tsx)
// coming up right behind. lib/skyMotion.ts moves them. They're behind the
// floating logos and the clouds, on the clouds' halftone screen.

// Each band's color, and where its top edge rests, in rem from the page's top.
const COLORS: { color: [number, number, number]; rest: number }[] = [
  { color: [0x86, 0xe0, 0xff], rest: 2.4 },
  { color: [0xff, 0xf2, 0x8a], rest: 7 },
  { color: [0xff, 0xa8, 0xea], rest: 13 },
];
// Where they all start, down the clouds' depth: in their edge, where the white
// has thickened enough to hide them. They fade in over the first FADE_IN of the way.
const START = 0.48;
const FADE_IN = 0.15;
// Half the depth of a band's soft edge, in rem: at rest, and on the way. At
// rest it's about the space between bands, so each melts into the next with their
// order still clear; on the way they run together much more.
const SOFT = 4.8;
const SOFT_MOVING = 10;
const SWELL = 2.4; // how far the edges rise and dip along their length, in rem
const SPEED = 0.06;
const MIN_FRAME = 14; // ms; at most 60 frames a second, as in Clouds.tsx

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;   // canvas px
uniform float uRem;   // canvas px per rem
uniform float uPx;    // canvas px per CSS px
uniform float uTime;
uniform vec3 uColor[${WAVES}];
uniform vec3 uWave[${WAVES}]; // top edge and softness, in rem, and opacity
uniform float uHalftone;
uniform float uCell;
uniform float uAngle;
uniform float uDotSoft;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uRem;

  // The clouds' halftone screen (Clouds.tsx).
  float s = sin(uAngle);
  float c = cos(uAngle);
  vec2 cell = mat2(c, -s, s, c) * (gl_FragCoord.xy / uPx) / uCell;
  float dist = length(fract(cell) - 0.5);
  float edge = 0.75 / (uCell * uPx) + uDotSoft * 0.25;

  vec4 color = vec4(0.0); // premultiplied
  for (int i = 0; i < ${WAVES}; i++) {
    float k = float(i);
    float crest = uWave[i].x;
    float soft = uWave[i].y;
    float swell = ${SWELL.toFixed(2)};
    if (p.y < crest - soft - swell) continue;
    // They roll together, each a little behind the one above, so they keep their
    // order and none swallows the next.
    float roll = noise(vec2(p.x * 0.016 + uTime * 0.9 + k * 0.12, uTime * 0.7)) - 0.5;
    float ripple = noise(vec2(p.x * 0.04 - uTime * 1.3 + k * 0.25, p.y * 0.03 + uTime)) - 0.5;
    float d = p.y - crest - swell * (1.35 * roll + 0.3 * ripple);
    float cover = smoothstep(-soft, soft, d) * uWave[i].z;
    if (cover <= 0.0) continue;

    // Light bending through it: a pale gleam just under the crest, and slanted
    // folds that thin the color and let some white through.
    float under = d / soft;
    float gleam = 0.08 * exp(-(under - 0.7) * (under - 0.7) * 3.0);
    float fold = noise(vec2(p.x * 0.05 + p.y * 0.035 + uTime * 1.1 + k * 4.0, p.y * 0.05 - p.x * 0.02 + k * 2.0));
    vec3 tint = mix(uColor[i], vec3(1.0), clamp(gleam * smoothstep(0.25, 0.75, fold) + 0.06 * smoothstep(0.3, 1.0, fold), 0.0, 1.0));

    // Where it's thin, what's behind it prints as dots that shrink away.
    float radius = mix(-edge, 0.7071 + edge, sqrt(1.0 - cover));
    float paper = smoothstep(radius - edge, radius + edge, dist);
    cover = mix(cover, paper, uHalftone);
    color = vec4(tint * cover, cover) + color * (1.0 - cover);
  }
  // A little grain hides banding in the long, soft fades.
  color.rgb += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * step(0.002, color.a);
  gl_FragColor = clamp(color, 0.0, 1.0);
}`;

function setup(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(
    ["uSize", "uRem", "uPx", "uTime", "uWave", "uHalftone", "uCell", "uAngle", "uDotSoft"].map((name) => [name, uniform(name)]),
  );
  gl.uniform3fv(uniform("uColor"), COLORS.flatMap(({ color }) => color.map((channel) => channel / 255)));

  // `rem` is in canvas px; `start`, where the bands start from, in rem.
  return (seconds: number, rem: number, start: number) => {
    const riso = getRiso();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.uSize, canvas.width, canvas.height);
    gl.uniform1f(at.uRem, rem);
    gl.uniform1f(at.uPx, canvas.width / Math.max(1, canvas.clientWidth));
    gl.uniform1f(at.uTime, seconds * SPEED);
    gl.uniform3fv(
      at.uWave,
      COLORS.flatMap(({ rest }, i) => {
        const up = waveAt(i);
        // Held soft for most of the way: easing out, they cover it early on.
        const soft = SOFT_MOVING + (SOFT - SOFT_MOVING) * up ** 6;
        return [start + (rest - start) * up, soft, Math.min(1, up / FADE_IN)];
      }),
    );
    gl.uniform1f(at.uHalftone, riso.enabled ? riso.halftone : 0);
    gl.uniform1f(at.uCell, riso.cell);
    gl.uniform1f(at.uAngle, (riso.angle * Math.PI) / 180);
    gl.uniform1f(at.uDotSoft, riso.softness);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function Waves() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let draw = setup(canvas);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seconds = 40;
    let last = 0;
    let frame = 0;
    let onScreen = true; // until told otherwise, so the first rise never waits
    let rem = 1;
    let start = 1;

    const paint = () => {
      const up = wavesUp();
      canvas.style.visibility = up ? "" : "hidden";
      if (up) draw?.(seconds, rem, start);
    };
    const step = (now: number) => {
      // Every frame while they're moving, so they keep in step with the clouds.
      if (last && now - last < MIN_FRAME && !skyMoving()) {
        frame = requestAnimationFrame(step);
        return;
      }
      if (last) seconds += Math.min((now - last) / 1000, 0.1);
      last = now;
      paint();
      frame = draw && onScreen && (wavesUp() || skyMoving()) ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      if (reduced) paint();
      else if (!frame && onScreen && draw) {
        last = 0;
        frame = requestAnimationFrame(step);
      }
    };
    const resize = () => {
      const density = getRiso().enabled ? Math.min(devicePixelRatio, RISO_RESOLUTION) : 1;
      const width = Math.max(1, Math.round(canvas.clientWidth * density));
      const height = Math.max(1, Math.round(canvas.clientHeight * density));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const style = getComputedStyle(document.documentElement);
      rem = parseFloat(style.fontSize) * density;
      const top = parseFloat(style.getPropertyValue("--clouds-top"));
      start = top + (parseFloat(style.getPropertyValue("--clouds-solid")) - top) * START;
      // Drawn even while hidden, so the browser has the shader ready and the
      // first rise doesn't wait for it.
      draw?.(seconds, rem, start);
      paint();
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    });
    visibility.observe(canvas);
    const stopMotion = onSkyMotion(wake);
    const stopRiso = subscribeRiso(resize);
    const onLost = (e: Event) => {
      e.preventDefault();
      draw = null;
    };
    const onRestored = () => {
      draw = setup(canvas);
      paint();
      wake();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      visibility.disconnect();
      stopMotion();
      stopRiso();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, []);

  return <canvas className="sky-waves" ref={canvasRef} aria-hidden="true" />;
}
