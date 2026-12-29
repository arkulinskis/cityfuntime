/* City Fun Time: styles to try over the finished picture (2026-12-28, the user: "let me test this game with some stylistic
   overlays ... to give the game a different feel ... we can remove it when releasing it").
   All of them stay (the user, 2026-12-28: "test style to keep: all of them"). ON = false takes every trace away; nothing else depends on it.
   Two kinds: `film` looks change only the colours (what film people call a LUT, a colour table), `art` looks redraw the picture
   (a full-screen shader). One extra pass at the very end of cft-post, and none at all while the style is Off.
     const L = CFTLooks.create(THREE)   L.set(id | null, 0..1)   L.list   L.mat (null = off)   L.size(w, h)   L.id / L.k
   Every look is one GLSL function: vec3 look(vec2 uv), with src(uv) = the picture, dist(uv) = metres from the eye. */
(function () {
'use strict';
const ON = true;
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = `
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc, tDepth; uniform vec2 px; uniform float k, time, near, far, sc;   // sc = pixels per "drawn" pixel: lines are as thick on a 4K screen
vec3 src(vec2 u) { return texture2D(tSrc, clamp(u, px, 1.0 - px)).rgb; }
float dist(vec2 u) { float z = texture2D(tDepth, clamp(u, px, 1.0 - px)).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 sat(vec3 c, float s) { return mix(vec3(lum(c)), c, s); }
vec3 curve(vec3 c, float a) { return mix(c, c * c * (3.0 - 2.0 * c), a); }
float vig(vec2 u, float a) { vec2 q = u - 0.5; return 1.0 - a * smoothstep(0.25, 0.85, dot(q, q) * 2.2); }
float grain(float a) { return (h21(gl_FragCoord.xy / max(1.0, sc * 0.8) + fract(time * 7.0) * 91.0) - 0.5) * a; }
// ink: where the shape behind steps back or folds, and where the colour jumps
float ink(vec2 u, float w, float tone) {
  vec2 e = px * sc * w; float c = dist(u), l = dist(u - vec2(e.x, 0.0)), r = dist(u + vec2(e.x, 0.0)), t = dist(u - vec2(0.0, e.y)), b = dist(u + vec2(0.0, e.y));
  float s = max(abs(l + r - 2.0 * c), abs(t + b - 2.0 * c)) / c, a = smoothstep(0.02, 0.07, s) * (1.0 - smoothstep(90.0, 220.0, c));
  float gx = lum(src(u + vec2(e.x, 0.0))) - lum(src(u - vec2(e.x, 0.0))), gy = lum(src(u + vec2(0.0, e.y))) - lum(src(u - vec2(0.0, e.y)));
  return max(a, tone * smoothstep(0.16, 0.42, length(vec2(gx, gy))) * (1.0 - smoothstep(60.0, 140.0, c)));
}
// a painter's brush: of the four corners round a pixel, take the calmest (Kuwahara): flat strokes, crisp borders
vec3 brush(vec2 u, float r) {
  vec3 best = vec3(0.0); float low = 9.0; vec2 e = px * sc * r / 3.0;
  for (int q = 0; q < 4; q++) {
    vec2 d = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0); vec3 m = vec3(0.0), s = vec3(0.0);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = src(u + d * vec2(float(i), float(j)) * e); m += c; s += c * c; }
    m /= 16.0; s = abs(s / 16.0 - m * m); float v = s.r + s.g + s.b; if (v < low) { low = v; best = m; }
  }
  return best;
}
vec3 soft(vec2 u, float r) { vec3 c = vec3(0.0); for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, q = sqrt((float(i) + 0.5) / 12.0) * r * sc; c += src(u + vec2(cos(a), sin(a)) * q * px); } return c / 12.0; }
float paper(vec2 p) { return vn(p * 0.35) * 0.5 + vn(p * 0.9 + 7.0) * 0.3 + h21(floor(p)) * 0.2; }
`;
const TAIL = '\nvoid main() { vec3 a = src(vUv); gl_FragColor = vec4(clamp(mix(a, look(vUv), k), 0.0, 1.0), 1.0); }';
// [id, emoji, name, kind, GLSL body of look(u)]
const LIST = [
  ['cinema', '🎬', 'Cinema', 'film', 'vec3 c = curve(src(u), 0.55); float l = lum(c); c += mix(vec3(-0.05, 0.03, 0.09), vec3(0.09, 0.03, -0.08), smoothstep(0.15, 0.75, l)); return sat(c, 1.05) * vig(u, 0.35);'],
  ['golden', '🌅', 'Golden hour', 'film', 'vec3 c = src(u); float l = lum(c); c = mix(c, c * vec3(1.18, 1.0, 0.72) + vec3(0.05, 0.02, 0.0), 0.85); c += vec3(0.1, 0.045, -0.03) * l * l; return curve(sat(c, 1.12), 0.25) * vig(u, 0.25);'],
  ['noir', '🕵️', 'Film noir', 'film', 'vec3 c = src(u); float l = dot(c, vec3(0.42, 0.5, 0.08)); l = smoothstep(0.06, 0.82, l); l = mix(l, l * l * (3.0 - 2.0 * l), 0.5); return vec3(l * vig(u, 0.6) + grain(0.1)) * vec3(1.0, 0.99, 0.96);'],
  ['seventies', '📽️', 'Old film', 'film', 'vec3 c = src(u); c = c * 0.82 + 0.09; c = mix(c, vec3(lum(c)) * vec3(1.12, 0.95, 0.72), 0.32); c = c * vec3(1.06, 0.99, 0.86) + vec3(0.03, 0.012, 0.03); c += grain(0.09); float s = step(0.9985, h21(vec2(floor(u.x * 260.0), floor(time * 9.0)))); return mix(c, vec3(0.95, 0.9, 0.8), s * 0.35) * vig(u, 0.45);'],
  ['neon', '🌃', 'Neon city', 'film', 'vec3 c = src(u); float l = lum(c); vec3 g = mix(vec3(0.12, 0.02, 0.28), mix(vec3(0.95, 0.12, 0.62), vec3(0.25, 0.95, 1.0), smoothstep(0.35, 0.8, l)), smoothstep(0.02, 0.6, l)); vec3 b = max(soft(u, 14.0) - 0.45, 0.0); c = mix(c, g * (0.4 + l), 0.42); return curve(sat(c, 1.35), 0.4) + b * vec3(0.7, 0.35, 0.9);'],
  ['pastel', '🍦', 'Pastel dream', 'film', 'vec3 c = mix(src(u), soft(u, 9.0), 0.35); c = pow(c, vec3(0.78)) * 0.8 + vec3(0.2, 0.17, 0.2); c = mix(c, vec3(1.0, 0.86, 0.9), 0.1); return sat(c, 0.95);'],
  ['gritty', '🏭', 'Gritty', 'film', 'vec3 c = src(u), m = soft(u, 5.0); c += (c - m) * 1.1; float l = lum(c); c = sat(c, 0.42); c = curve(c, 0.8) * vec3(0.97, 1.0, 0.95); return c * vig(u, 0.5) + grain(0.05);'],
  ['moon', '🌙', 'Moonlight', 'film', 'vec3 c = src(u); float l = lum(c); c = mix(c * vec3(0.42, 0.58, 0.95), vec3(l) * vec3(0.4, 0.62, 1.1), 0.45); c += max(c - 0.45, 0.0) * 0.6; return curve(c, 0.2) * vig(u, 0.4);'],
  ['candy', '🍭', 'Candy', 'film', 'vec3 c = src(u); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); c = mix(vec3(lum(c)), c, 1.0 + 0.9 * (1.0 - (mx - mn))); return curve(c * 1.06 + vec3(0.03, 0.0, 0.03), 0.3);'],
  ['cartoon', '📺', 'Cartoon', 'art', 'vec3 c = brush(u, 3.0); float l = max(lum(c), 0.01), q = (floor(l * 5.0) + smoothstep(0.35, 0.65, fract(l * 5.0))) / 5.0; c = sat(c * mix(1.0, (q + 0.06) / l, 0.75), 1.4); return mix(c, vec3(0.08, 0.05, 0.13), ink(u, 1.3, 0.55));'],
  ['comic', '💥', 'Comic book', 'art', 'vec3 c = brush(u, 3.0); float l = lum(c); vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (sc * 5.0); float d = length(fract(p) - 0.5), r = 0.62 * sqrt(clamp(1.0 - l * 1.35, 0.0, 1.0)); vec3 f = sat(floor(c * 4.0 + 0.5) / 4.0, 1.5) * 1.05 + 0.06; f = mix(f, f * vec3(0.5, 0.45, 0.62), 1.0 - smoothstep(r - 0.12, r + 0.06, d)); f *= mix(vec3(1.0), vec3(1.0, 0.97, 0.88), 0.9); return mix(f, vec3(0.05, 0.03, 0.08), ink(u, 1.8, 0.8));'],
  ['storybook', '🖌️', 'Watercolour', 'art', 'vec2 g = gl_FragCoord.xy / sc; vec2 w = (vec2(vn(g * 0.03), vn(g * 0.03 + 40.0)) - 0.5) * px * sc * 9.0; vec3 c = brush(u + w, 8.0), m = soft(u + w, 7.0); float p = paper(g); c = mix(c, vec3(1.0, 0.98, 0.94), 0.16 + 0.16 * vn(g * 0.012)); c *= 1.0 - 0.7 * clamp(lum(m) - lum(c), 0.0, 0.35); c = sat(c, 1.25) * (0.9 + 0.18 * p); float e = min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y)); c = mix(vec3(0.985, 0.97, 0.93), c, smoothstep(0.0, 0.03, e - 0.025 * vn(g * 0.05))); return mix(c, c * vec3(0.45, 0.4, 0.5), 0.45 * ink(u + w, 1.0, 0.25));'],
  ['oil', '🎨', 'Oil painting', 'art', 'vec3 c = brush(u, 11.0); vec2 e = px * sc * 2.0; float a = lum(brush(u + e, 11.0)), n = vn(gl_FragCoord.xy / sc * vec2(0.5, 0.12) + lum(c) * 30.0); c *= 1.0 + (lum(c) - a) * 2.2 + (n - 0.5) * 0.2; return curve(sat(c, 1.3), 0.25);'],
  ['anime', '🌸', 'Anime sky', 'art', 'vec3 c = brush(u, 5.0), b = max(soft(u, 16.0) - 0.5, 0.0); c = pow(c, vec3(0.88)); float l = lum(c); c = sat(c, 1.32) + mix(vec3(0.02, 0.03, 0.1), vec3(0.05, 0.03, 0.0), l); c += b * vec3(0.55, 0.45, 0.4); return mix(c, c * vec3(0.4, 0.34, 0.5), 0.6 * ink(u, 0.9, 0.2));'],
  ['pencil', '✏️', 'Pencil sketch', 'art', 'vec2 g = gl_FragCoord.xy / sc; vec3 c = brush(u, 4.0); float l = lum(c), p = paper(g), w = vn(g * 0.02) * 6.0, h = 0.0; h += smoothstep(0.35, 0.75, sin((g.x + g.y) * 0.95 + w) * 0.5 + 0.5) * smoothstep(0.62, 0.4, l); h += smoothstep(0.35, 0.75, sin((g.x - g.y) * 0.95 + w) * 0.5 + 0.5) * smoothstep(0.42, 0.2, l); h += smoothstep(0.35, 0.75, sin(g.y * 1.2 + w) * 0.5 + 0.5) * smoothstep(0.24, 0.08, l); float a = clamp(h * 0.34 * (0.6 + 0.8 * p) + ink(u + (vec2(vn(g * 0.08), vn(g * 0.08 + 9.0)) - 0.5) * px * sc * 3.0, 1.2, 0.9) * 0.8, 0.0, 1.0); return mix(vec3(0.97, 0.955, 0.92) * (0.93 + 0.1 * p), vec3(0.16, 0.15, 0.19), a) + (c - l) * 0.28;'],
  ['pixel', '👾', 'Pixel art', 'art', 'vec2 s = px * sc * 4.0, q = (floor(u / s) + 0.5) * s; vec3 c = (src(q) * 2.0 + src(q + s * 0.25) + src(q - s * 0.25)) / 4.0; vec2 i = mod(floor(u / s), 4.0); float b = mod(i.x * 2.0 + i.y * 3.0 + mod(i.x * i.y, 2.0) * 4.0, 8.0) / 8.0 - 0.44; c = sat(c, 1.3); c = floor(c * 7.0 + b * 0.9 + 0.5) / 7.0; float a = dist(q), d = max(dist(q + vec2(s.x, 0.0)), dist(q - vec2(0.0, s.y))); return c * (1.0 - 0.45 * step(0.12, (d - a) / a) * step(a, 60.0));'],
  ['handheld', '🕹️', 'Old handheld', 'art', 'vec2 s = px * sc * 4.0, q = (floor(u / s) + 0.5) * s, i = mod(floor(u / s), 2.0), f = fract(u / s); float b = (i.x + i.y * 2.0 - 2.0 * i.x * i.y * 0.5) / 3.0 - 0.5, l = clamp(lum(curve(src(q), 0.6)) * 1.1 + b * 0.16, 0.0, 0.999), n = floor(l * 4.0); vec3 c = n < 1.0 ? vec3(0.06, 0.22, 0.12) : n < 2.0 ? vec3(0.19, 0.38, 0.2) : n < 3.0 ? vec3(0.54, 0.67, 0.16) : vec3(0.75, 0.84, 0.35); return c * (0.9 + 0.1 * step(0.12, min(f.x, f.y)));'],
  ['vhs', '📼', 'Video tape', 'art', 'float y = floor(u.y / (px.y * sc * 2.0)), j = (h21(vec2(y, floor(time * 18.0))) - 0.5) * 0.0016 + 0.006 * smoothstep(0.985, 1.0, sin(u.y * 3.0 - time * 1.3)); vec2 v = u + vec2(j, 0.0); float o = px.x * sc * 2.2; vec3 c = vec3(src(v + vec2(o, 0.0)).r, src(v).g, src(v - vec2(o, 0.0)).b); vec3 m = (src(v - vec2(o * 2.0, 0.0)) + src(v + vec2(o * 2.0, 0.0))) * 0.5; c = vec3(lum(c)) + (m - lum(m)) * 1.35; c = c * 0.92 + 0.05; c *= 0.93 + 0.07 * sin(gl_FragCoord.y / sc * 3.1416); return c * vec3(1.02, 0.98, 1.06) + grain(0.09);'],
  ['mini', '🔍', 'Tiny model town', 'art', 'float y = abs(u.y - 0.45), r = smoothstep(0.1, 0.5, y) * 11.0; vec3 c = r > 0.4 ? soft(u, r) * 0.6 + soft(u, r * 0.5) * 0.4 : src(u); return curve(sat(c, 1.45), 0.35) * 1.04;'],
  ['blueprint', '📐', 'Blueprint', 'art', 'vec2 g = gl_FragCoord.xy / sc; float l = lum(brush(u, 4.0)), a = ink(u, 1.0, 0.9), n = max(step(0.97, fract(g.x / 48.0)), step(0.97, fract(g.y / 48.0))); vec3 c = mix(vec3(0.03, 0.14, 0.36), vec3(0.1, 0.33, 0.66), l) * (0.94 + 0.1 * paper(g)); c += vec3(0.06, 0.09, 0.12) * n; return mix(c, vec3(0.9, 0.97, 1.0), a * 0.9);'],
].map(row);
function row(q) { return { id: q[0], e: q[1], n: q[2], kind: q[3], fs: HEAD + 'vec3 look(vec2 u) { ' + q[4] + ' }' + TAIL }; }

function create(THREE, rows) {   // rows: another list of looks, for a layer of its own (cft-tale-data.js LOOKS -> W.post.tale)
  const mats = new Map(), LIST_ = rows ? rows.map(row) : LIST, L = { list: LIST_, id: null, k: 1, mat: null };
  L.set = function (id, k) {
    const q = LIST_.find(x => x.id === id); L.id = q ? id : null; L.k = k == null ? L.k : Math.max(0, Math.min(1, k));
    if (!q || L.k < 0.01) { L.mat = null; return; }
    let m = mats.get(id);
    if (!m) mats.set(id, m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: q.fs, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2(1, 1) }, k: { value: 1 }, time: { value: 0 }, near: { value: 0.3 }, far: { value: 2000 }, sc: { value: 1 } } }));
    m.uniforms.k.value = L.k; L.mat = m;
  };
  // called by cft-post before it draws the pass
  L.feed = function (src, depth, w, h, camera) { const u = L.mat.uniforms; u.tSrc.value = src; u.tDepth.value = depth; u.px.value.set(1 / w, 1 / h); u.sc.value = Math.max(1, h / 900); u.time.value = (performance.now() / 1000) % 600; u.near.value = camera.near; u.far.value = camera.far; };
  L.dispose = () => { for (const m of mats.values()) m.dispose(); mats.clear(); L.mat = null; };
  return L;
}
window.CFTLooks = ON ? { create, list: LIST } : { create, list: [] };   // create stays: the storybook looks (cft-tale.js) are part of the game
})();
