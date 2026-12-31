/* City Fun Time: high-detail materials (2026-11-19 graphics overhaul). High quality only; low keeps cft-world's Lambert look.
   Everything is procedural (shaders), so it costs no downloads:
   - wallMaterial(): building facades. Per-building style (vertex attribute `wa` = [style, seed, shop band]): red or buff
     brick with mortar, stucco, concrete panels, lap siding, greystone blocks, or a glass curtain wall. Windows are cut in
     the shader on the floor / bay grid cft-world's walls already carry (uv × 4 = bays, floors): stone lintels and sills,
     frames and mullions, a recess with its reveal, blinds, and behind the glass a fake room (interior mapping: back wall,
     side walls, floor, ceiling, furniture) that lights up at night. Street floors get shop windows and doors.
   - roofMaterial(): flat roofs (membrane / gravel with seams), pitched roofs (shingle rows), plain sides.
   - pbr(mat): turns a vertex-coloured material into MeshStandard with a per-vertex surface class `mk` (Merge.as / kOf in
     cft-world): 0 matte, 1 car paint, 2 glass, 3 metal, 4 skin, 5 wet / eyes, 6 cloth, 7 hair, 8 leaves, 9 plastic,
     10 wood, 11 bark. Bark, leaves, wood, metal and matte (faint weathering) also get a Blender-rendered detail texture
     (theme/assets/mat-*.jpg from tools/material_render.py; MAT_TEX below): projected triplanar in object space, colour
     divided by its average (the vertex colour stays the colour), height bump-mapped in screen space.
   - env(renderer): a small sky scene rendered into a PMREM environment map (reflections on paint, glass, windows),
     refreshed when the time of day moves on.
   const X = CFTGfx.create(THREE, renderer)   X.U = shared uniforms (uNight, uDay, uSkyTop, uSkyLow, uSun)
*/
(function () {
'use strict';

const NOISE = `
float gh21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gn2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh21(i), gh21(i + vec2(1.0, 0.0)), u.x), mix(gh21(i + vec2(0.0, 1.0)), gh21(i + vec2(1.0, 1.0)), u.x), u.y); }
float gfbm(vec2 p) { return gn2(p) * 0.55 + gn2(p * 2.07 + 13.1) * 0.3 + gn2(p * 4.11 + 7.7) * 0.15; }
`;

// ------------------------------------------------------------------ facades
const WALL_HEAD = NOISE + `
uniform float uNight, uDay, uDbg, uTime, uFx, uRoom, uCalm, uIvy, uGlass; uniform vec4 uSunD, uSunCol;
// One calm, warm colour per window for the whole night (2026-12-25, toxic round 3: "haunted disco windows"): every house has its
// own shade (gHouse), from candle amber to soft cream, and each room sits a little beside it.
float gHouse = 0.5;
vec3 warmOf(float seed) {
  float t = clamp(gHouse * 0.7 + 0.3 * gh21(vec2(seed, 3.0)), 0.0, 1.0);
  return t < 0.5 ? mix(vec3(1.0, 0.68, 0.36), vec3(1.0, 0.78, 0.48), t * 2.0) : mix(vec3(1.0, 0.78, 0.48), vec3(1.0, 0.87, 0.66), t * 2.0 - 1.0);
}
uniform vec3 uSkyTop, uSkyLow;
varying vec3 vWA; varying vec3 vWP; varying vec3 vWN; varying vec2 vFU;
uniform highp sampler2DArray wallTex; uniform highp sampler2DArray wallNrm; uniform float wOn; uniform vec3 wMean[6]; uniform float wScale[6];
uniform highp sampler2DArray shopTex; uniform float sOn;
vec3 gAlb; float gRough; float gMetal; vec3 gEmi; vec3 gNT;
const float FH = 3.3, CW = 3.6;

// wall pattern heights (1 = face, 0 = mortar / joint) and a colour factor per brick / board
float wallH(int st, vec2 m, out float vr) {
  vr = 1.0;
  if (st <= 1) {                       // brick: 215 x 65 mm, 10 mm joints, stretcher bond
    float row = floor(m.y / 0.075);
    float bx = m.x / 0.225 + mod(row, 2.0) * 0.5;
    vec2 f = vec2(fract(bx), fract(m.y / 0.075));
    vr = 0.84 + 0.3 * gh21(vec2(floor(bx), row));
    if (gh21(vec2(floor(bx) * 1.7, row + 3.1)) > 0.93) vr *= 0.72;   // the odd burnt brick
    float e = min(min(f.x, 1.0 - f.x) * 0.225, min(f.y, 1.0 - f.y) * 0.075);
    return smoothstep(0.003, 0.009, e);
  }
  if (st == 4) {                       // lap siding: 0.2 m boards, each lapping over the one below
    float f = fract(m.y / 0.2);
    vr = 0.93 + 0.1 * gh21(vec2(floor(m.y / 0.2), floor(m.x / 4.0)));
    return 0.35 + 0.65 * f;
  }
  if (st == 5) {                       // greystone blocks: 0.6 x 0.32, rough faces
    float row = floor(m.y / 0.32);
    float bx = m.x / 0.62 + mod(row, 2.0) * 0.37;
    vec2 f = vec2(fract(bx), fract(m.y / 0.32));
    vr = 0.86 + 0.24 * gh21(vec2(floor(bx), row));
    float e = min(min(f.x, 1.0 - f.x) * 0.62, min(f.y, 1.0 - f.y) * 0.32);
    return smoothstep(0.004, 0.02, e) * (0.85 + 0.15 * gn2(m * 9.0));
  }
  if (st == 3) {                       // concrete panels on the bay grid, form-tie holes
    vec2 f = fract(m / vec2(CW * 0.5, FH));
    vec2 t = fract(m / vec2(0.6, 0.6));
    float hole = 1.0 - (1.0 - smoothstep(0.02, 0.035, length(t - 0.5))) * 0.4;
    vr = 0.9 + 0.12 * gn2(floor(m / vec2(CW * 0.5, FH)) * 3.7);
    float e = min(min(f.x, 1.0 - f.x) * CW * 0.5, min(f.y, 1.0 - f.y) * FH);
    return smoothstep(0.01, 0.03, e) * hole;
  }
  // stucco
  return 0.7 + 0.3 * gfbm(m * 7.0);
}

// the fake room behind a window: p = point on the glass (metres from the opening's bottom-left), sz = opening size,
// d = view ray in tangent space (into the wall: d.z < 0)
vec3 room(vec2 p, vec2 sz, vec3 d, float sill, float seed, float lit, float shop) {
  if (uRoom < 0.5) return vec3(0.17, 0.19, 0.22) * uDay + vec3(1.0, 0.76, 0.46) * lit * (shop > 0.5 ? 0.75 : 0.6);   // rooms switched off: plain dark or lit glass
  float pad = shop > 0.5 ? 0.3 : 0.9;
  float x0 = -pad, x1 = sz.x + pad, y0 = -sill, y1 = FH - 0.35 - sill, D = shop > 0.5 ? 6.0 : 3.2 + 2.2 * gh21(vec2(seed, 2.0));
  d.z = min(d.z, -0.02);
  float tx = ((d.x > 0.0 ? x1 : x0) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
  float ty = ((d.y > 0.0 ? y1 : y0) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
  float tz = -D / d.z;
  tx = tx < 0.0 ? 1e5 : tx; ty = ty < 0.0 ? 1e5 : ty;
  // which surface the ray meets first: ordered comparisons, never t == tz (compilers may recompute and miss by a bit)
  int surf = (tz <= tx && tz <= ty) ? 0 : (ty <= tx ? 1 : 2);
  float t = surf == 0 ? tz : surf == 1 ? ty : tx;
  vec3 h = vec3(p, 0.0) + d * t;
  float k = gh21(vec2(seed, 7.0));
  vec3 wallC = k < 0.2 ? vec3(0.86, 0.82, 0.72) : k < 0.4 ? vec3(0.7, 0.78, 0.84) : k < 0.6 ? vec3(0.78, 0.83, 0.7) : k < 0.8 ? vec3(0.9, 0.76, 0.66) : vec3(0.8, 0.8, 0.82);
  if (shop > 0.5) wallC = mix(wallC, vec3(0.95), 0.5);
  vec3 c;
  if (surf == 0) {                     // back wall: furniture, a picture, shelves in shops
    c = wallC;
    float fx = (h.x - x0) / (x1 - x0);
    float fk = gh21(vec2(seed, 11.0));
    if (shop > 0.5) {
      float y = h.y + sill, kind = gh21(vec2(seed, 13.0));
      if (kind < 0.4) {                 // shelves of goods (item size varies by shop)
        float sw = 0.09 + 0.14 * gh21(vec2(seed, 14.0)), rh = 0.34 + 0.12 * gh21(vec2(seed, 15.0));
        float shelf = step(0.3, y) * step(y, 2.2), rows = step(0.8, fract(y / rh));
        float ix = floor(h.x / sw), iy = floor(y / rh);
        // packets, tins and bottles in a shop's few colours, with a pale label and a shine (it was a quilt of random colours)
        float gk = gh21(vec2(floor(ix / 3.0) + seed * 3.0, iy)), gu = fract(h.x / sw), gv = fract(y / rh);
        vec3 goods = gk < 0.2 ? vec3(0.72, 0.2, 0.15) : gk < 0.4 ? vec3(0.85, 0.62, 0.24) : gk < 0.55 ? vec3(0.24, 0.42, 0.3) : gk < 0.7 ? vec3(0.22, 0.34, 0.52) : gk < 0.85 ? vec3(0.8, 0.74, 0.62) : vec3(0.45, 0.28, 0.18);
        goods *= 0.75 + 0.4 * gh21(vec2(ix, iy) + seed); if (abs(gv - 0.24) < 0.09) goods = mix(goods, vec3(0.92, 0.88, 0.8), 0.75);
        goods *= 0.6 + 0.8 * smoothstep(0.0, 0.35, gu) * (1.0 - smoothstep(0.6, 1.0, gu));
        float gap = step(0.12, fract(h.x / sw));
        float tall = step(fract(y / rh), 0.42 + 0.36 * gh21(vec2(ix + 3.0, iy) + seed));   // goods of different heights, a dark gap above them
        c = mix(c, mix(mix(vec3(0.16, 0.13, 0.11), goods, gap * tall), vec3(0.42, 0.33, 0.26), rows), shelf);
      } else if (kind < 0.72) {         // a cafe: counter, menu board, warm wall, pendant lamps
        c = mix(vec3(0.62, 0.42, 0.3), vec3(0.85, 0.75, 0.6), gh21(vec2(seed, 16.0)));
        if (y < 1.05) c = vec3(0.3, 0.2, 0.15) * (0.9 + 0.1 * step(0.5, fract(h.x * 2.0)));
        if (y > 1.5 && y < 2.25 && abs(fract(h.x / 2.4) - 0.5) < 0.3) { c = vec3(0.12, 0.13, 0.12); if (fract(y * 9.0) < 0.3 && fract(h.x * 5.0) < 0.75) c = vec3(0.85); }
      } else {                          // a boutique: white walls, a rail of clothes, a few framed things
        c = vec3(0.93, 0.92, 0.9);
        if (y > 0.5 && y < 1.75 && fract(h.x / 3.0) < 0.7) { float ic = floor(h.x / 0.14); c = vec3(gh21(vec2(ic, seed)), gh21(vec2(ic + 5.0, seed)), gh21(vec2(ic + 9.0, seed))) * 0.6 + 0.2; if (y > 1.68) c = vec3(0.6); }
        else if (y > 1.9 && y < 2.4 && abs(fract(h.x / 1.7) - 0.5) < 0.18) c = vec3(0.2 + 0.6 * gh21(vec2(floor(h.x / 1.7), seed + 3.0)), 0.4, 0.5);
      }
    } else {
      if (h.y + sill < 0.85 && abs(fx - (0.3 + fk * 0.4)) < 0.22) c = mix(vec3(0.3, 0.32, 0.45), vec3(0.55, 0.32, 0.25), fk);   // sofa / dresser
      if (abs(h.y + sill - 1.65) < 0.28 && abs(fx - (0.3 + fk * 0.4)) < 0.1) c = vec3(0.25 + 0.5 * fk, 0.4, 0.55 - 0.3 * fk); // a picture
      if (fk > 0.7 && fx > 0.82 && h.y + sill < 1.9) c = vec3(0.4, 0.28, 0.2);                                                // a bookcase
    }
  } else if (surf == 1) {
    if (d.y < 0.0) {                    // floor: planks / shop tiles
      c = shop > 0.5 ? vec3(0.78) * (0.9 + 0.1 * step(0.5, fract(h.x * 1.5) + fract(h.z * 1.5) - 0.5)) : vec3(0.52, 0.36, 0.24) * (0.85 + 0.15 * gh21(vec2(floor(h.x * 6.0), floor(h.z * 0.8))));
    } else {                            // ceiling with a light
      c = vec3(0.92);
      float l = 1.0 - smoothstep(0.0, 0.5, length(vec2(h.x - sz.x * 0.5, h.z + D * 0.5)));
      c += l * (0.6 + lit);
    }
  } else {                              // side walls: shelves in shops, a skirting and a picture rail at home
    c = wallC * 0.82;
    float y = h.y + sill, zf = -h.z;
    if (shop > 0.5) { float iz = floor(zf / 0.3), iy = floor(y / 0.45); if (y > 0.3 && y < 2.2) { float sk = gh21(vec2(iz, iy) + seed), sj = floor(zf / 0.1), sg = 0.7 + 0.45 * gh21(vec2(sj, iy)); c = (sk < 0.25 ? vec3(0.66, 0.22, 0.16) : sk < 0.5 ? vec3(0.78, 0.6, 0.3) : sk < 0.7 ? vec3(0.26, 0.4, 0.32) : sk < 0.85 ? vec3(0.76, 0.7, 0.6) : vec3(0.24, 0.32, 0.46)) * sg; if (fract(y / 0.45) > 0.8 || fract(zf / 0.1) < 0.1) c = vec3(0.24, 0.18, 0.14); else if (fract(y / 0.45) > 0.42 + 0.3 * gh21(vec2(sj + 2.0, iy))) c = vec3(0.17, 0.14, 0.12); } }
    else if (y < 0.12) c = vec3(0.85); else if (y > 1.35 && y < 1.95 && fract(zf / 1.6 + seed) < 0.35) c = vec3(0.3, 0.32, 0.36);
  }
  float depth = clamp(-h.z / D, 0.0, 1.0);
  // daylight comes in through the window and fades towards the back; at night the lamps light it evenly
  float day = uDay * (0.34 - 0.16 * depth) * (shop > 0.5 ? 1.1 : 1.0);
  // warm light indoors, brighter near the ceiling lamp and falling off into the corners (2026-12-15)
  vec3 lamp = (shop > 0.5 ? vec3(1.0, 0.84, 0.6) : warmOf(seed)) * lit * (1.12 - 0.35 * depth);
  lamp *= mix(1.0, 0.45 + 0.75 * exp(-0.35 * dot(h - vec3(sz.x * 0.5, y1, -D * 0.5), h - vec3(sz.x * 0.5, y1, -D * 0.5)) * 0.35), 0.75);
  if (shop < 0.5) {
    float pk = gh21(vec2(seed, 27.0));
    // a few dark rooms have a TV on: a soft glow that breathes over 7 to 12 seconds, each in its own time (whole turns per
    // 1000 s, where uTime starts again); uCalm = 1 (reduced motion) holds it still. Nothing in a window may change faster.
    if (lit < 0.5 && pk > 0.9) lamp += vec3(0.34, 0.45, 0.72) * uNight * (0.62 + 0.13 * (1.0 - uCalm) * sin(6.2832 * (uTime * 0.001 * floor(82.0 + 55.0 * gh21(vec2(seed, 29.0))) + seed)));
    else if (surf == 0 && lit > 0.5 && pk > 0.6) {   // someone standing in the room, swaying a little
      float sx = (h.x - (sz.x * (0.25 + 0.5 * gh21(vec2(seed, 28.0))) + 0.12 * (1.0 - uCalm) * sin(uTime * 0.7 + seed * 50.0))), sy = h.y + sill;
      float who = max(1.0 - smoothstep(0.1, 0.13, length(vec2(sx, (sy - 1.62) * 0.85))), (1.0 - smoothstep(0.17, 0.22, abs(sx) + max(0.0, sy - 1.25) * 0.35)) * step(sy, 1.46));
      lamp *= 1.0 - 0.8 * who;
    }
  }
  return c * (day + lamp * 0.85);
}

// a shop window (cft-windows.js), a small stage you look into: letters on the pane, things hanging 0.34 m behind it, things on the
// ledge at 0.17 m, the display at 0.6 m, the ledge they stand on (1.05 m deep, with their shadows), the counter and the keeper 2 m in, the
// shop's back wall at 3.1 m. Front to back, and it stops as soon as nothing behind can be seen. kind = the shop, gBay = which bay of the
// house: neighbours show different displays. p, sz, d as in room(); dw = the size of the display, b0 = where its foot is; gx, gy = metres per pixel
const float SHOP_BACKS[SHOPN] = float[](SHOP_BACKLIST), SHOP_MAIN[SHOPN] = float[](SHOP_MAINLIST), SHOP_NUM[SHOPN] = float[](SHOP_NUMLIST); const vec4 SHOP_LEDGE[SHOPN] = vec4[](SHOP_LEDGELIST);
float gBay = 0.0;
vec4 winPic(vec2 u, float layer, vec2 a, vec2 b) { return textureGrad(shopTex, vec3(u, layer), a, b); }
void under(inout vec4 acc, vec4 f, vec3 light) { acc += (1.0 - acc.a) * vec4(f.rgb * light, f.a); }
vec3 shopRoom(vec2 p, vec2 sz, vec3 d, float sill, float seed, float lit, int kind, vec2 dw, float b0, vec2 gx, vec2 gy, bool door) {
  d.z = min(d.z, -0.05); vec2 sl = d.xy / -d.z;                    // metres sideways and up per metre into the shop
  const float D = 3.1, TOP = 2.95, H = 2.35; const vec2 BW = vec2(5.4, 2.95);
  float day = uDay, LY = b0 + 0.07, h1 = gh21(vec2(seed, 51.0)), h2 = gh21(vec2(seed, 52.0)), h3 = gh21(vec2(seed, 53.0)); vec3 lamp = vec3(1.0, 0.88, 0.68) * lit; vec4 acc = vec4(0.0);
  vec2 pw = vec2(dw.x, H), ax = gx / pw, ay = gy / pw;
  if (door) under(acc, winPic(vec2((clamp(p.x / sz.x, 0.02, 0.98) + floor(h1 * 4.0)) * 0.25, clamp(p.y / H, 0.0, 0.995)), SHOP_DOOR, ax * 0.25 * vec2(dw.x / sz.x, 1.0), ay * 0.25), vec3(day * 0.62) + lamp);
  else {
    float ledgeT = d.y < 0.0 ? (LY - p.y) / d.y * -d.z : 9.0, top = b0 + H; vec2 q; vec4 f;
    float var = floor(mod(gBay + floor(h2 * 1.99), SHOP_NUM[kind])), hang = h3 < 0.14 ? 2.0 : step(0.57, h3); bool frontB = fract(h1 * 7.0) < 0.5;
    if (hang > 1.5) { q = vec2(p.x / dw.x, (p.y - (top - 0.86)) / 0.7833); if (q.y > 0.004 && q.y < 0.996) under(acc, winPic(vec2(q.x, (q.y + 2.0 - floor(h1 * 3.0)) / 3.0), SHOP_GLASS, ax, ay), vec3(day * 0.66 + 0.04) + lamp * 0.8); }
    q = p + sl * 0.17; q = vec2(q.x / dw.x, (q.y - LY) / 0.3917 + 0.035);
    if (kind == 8 && !frontB) q.x = fract(q.x - uTime * 0.03 * (1.0 - uCalm));   // the toy train goes round (30 whole laps per 1000 s)
    if (q.y > 0.01 && q.y < 0.95 && q.x > 0.0 && q.x < 1.0) under(acc, winPic(vec2(q.x, (q.y + (frontB ? 0.0 : 1.0)) / 6.0), SHOP_SHEET + float(kind), ax, ay), vec3(day * 0.68) + lamp * 1.02);
    if (acc.a < 0.99 && hang < 1.5) {                                  // hanging things sway a hair, each window in its own time
      q = p + sl * 0.34; float v = (top - q.y) / 0.7833; q.x += 0.012 * v * (1.0 - uCalm) * sin(6.2832 * (uTime * 0.001 * floor(150.0 + 60.0 * h1) + h2));
      if (v < 0.965 && q.x > 0.0 && q.x < dw.x) under(acc, winPic(vec2(q.x / dw.x, (3.0 - hang - max(v, 0.012)) / 3.0), SHOP_SHEET + float(kind), ax, ay), vec3(day * 0.62) + lamp * (1.0 + 0.2 * uNight));
    }
    if (acc.a < 0.99) { q = p + sl * 0.6; q = vec2(q.x / dw.x, (q.y - LY) / H + 0.0209); if (q.x > 0.0 && q.x < 1.0 && q.y > 0.002 && q.y < 0.998) under(acc, winPic(q, SHOP_MAIN[kind] + var, ax, ay), (vec3(day * 0.62) + lamp) * (0.94 + 0.12 * q.y)); }
    if (acc.a < 0.99 && ledgeT < 1.05) {                               // the ledge: boards, tiles, cloth or moss, and the shadows of what stands on it
      vec4 L = SHOP_LEDGE[kind]; float x = p.x + sl.x * max(ledgeT, 0.0), px = max(length(gx), length(gy)) * (1.0 + 3.0 * abs(d.z / d.y)), fine = 1.0 - smoothstep(0.01, 0.05, px); vec3 c = L.rgb; vec2 w = vec2(x, ledgeT);
      if (ledgeT < 0.0) c *= 0.55;                                     // its front edge
      else {
        if (L.a < 0.5) c *= 0.96 + 0.08 * fine * gn2(w * vec2(9.0, 3.0)); else if (L.a < 1.5) { float b = floor(w.y / 0.15); c *= (0.88 + 0.2 * gh21(vec2(b, floor(x / 1.3 + b * 0.37)))) * (1.0 - 0.45 * fine * (1.0 - smoothstep(0.0, 0.05, fract(w.y / 0.15)))) * (0.95 + 0.1 * fine * gn2(w * vec2(3.0, 60.0))); }
        else if (L.a < 2.5) c = mix(c * 0.93, mix(c, vec3(1.0), 0.55), mix(0.5, mod(floor(x / 0.2) + floor(w.y / 0.2), 2.0), fine)); else c *= 0.8 + 0.4 * mix(0.5, gn2(w * 34.0), fine);
        float sh = 0.75 * textureLod(shopTex, vec3(clamp((x - 0.03) / dw.x, 0.0, 1.0), 0.045, SHOP_MAIN[kind] + var), 4.0).a * exp(-abs(ledgeT - 0.62) * 5.5);
        if (kind != 8) sh = max(sh, 0.65 * textureLod(shopTex, vec3(clamp((x - 0.02) / dw.x, 0.0, 1.0), (frontB ? 0.02 : 0.1867), SHOP_SHEET + float(kind)), 3.0).a * exp(-abs(ledgeT - 0.2) * 13.0));
        float pool = abs(fract(x / dw.x * 3.0) - 0.5) * 2.0; c *= (1.0 - 0.75 * sh) * (1.08 - 0.3 * pool * pool);
      }
      under(acc, vec4(c, 1.0), vec3(day * 0.6) + lamp * 0.95);
    }
    if (acc.a > 0.99) return acc.rgb;
  }
  vec2 hb = p + sl * 2.0; hb.y += sill; vec2 ru = vec2(fract(hb.x / BW.x + seed * 3.0), hb.y / BW.y), bx = gx * 1.3 / BW, by = gy * 1.3 / BW;
  if (hb.y > 0.0 && hb.y < TOP) under(acc, winPic(vec2(clamp(ru.x, 0.003, 0.997), clamp(ru.y, 0.002, 0.99)), SHOP_ROOM + SHOP_BACKS[kind], bx, by), vec3(day * 0.34) + lamp * 0.84);
  if (acc.a > 0.99) return acc.rgb;
  hb = p + sl * D; hb.y += sill; float dep = 1.0; vec3 c;
  if (hb.y > TOP || hb.y < 0.0) {        // the ceiling with a row of lamps, the floor with big tiles
    float t = ((hb.y > TOP ? TOP : 0.0) - (p.y + sill)) / d.y; vec3 h = vec3(p, 0.0) + d * t; dep = clamp(-h.z / D, 0.0, 1.0);
    if (hb.y > TOP) c = vec3(0.86, 0.84, 0.8) + 0.9 * (0.3 + lit) * (1.0 - smoothstep(0.1, 0.3, length(vec2(fract(h.x / 1.5) * 1.5 - 0.75, h.z + D * 0.5))));
    else { vec2 tq = fract(vec2(h.x, h.z) / 0.6); c = mix(vec3(0.62, 0.52, 0.42), vec3(0.72, 0.7, 0.68), step(0.5, h3)) * (0.9 + 0.1 * step(0.04, min(tq.x, tq.y))); }
  } else c = winPic(vec2(clamp(fract(hb.x / BW.x + seed * 3.0), 0.003, 0.997), clamp(hb.y / TOP, 0.01, 0.99)), SHOP_BACK + SHOP_BACKS[kind], bx * 1.25, by * 1.25).rgb;
  under(acc, vec4(c, 1.0), vec3(day * (0.42 - 0.19 * dep)) + lamp * (0.9 - 0.2 * dep));
  return acc.rgb;
}

// what a window reflects: the reflected ray keeps the view ray's height, so looking up at a window shows the sky,
// looking along the street shows the buildings opposite (darker), looking down shows the street
vec3 reflSky(vec3 vt) {
  float ry = -vt.y;
  vec3 sky = mix(uSkyLow, uSkyTop, clamp(ry * 1.6, 0.0, 1.0));
  vec3 city = mix(vec3(0.24, 0.23, 0.25), uSkyLow * 0.5, 0.3);
  return mix(city, sky, smoothstep(-0.02, 0.22, ry)) * (0.9 - 0.3 * uNight);
}
// Real reflections in the windows (2026-12-30): the ray that bounces off a pane goes to a street across the road worked out on
// the spot (houses 9 m wide, each its own height, colour and rows of windows), and over their roofs to the sky with its clouds
// and the sun. Every pane hangs a hair crooked, like real ones, so no two show the same piece and one here and there flashes in
// the sun. yh = metres above the street, dist = metres to your eye, fw = metres a pixel covers. No picture is drawn twice for it.
vec3 reflCity(vec3 V, vec3 N, vec3 T, float yh, float fw, float pane, float dist) {
  vec3 n2 = normalize(N + T * (gh21(vec2(pane, 61.0)) - 0.5) * 0.05 + vec3(0.0, (gh21(vec2(pane, 62.0)) - 0.5) * 0.045, 0.0));
  n2 = normalize(n2 + T * (gn2(vWP.xy * 1.9 + vWP.z * 1.9) - 0.5) * 0.012);          // old glass is not flat
  vec3 R = reflect(-V, n2); float rn = max(dot(R, N), 0.03), far = 17.0 / rn, y = yh + R.y * far, u = dot(vWP, T) + dot(R, T) * far;
  float px = fw * (1.0 + far / max(dist, 1.0)), id = floor(u / 9.0), h1 = gh21(vec2(id, 71.0)), h2 = gh21(vec2(id, 72.0)), top = 7.0 + 8.0 * h1, soft = 1.0 - smoothstep(1.5, 9.0, px);
  float up = clamp(R.y, 0.0, 1.0); vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.02, 0.75, up));
  vec2 cu = R.xz / (up + 0.16) * 1.25 + vec2(uTime * 0.011, uTime * 0.006); float cl = gn2(cu) * 0.55 + gn2(cu * 2.1 + 4.0) * 0.3 + gn2(cu * 4.3) * 0.15;
  sky = mix(sky, vec3(1.0, 0.99, 0.97) * (0.35 + 0.65 * uDay) * mix(vec3(1.0), uSunCol.rgb, 0.4), smoothstep(0.5, 0.72, cl) * 0.8 * smoothstep(0.02, 0.2, up) * (1.0 - 0.8 * uNight));
  float s = max(dot(R, uSunD.xyz), 0.0), s2 = s * s; s2 *= s2; s2 *= s2; s2 *= s2;
  sky += uSunCol.rgb * uSunD.w * (0.35 * s2 + 7.0 * smoothstep(0.9988, 0.9996, s));
  vec3 wall = mix(vec3(0.5, 0.29, 0.22), h2 < 0.5 ? vec3(0.6, 0.56, 0.5) : vec3(0.42, 0.4, 0.4), step(0.35, h2)) * (0.75 + 0.4 * h1);
  vec2 wq = vec2(fract(u / 2.25) * 2.25, mod(y, 3.3)); float win = step(0.6, wq.x) * step(wq.x, 1.65) * step(0.9, wq.y) * step(wq.y, 2.6) * step(0.0, y);
  wall = mix(wall * 0.86, mix(wall, mix(vec3(0.2, 0.25, 0.32), vec3(1.0, 0.74, 0.42), uNight * step(0.55, gh21(vec2(floor(u / 2.25), floor(y / 3.3))))), win), soft);
  float lit = 0.42 + 0.58 * clamp(dot(uSunD.xyz, -N) * 1.6, 0.0, 1.0);   // the far side of the street in the sun or in its own shade
  wall *= mix(vec3(0.1, 0.11, 0.17), mix(vec3(1.0), uSunCol.rgb, 0.5 * lit) * lit, uDay) + win * soft * uNight * 0.7;
  if (y < 0.0) wall = vec3(0.3, 0.3, 0.32) * (0.12 + 0.55 * uDay);
  return mix(wall, sky, smoothstep(top - 0.05 - px, top + 0.05 + px, y)) * (0.95 - 0.35 * uNight);
}
float gOpen = 0.0;   // 1 = a window, a door, a shopfront: no ivy there (see ivy())
// The bottom of a house (2026-12-27, the user: "the bottom of the houses is too plain"): the base course cft-world sets in front
// of the wall (vWA.x = 7 + the wall's style, vWA.z = its height). Cut stone, field stone, dark brick or scored cement by house,
// a moulded cap with its shadow, cellar windows with bars, air bricks, and dirt, damp and moss rising from the ground.
void footing(vec3 base, float H, int fst) {
  float seed = floor(vWA.y + 0.5); vec2 cell = vFU * 4.0, ci = floor(cell); vec2 m = vec2(cell.x * CW, cell.y * FH); float qx = fract(cell.x) * CW, y = m.y;
  float fw = max(fwidth(m.x), fwidth(m.y)), detail = 1.0 - smoothstep(0.012, 0.05, fw), k = gh21(vec2(seed, 61.0));
  vec3 alb = base, nt = vec3(0.0, 0.0, 1.0), emi = vec3(0.0); float rough = 0.9;
  if (fst == 4 || k < 0.3) {                                   // field stone: round stones in pale mortar
    vec2 p = m / vec2(0.34, 0.24), ip = floor(p), fp = fract(p); float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0), dl = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = vec2(gh21(ip + g + seed), gh21(ip + g + seed + 41.0)) * 0.7 + 0.15; vec2 r = g + o - fp; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = ip + g; dl = r; } else if (d < d2) d2 = d; }
    float e = sqrt(d2) - sqrt(d1), face = smoothstep(0.05, 0.16, e); float h1 = gh21(id + 7.0), h2 = gh21(id + 19.0);
    vec3 sc = mix(vec3(0.42, 0.4, 0.38), vec3(0.6, 0.52, 0.42), h1); if (h2 > 0.8) sc = vec3(0.45, 0.33, 0.28); sc *= 0.75 + 0.4 * h2;
    alb = mix(vec3(0.6, 0.57, 0.52) * 0.8, mix(sc, base, 0.25) * (0.86 + 0.28 * gn2(m * 24.0)), mix(0.8, face, detail)); nt = normalize(vec3(-dl * 0.95 * detail * face, 1.0));
  } else if (fst <= 1 && k < 0.6) {                             // dark brick, the top row standing up
    float vr, up = step(H - 0.33, y); float hh = wallH(0, up > 0.5 ? vec2(y - H, m.x) : m, vr); alb = mix(vec3(0.5, 0.47, 0.43), base * vec3(0.85, 0.7, 0.62) * vr, mix(0.8, hh, detail)); nt = normalize(vec3(0.0, (hh - 0.5) * 0.12 * detail, 1.0));
  } else {                                                     // cut stone (or cement scored to look like it)
    float row = floor(y / 0.24), bx = m.x / 0.62 + mod(row, 2.0) * 0.5; vec2 f = vec2(fract(bx) * 0.62, fract(y / 0.24) * 0.24), e2 = min(f, vec2(0.62, 0.24) - f); float e = min(e2.x, e2.y), id = gh21(vec2(floor(bx), row) + seed);
    float j = smoothstep(0.006, 0.014, e), cut = 1.0 - smoothstep(0.014, 0.05, e); alb = base * (0.8 + 0.34 * id) * mix(1.0, 0.62 + 0.38 * j, detail) * (0.9 + 0.2 * gn2(m * 17.0)); if (fst != 2) alb *= 0.88 + 0.24 * gfbm(m * 9.0 + id * 40.0);
    vec2 s = e2.x < e2.y ? vec2(f.x < 0.31 ? -1.0 : 1.0, 0.0) : vec2(0.0, f.y < 0.12 ? -1.0 : 1.0); nt = normalize(vec3(s * cut * 0.75 * detail + (vec2(gn2(m * 21.0), gn2(m * 21.0 + 5.0)) - 0.5) * 0.5 * detail, 1.0));
  }
  if (H > 0.55) {                                              // a cellar window every other bay or so, an air brick here and there
    float bk = gh21(ci * 1.3 + seed * 3.0); vec2 w = vec2(abs(qx - CW * 0.5), y - 0.17);
    if (bk < 0.42 && w.x < 0.52 && w.y > -0.06 && w.y < 0.36) {
      bool in_ = w.x < 0.44 && w.y > 0.0 && w.y < 0.29;
      if (!in_) { alb = mix(base, vec3(0.8, 0.77, 0.7), 0.65) * (0.9 + 0.1 * gn2(m * 20.0)); nt = normalize(vec3(0.0, w.y > 0.29 ? 0.4 : -0.3, 1.0)); }
      else { float bar = abs(fract(qx / 0.125) - 0.5) * 0.125; float lt = step(0.66, gh21(ci + seed * 9.0)) * smoothstep(0.3, 0.7, uNight); alb = vec3(0.03, 0.035, 0.04); rough = 0.12; emi = lt * vec3(1.0, 0.68, 0.34) * (0.35 + 0.65 * w.y / 0.29) * 0.8 + vec3(0.05, 0.065, 0.08) * uDay * (1.0 - w.y); 
        if (w.x > 0.4 || w.y < 0.03 || w.y > 0.255) { alb = vec3(0.5, 0.47, 0.42); emi = vec3(0.0); rough = 0.6; } else if (bar < 0.011) { alb = vec3(0.07); emi = vec3(0.0); rough = 0.5; } alb *= 0.55 + 0.45 * (1.0 - smoothstep(0.2, 0.29, w.y)); emi *= 1.0 - 0.5 * smoothstep(0.2, 0.29, w.y); }
    } else if (bk > 0.86 && w.x < 0.13 && w.y > 0.08 && w.y < 0.22) { float sl = fract((w.y - 0.08) / 0.028); alb = vec3(0.16, 0.13, 0.12) * (0.5 + 0.9 * step(0.45, sl)); nt = vec3(0.0, 0.3, 1.0); }
  }
  float cap = H - y;                                           // the moulded cap, its drip edge and the shadow under it
  if (cap < 0.085) { alb = mix(base, vec3(0.8, 0.77, 0.71), 0.55) * (0.9 + 0.16 * gn2(m * 13.0)) * (0.93 + 0.07 * step(0.012, abs(fract(m.x / 1.2) - 0.5) * 1.2 - 0.0)); nt = normalize(vec3(0.0, cap < 0.03 ? 0.8 : cap > 0.065 ? -0.7 : 0.0, 1.0)); emi = vec3(0.0); rough = 0.85; }
  else alb *= 0.6 + 0.4 * smoothstep(0.085, 0.17, cap);
  float n = gn2(m * vec2(1.7, 3.0) + seed), up = 1.0 - smoothstep(-0.05, 0.24 + 0.3 * n, y);
  alb = mix(alb, alb * vec3(0.44, 0.4, 0.33), up * 0.8);        // splashed earth
  float ms = smoothstep(0.5, 0.75, gfbm(m * vec2(2.3, 3.4) + seed * 5.0) + 0.3 * up - 0.12); alb = mix(alb, mix(vec3(0.15, 0.22, 0.07), vec3(0.34, 0.4, 0.15), gn2(m * 33.0)), ms * 0.6);
  alb *= 1.0 - 0.3 * smoothstep(0.55, 0.8, gn2(vec2(m.x * 9.0 + seed, y * 0.7)));
  gAlb = alb; gRough = rough; gMetal = 0.0; gEmi = emi; gNT = nt;
}
// The triangle under a slanted roof (2026-12-31, the user: "there is no brick or window, just a plain flat surface of color").
// The wall's own brick, boards or plaster simply carry on (same grid as the wall below), and over it, by house: 1 half-timber,
// 2 fish-scale shingles, 3 boards and battens, 4 a diamond pattern in darker bricks; and an attic window (GWIN in cft-world):
// 1 round, 2 arched, 3 sash, 4 twin sash, 5 half round, 6 a louvred vent. cft-world gable() packs what it needs into vWA:
// x = 20 + style + 10 * pattern · y = seed + 1000 * (metres per wall metre * 32 + 64 * window scale * 10)
// z = -(1000 + twice the bay the middle is at + 64 * window + 512 * the window's height * 20)
float gableShape(int k, vec2 p, vec2 h) {   // metres outside the opening (negative = in it)
  if (k == 1) return length(p) - h.x;
  if (k == 2) { float y = p.y - (h.y - h.x); return y > 0.0 ? length(vec2(p.x, y)) - h.x : max(abs(p.x) - h.x, -p.y - h.y); }
  if (k == 5) return max(length(p + vec2(0.0, h.y)) - h.x, -p.y - h.y);
  vec2 d = abs(p) - h; return max(d.x, d.y);
}
void gableEnd(vec3 base, vec3 alb, vec3 nt, float rough, vec2 m, float seed, float fw, vec3 V, vec3 N, vec3 T, vec3 vt) {
  float yc = floor(floor(vWA.y + 0.5) / 1000.0 + 0.0005), sc = floor(yc / 64.0) * 0.1, asp = (yc - 64.0 * floor(yc / 64.0)) / 32.0;
  float z = floor(-vWA.z - 999.5), hq = floor((z + 0.25) / 512.0), r = z - 512.0 * hq, kq = floor((r + 0.25) / 64.0), cx = (r - 64.0 * kq) * 0.5;
  int kind = int(kq + 0.5), inf = int((vWA.x - 19.5) / 10.0);
  vec2 g = vec2((m.x / CW - cx) * CW * asp, m.y - hq / 20.0);       // real metres from the middle of the window
  float detail = 1.0 - smoothstep(0.012, 0.045, fw), mid = 1.0 - smoothstep(0.06, 0.25, fw), tk = gh21(vec2(seed, 81.0)), pk = gh21(vec2(seed, 82.0));
  vec3 trim = tk < 0.6 ? vec3(0.9, 0.87, 0.8) : tk < 0.75 ? vec3(0.2, 0.3, 0.25) : tk < 0.88 ? vec3(0.27, 0.17, 0.12) : vec3(0.2, 0.25, 0.35);
  vec3 paint = pk < 0.2 ? vec3(0.45, 0.55, 0.43) : pk < 0.4 ? vec3(0.36, 0.47, 0.56) : pk < 0.55 ? vec3(0.72, 0.54, 0.28) : pk < 0.7 ? vec3(0.56, 0.27, 0.2) : pk < 0.85 ? vec3(0.8, 0.75, 0.64) : mix(base, vec3(0.6), 0.2);
  vec2 dim = (kind == 1 ? vec2(0.95) : kind == 2 ? vec2(0.95, 1.35) : kind == 3 ? vec2(0.9, 1.15) : kind == 4 ? vec2(1.7, 1.1) : kind == 5 ? vec2(1.6, 0.8) : vec2(0.6)) * sc * 0.5;
  float metal = 0.0; vec3 emi = vec3(0.0); float dirt = 0.85 + 0.2 * gfbm(m * vec2(0.9, 0.5) + seed);
  if (inf == 1) {                      // half-timber: plaster between dark oak beams
    float hy = dim.y + 0.24, d = abs(fract(g.x / 0.92 + 0.5) - 0.5) * 0.92 - 0.07;                      // posts
    d = kind > 0 && abs(g.y) < hy && abs(g.x) < 0.46 * ceil(dim.x / 0.46 + 0.35) - 0.02 ? 9.0 : d;                 // none behind the window
    d = min(d, abs(abs(g.y) - hy) - 0.075); d = min(d, abs(g.y + hy + 1.15) - 0.075);                              // rails
    float br = abs(g.y) < hy ? (abs(g.x) - dim.x - 0.75 - 0.75 * (g.y + hy)) : (g.y < -hy ? abs(fract(g.x / 1.84) - 0.5) * 1.84 - 0.46 - 0.4 * (g.y + hy + 0.55) : 9.0);
    d = min(d, abs(br) * 0.78 - 0.055);                                                                    // braces
    float wood = 1.0 - smoothstep(-0.004, 0.004 + fw * 0.7, d), gr = gn2(vec2(m.x * 34.0 + gn2(m * 3.0) * 4.0, m.y * 5.0));
    vec3 pl = vec3(0.86, 0.8, 0.68) * (0.86 + 0.2 * gfbm(m * 6.0)) * dirt, wd = vec3(0.2, 0.13, 0.085) * (0.7 + 0.6 * mix(0.5, gr, detail));
    pl *= 1.0 - 0.32 * mid * (1.0 - smoothstep(0.0, 0.05, d));                                             // the beams stand out a little
    alb = mix(pl, wd, wood); nt = normalize(vec3(0.0, (gr - 0.5) * 0.3 * wood * detail, 1.0)); rough = 0.88;
  } else if (inf == 2) {               // fish-scale shingles, each with its own shade and a shadow under its round lip
    const float RH = 0.145, SW = 0.2; float row = floor(m.y / RH), ly = m.y - row * RH, rx = m.x * asp, xf = fract(rx / SW + 0.5 * mod(row, 2.0)) - 0.5;
    float lip = 0.1 - sqrt(max(0.0, 0.01 - xf * xf * SW * SW)), own = step(lip, ly), rr = own > 0.5 ? row : row - 1.0;
    float id = floor(rx / SW + 0.5 * mod(rr, 2.0)), h1 = gh21(vec2(id, rr) + seed);
    float sh = own > 0.5 ? 1.0 + 0.14 * (1.0 - smoothstep(0.0, 0.03, ly - lip)) : 0.5 + 0.5 * smoothstep(0.0, 0.05, lip - ly);
    alb = paint * mix(1.0, (0.8 + 0.34 * h1) * sh, mid) * dirt * (0.94 + 0.12 * gn2(m * vec2(60.0, 6.0)));
    nt = normalize(vec3((h1 - 0.5) * 0.14 * mid, own > 0.5 ? -0.5 * (1.0 - smoothstep(0.0, 0.03, ly - lip)) * detail : 0.12 * detail, 1.0)); rough = 0.76;
  } else if (inf == 3) {               // boards and battens
    float bx = (abs(fract(g.x / 0.27) - 0.5)) * 0.27, bat = 1.0 - smoothstep(0.022, 0.026 + fw * 0.5, bx), h1 = gh21(vec2(floor(g.x / 0.27 + 0.5), seed));
    float gr = gn2(vec2(m.x * 70.0, m.y * 3.0 + h1 * 40.0)); alb = paint * (0.86 + 0.18 * h1) * (0.88 + 0.2 * mix(0.5, gr, detail)) * dirt;
    alb *= 1.0 - 0.42 * mid * (1.0 - bat) * (1.0 - smoothstep(0.026, 0.05, bx)); alb *= 1.0 + 0.1 * bat;
    nt = normalize(vec3(bat * detail * step(0.012, bx) * 0.7 * sign(fract(g.x / 0.27) - 0.5), 0.0, 1.0)); rough = 0.78;
  } else if (inf == 4) {               // diamonds of burnt bricks
    vec2 b = vec2(floor(m.x / 0.225 + mod(floor(m.y / 0.075), 2.0) * 0.5) + 0.5 - mod(floor(m.y / 0.075), 2.0) * 0.5, floor(m.y / 0.075)); b *= vec2(0.225, 0.075); b.x = (b.x / CW - cx) * CW * asp;
    float dd = abs(abs(fract(b.x / 1.5 + 0.5) - 0.5) * 1.5 - abs(fract(b.y / 1.2) - 0.5) * 1.5); alb = mix(alb, alb * vec3(0.4, 0.36, 0.38), (1.0 - smoothstep(0.1, 0.12, dd)) * mid);
  }
  if (kind > 0) {
    float d = gableShape(kind, g, dim); vec2 dir = normalize(kind == 1 ? g : kind == 5 ? g + vec2(0.0, dim.y) : abs(g.x) / dim.x > abs(g.y) / dim.y ? vec2(sign(g.x), 0.001) : vec2(0.001, sign(g.y)));
    alb *= 1.0 - 0.45 * (1.0 - smoothstep(0.02, 0.16, gableShape(kind, g + vec2(0.0, 0.07), dim + 0.13))) * step(0.12, d);   // its shadow on the wall
    if (d < 0.125) { alb = trim * (0.9 + 0.1 * gn2(m * 18.0)); rough = 0.7; nt = normalize(vec3(dir * (d > 0.1 ? 0.6 : d < 0.02 ? -0.5 : 0.0) * detail, 1.0)); }
    if (kind > 1 && kind < 6 && abs(g.x) < dim.x + 0.2 && g.y < -dim.y && g.y > -dim.y - 0.13) { alb = trim * 0.96; nt = normalize(vec3(0.0, g.y > -dim.y - 0.03 ? 0.7 : -0.2, 1.0)); rough = 0.7; }
    if (d < 0.0) {
      gOpen = 1.0; vec2 pg = g - vt.xy / max(vt.z, 0.08) * 0.1; float di = gableShape(kind, pg, dim); nt = vec3(0.0, 0.0, 1.0);
      if (kind == 6) { float sl = fract(g.y / 0.075); alb = trim * mix(0.6, 0.25 + 0.75 * smoothstep(0.15, 0.75, sl), mid); nt = vec3(0.0, -0.5 * detail, 1.0); rough = 0.7; }
      else if (di > 0.0) { alb = trim * 0.45; rough = 0.9; }
      else {
        float mu = kind == 1 ? min(abs(pg.x), abs(pg.y)) : kind == 2 ? min(abs(pg.x), abs(pg.y - (dim.y - dim.x))) : kind == 3 ? min(abs(pg.y) - 0.012, abs(pg.x) + 0.004) : kind == 4 ? min(abs(pg.x) - 0.035, min(abs(pg.y) - 0.008, abs(abs(pg.x) - dim.x * 0.52) + 0.004)) : 9.0;
        if (kind == 5) { vec2 q = pg + vec2(0.0, dim.y); float rr = length(q), an = atan(q.x, q.y); mu = min(abs(fract(an / 0.6283 + 0.5) - 0.5) * 0.6283 * rr, abs(rr - dim.x * 0.42)); if (rr < dim.x * 0.42) mu = 9.0; }
        if (di > -0.055 || mu < 0.02) { alb = mix(trim, vec3(0.9, 0.88, 0.83), step(0.6, tk) * 0.8); rough = 0.5; }
        else {
          float ws = gh21(vec2(seed, 83.0)) + (kind == 4 ? step(0.0, g.x) * 0.37 : 0.0), lit = step(gh21(vec2(ws, 84.0)), 0.6) * smoothstep(0.3, 0.7, uNight);
          vec3 rc = room(pg + dim, dim * 2.0, -vt, 0.55, ws, lit, 0.0); alb = vec3(0.02); rough = 0.03;
          float fres = 0.08 + 0.5 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 4.0); vec3 sky = reflSky(vt);
          if (uGlass > 0.5) { fres = 0.46 - 0.32 * lit + 0.6 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 4.0); sky = reflCity(V, N, T, m.y, fw, ws, distance(cameraPosition, vWP)); }
          emi = rc * (1.0 - fres) + sky * fres;
        }
      }
    }
  }
  gAlb = alb; gRough = rough; gMetal = metal; gEmi = emi; gNT = nt;
}
void facade0(vec3 base) {
  bool gab = vWA.x > 19.5;                            // the triangle under a slanted roof (cft-world gable)
  if (vWA.x > 6.5 && !gab) { footing(base, vWA.z, int(vWA.x - 6.5)); gOpen = step(gRough, 0.7); return; }
  int st = int(vWA.x + 0.5); if (gab) st -= 10 * (st / 10);
  float seed = floor(vWA.y + 0.5), shopBand = gab ? 0.0 : vWA.z; if (gab) seed -= 1000.0 * floor((seed + 0.5) / 1000.0);   // rounded: an interpolated varying wobbles in the last bits, and the hashes would turn that into noise
  vec3 N = normalize(vWN);
  vec3 T = normalize(vec3(N.z, 0.0, -N.x));
  vec3 V = normalize(cameraPosition - vWP);
  vec3 vt = vec3(dot(V, T), V.y, dot(V, N));
  vec2 cell = vFU * 4.0;
  vec2 ci = floor(cell);
  vec2 m = vec2(cell.x * CW, cell.y * FH);          // metres along / up the wall
  vec2 q = vec2(fract(cell.x) * CW, fract(cell.y) * FH);  // metres inside this bay + floor
  float fw = max(fwidth(m.x), fwidth(m.y));          // metres per pixel: fade fine detail far away
  float detail = 1.0 - smoothstep(0.012, 0.045, fw);
  vec2 sgx = dFdx(m), sgy = dFdy(m); int shopK = clamp(int(shopBand + 0.5) - 1, 0, SHOPN - 1); gBay = ci.x + floor(gh21(vec2(seed, 81.0)) * 6.0) + 64.0;
  float vr;
  // ---- the wall
  float hh = wallH(st, m, vr);
  vec3 alb = base;
  vec3 nt = vec3(0.0, 0.0, 1.0);
  float rough = 0.88;
  // the photographed wall (2026-12-15, WALL_TEX): colour, normal and roughness of real brick, plaster, concrete, boards, stone
  int wl = clamp(st, 0, 5);
  vec2 wuv = m / wScale[wl] + vec2(gh21(vec2(seed, 31.0)), st == 4 || st <= 1 ? 0.0 : gh21(vec2(seed, 32.0)));
  vec3 wc = texture(wallTex, vec3(wuv, float(wl))).rgb, wn = texture(wallNrm, vec3(wuv, float(wl))).rgb;
  if (st != 6 && wOn > 0.5) {
    vec3 wm = wMean[wl];
    float lb = dot(base, vec3(0.3333)), lm = max(dot(wm, vec3(0.3333)), 0.02);
    vec3 own = base * mix(vec3(1.0), wc / wm, st == 2 ? 1.0 : 0.9), photo = wc * lb / lm;   // the house's paint on the photo's relief / the photo's own colours
    alb = mix(own, photo, st <= 1 ? 0.5 : st == 5 ? 0.45 : 0.2);
    nt = vec3((wn.xy * 2.0 - 1.0) * (st == 2 || st == 3 ? 1.3 : 1.1) * (1.0 - smoothstep(0.03, 0.12, fw)), 1.0); nt = normalize(nt);
    rough = clamp(wn.b, 0.45, 1.0);
    // dirt, wear and water (metres along / up the wall): soot rising from the street, streaks running down from every
    // floor line, salt and patches on masonry, hairline cracks in plaster and concrete
    float big = gfbm(m * vec2(0.31, 0.17) + seed * 17.0);
    alb *= 0.78 + 0.34 * big;
    float run = gn2(vec2(m.x * 5.5 + seed * 3.0, m.y * 0.22)) * 0.6 + gn2(vec2(m.x * 15.0, m.y * 0.5 + seed)) * 0.4;
    float below = 1.0 - fract(cell.y);                       // 0 just under a floor line .. 1 at the floor
    alb *= 1.0 - 0.34 * smoothstep(0.52, 0.8, run) * (1.0 - below * 0.6) * (0.4 + 0.6 * big);
    alb = mix(alb, alb * vec3(0.5, 0.47, 0.43), (1.0 - smoothstep(0.1, 1.5 + 0.8 * gn2(m * 1.3), m.y)) * 0.62);
    if (st <= 1 || st == 5) alb = mix(alb, vec3(lb * 1.25 + 0.08), smoothstep(0.66, 0.84, gfbm(m * 0.7 + seed * 5.0)) * 0.3);
    if (st == 2 || st == 3) {
      vec2 cq = m * 0.8 + seed * 9.0; cq += (vec2(gn2(m * 3.1), gn2(m * 3.1 + 7.0)) - 0.5) * 0.5;
      float cr = abs(gn2(cq) - 0.5), where = smoothstep(0.5, 0.66, gn2(m * 0.23 + seed * 3.0));
      float ck = (1.0 - smoothstep(0.004, 0.012 + fw, cr)) * where;
      alb *= 1.0 - 0.6 * ck * detail;
    }
    // peeling paint (2026-12-24, the look round): boards show grey-brown wood, plaster shows its brick; more on some houses,
    // most of it low down and under the floor lines. A lifted edge catches the light.
    float wear = (1.0 - smoothstep(0.05, 0.1, fw)) * step(0.5, uFx);   // too small to see far away: skipped there (and on fxq 0)
    if (wear > 0.0 && (st == 4 || st == 2)) {
      float old = gh21(vec2(seed, 41.0));
      float pn = gfbm(m * vec2(2.1, 3.4) + seed * 7.0) * 0.55 + gn2(m * vec2(11.0, 19.0) + seed) * 0.33 + 0.16 * (gn2(m * 0.45 + seed * 3.0) - 0.4) + 0.07 * (1.0 - smoothstep(0.3, 2.6, m.y)) + 0.05 * below;
      float th = 0.72 - 0.1 * old, pk = smoothstep(th, th + 0.018, pn) * step(0.3, old) * wear;
      float lip = smoothstep(th - 0.03, th, pn) * (1.0 - smoothstep(th, th + 0.02, pn)) * step(0.3, old) * wear;
      vec3 under;
      if (st == 4) { float gr = gn2(vec2(m.x * 2.2, m.y * 46.0)); under = mix(vec3(0.34, 0.27, 0.21), vec3(0.56, 0.5, 0.43), gr); }
      else { float v3; float bh = wallH(0, m, v3); under = mix(vec3(0.62, 0.58, 0.52), vec3(0.55, 0.27, 0.2) * v3, bh); }
      alb = mix(alb, under, pk * 0.92); alb *= 1.0 + 0.16 * lip; nt = normalize(nt + vec3(0.0, lip * 0.5 - pk * 0.1, 0.0)); rough = mix(rough, 0.95, pk);
    }
    // rust tears from old fixings (concrete, stone, boards)
    if (wear > 0.0 && st >= 3) {
      vec2 rc = vec2(floor(m.x / 1.8), floor(m.y / FH)); float rk = gh21(rc + seed * 11.0);
      if (rk > 0.72) { float rx = fract(m.x / 1.8) - 0.5 - (rk - 0.86) * 2.0, ry = fract(m.y / FH);
        float tear = (1.0 - smoothstep(0.0, 0.05 + 0.05 * gn2(vec2(m.x * 20.0, 3.0)), abs(rx))) * smoothstep(0.15, 0.85, ry) * (1.0 - smoothstep(0.85, 0.87, ry));
        alb = mix(alb, vec3(0.46, 0.22, 0.09), tear * wear * 0.55 * (0.5 + 0.5 * gn2(m * vec2(30.0, 3.0)))); }
    }
    // moss where the wall stays damp: the joints and hollows of the first metre, a little under each floor band
    if (wear > 0.0) {
      float ms = gfbm(m * vec2(1.7, 2.6) + seed * 23.0) + 0.34 * (1.0 - smoothstep(0.05, 1.3, m.y)) + 0.1 * smoothstep(0.92, 1.0, below) - 0.2 * step(0.55, gh21(vec2(seed, 43.0)));
      float hol = 1.0 - smoothstep(0.25, 0.75, dot(wc, vec3(0.3333)) / max(dot(wm, vec3(0.3333)), 0.05) * 0.55);
      float mo = smoothstep(0.64, 0.86, ms + 0.16 * hol) * wear;
      alb = mix(alb, mix(vec3(0.16, 0.24, 0.07), vec3(0.4, 0.46, 0.16), gn2(m * 31.0)) * (0.7 + 0.6 * gn2(m * 9.0)), mo * 0.72); rough = mix(rough, 1.0, mo);
    }
  } else if (st != 6) {
    float v2; float e = 0.006;
    float hx = wallH(st, m + vec2(e, 0.0), v2), hy = wallH(st, m + vec2(0.0, e), v2);
    float bump = st == 4 ? 0.018 : st == 2 ? 0.004 : 0.012;
    nt = normalize(vec3(-(hx - hh) / e * bump * detail, -(hy - hh) / e * bump * detail, 1.0));
    vec3 mortar = mix(base, vec3(0.78, 0.76, 0.72), 0.65);
    vec3 face = base * vr;
    if (st == 4) face = base * vr * (0.8 + 0.2 * hh);
    vec3 pat = st <= 1 || st == 5 || st == 3 ? mix(mortar, face, hh) : face * (0.92 + 0.08 * hh);
    alb = mix(base * (st <= 1 ? 0.95 : 1.0), pat, detail);
    // weathering: soft patches and streaks running down
    float g = gfbm(m * vec2(0.35, 0.09) + seed * 17.0);
    alb *= 0.86 + 0.18 * g;
    rough = st == 4 ? 0.7 : 0.9;
  }
  if (gab) { gHouse = gh21(vec2(seed, 33.0)); gableEnd(base, alb, nt, rough, m, seed, fw, V, N, T, vt); return; }
  // ---- windows
  float lit = 0.0;
  vec3 emi = vec3(0.0);
  float floorI = ci.y;
  float s1 = gh21(vec2(seed, 1.0)), s2 = gh21(vec2(seed, 2.0));
  gHouse = gh21(vec2(seed, 33.0));
  bool shopFloor = shopBand > 0.5 && floorI < 0.5; gOpen = shopFloor ? 1.0 : 0.0;
  float metal = 0.0;
  if (st == 6) {
    // glass curtain wall: mullions on the bay grid, spandrel panels at each floor
    float mul = min(q.x, CW - q.x), mulY = q.y;
    float frameW = 0.06;
    bool spandrel = mulY < 0.85 && !shopFloor;
    vec3 tint = mix(vec3(0.16, 0.26, 0.3), base * 0.45, 0.5);
    if (mul < frameW || abs(q.x - CW * 0.5) < frameW * 0.5 || abs(mulY - 0.85) < 0.04) { alb = vec3(0.55, 0.58, 0.62); rough = 0.35; metal = 0.7; }
    else if (spandrel) { alb = tint * 0.7; rough = 0.15; metal = 0.5; }
    else {
      float wseed = gh21(ci + seed * 31.0);
      lit = step(gh21(ci * 1.37 + seed), 0.55) * smoothstep(0.3, 0.7, uNight);
      vec2 p = vec2(q.x - frameW, q.y - 0.85);
      vec3 rc; if (shopFloor && sOn > 0.5) { lit = mix(0.35, 1.0, smoothstep(0.3, 0.7, uNight)); rc = 1.9 * shopRoom(vec2(p.x, q.y), vec2(CW - 2.0 * frameW, FH), -vt, 0.0, wseed, lit, shopK, vec2(CW - 2.0 * frameW, 2.6), 0.1, sgx, sgy, false); }
      else rc = room(p, vec2(CW - 2.0 * frameW, FH - 0.85), -vt, 0.85, wseed, lit, 0.0);
      alb = tint * 0.25; rough = 0.04; metal = 0.55;
      float fres = 0.25 + 0.6 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 3.0);
      vec3 sky = reflSky(vt);
      if (uGlass > 0.5) { fres = 0.42 + 0.5 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 3.0); fres *= shopFloor ? 0.45 : 1.0 - 0.45 * lit; sky = reflCity(V, N, T, m.y, fw, wseed, distance(cameraPosition, vWP)); tint = mix(tint, vec3(0.3333), 0.45); }
      emi = rc * 0.35 * (1.0 - fres) + sky * fres * mix(vec3(1.0), tint * 3.0, 0.35);
    }
    nt = vec3(0.0, 0.0, 1.0);
  } else {
    float nWin = s1 < 0.45 ? 1.0 : 2.0;
    float ww = nWin < 1.5 ? 1.25 + 0.5 * s2 : 0.92 + 0.15 * s2;
    float wh = 1.55 + 0.35 * gh21(vec2(seed, 4.0));
    float sill = 0.85;
    float cx = nWin < 1.5 ? CW * 0.5 : (q.x < CW * 0.5 ? CW * 0.27 : CW * 0.73);
    vec2 o0 = vec2(cx - ww * 0.5, sill);
    bool door = false;
    if (shopFloor) {
      // shopfront: one big window per bay, a door in some bays, a fascia above
      float dk = gh21(ci + seed * 7.0);
      ww = CW - 0.5; wh = 2.35; sill = 0.4; o0 = vec2(0.25, sill);
      if (dk < 0.3) { ww = 1.1; wh = 2.35; sill = 0.04; o0 = vec2(CW * 0.5 - 0.55, sill); door = true; }
    } else if (floorI < 0.5 && shopBand < -0.5 && abs(ci.x + 1.0 + shopBand) < 0.5) {
      door = true; ww = 1.05; wh = 2.08; sill = 0.66; o0 = vec2(CW * 0.5 - 0.52, sill);   // a front door over its steps (cft-world homeDoors says in which bay)
    }
    vec2 sz = vec2(ww, wh);
    // 2026-12-15 (the user: "less like flat boxes with repeating window grids... varied ground-floor street fronts"):
    // pilasters on about half the brick / stucco / stone buildings (every bay or every other one), stone keystones over
    // brick windows, louvred shutters on some stucco and siding houses, and a fascia colour of its own for every shopfront
    float pilEvery = gh21(vec2(seed, 21.0)) < 0.5 ? 1.0 : 2.0;
    bool pil = (st <= 2 || st == 5) && gh21(vec2(seed, 22.0)) < 0.48;
    if (pil && (mod(ci.x, pilEvery) < 0.5 && q.x < 0.2 || mod(ci.x + 1.0, pilEvery) < 0.5 && q.x > CW - 0.2)) {
      float e = q.x < 0.2 ? q.x : CW - q.x;   // 0 at the bay edge (the pilaster's middle) .. 0.2 at its side
      alb = mix(base, vec3(0.86, 0.83, 0.77), st <= 1 ? 0.55 : 0.18) * (0.92 + 0.08 * gn2(m * 6.0));
      nt = normalize(vec3((q.x < 0.2 ? 1.0 : -1.0) * (e > 0.16 ? 0.7 : 0.0), 0.0, 1.0)); rough = 0.85;
      if (fract(m.y / 0.6) < 0.06 && st <= 1) alb *= 0.82;   // rusticated joints on stone pilasters
      gAlb = alb; gRough = rough; gMetal = 0.0; gEmi = vec3(0.0); gNT = nt;
      return;
    }
    // stone lintel and sill (brick and stone buildings), drawn on the wall
    if (!shopFloor && (st <= 1 || st == 5)) {
      vec2 lp = q - vec2(o0.x - 0.12, o0.y + wh);
      float key = abs(lp.x - (ww + 0.24) * 0.5) < 0.11 && gh21(vec2(seed, 24.0)) < 0.6 ? 0.1 : 0.0;   // a keystone
      if (lp.x > 0.0 && lp.x < ww + 0.24 && lp.y > 0.0 && lp.y < 0.2 + key) { alb = mix(base, vec3(0.83, 0.8, 0.74), 0.8) * (0.9 + 0.1 * gn2(m * 20.0)) * (key > 0.0 ? 1.06 : 1.0); nt = vec3(key > 0.0 && abs(abs(lp.x - (ww + 0.24) * 0.5) - 0.1) < 0.012 ? sign(lp.x - (ww + 0.24) * 0.5) * 0.6 : 0.0, lp.y < 0.03 ? -0.6 : lp.y > 0.17 + key ? 0.5 : 0.0, 1.0); rough = 0.8; }
      vec2 sp = q - vec2(o0.x - 0.08, o0.y - 0.09);
      if (!door && sp.x > 0.0 && sp.x < ww + 0.16 && sp.y > 0.0 && sp.y < 0.09) { alb = vec3(0.8, 0.78, 0.74); nt = vec3(0.0, sp.y > 0.06 ? 0.7 : -0.3, 1.0); rough = 0.8; }
      // a soft shadow line under the sill on the wall below it
      if (!door && sp.x > 0.0 && sp.x < ww + 0.16 && sp.y < 0.0 && sp.y > -0.14) alb *= 0.78 + 0.22 * (-sp.y / 0.14);
    }
    // shutters: a louvred panel either side of the window, in the house's paint colour
    if (!shopFloor && !door && (st == 2 || st == 4) && gh21(vec2(seed, 23.0)) < 0.42) {
      float sw = sz.x * 0.42, px = q.x - o0.x, py = q.y - o0.y;
      if (py > 0.0 && py < sz.y && ((px < 0.0 && px > -sw) || (px > sz.x && px < sz.x + sw))) {
        float pk = gh21(vec2(seed, 25.0));
        vec3 sc = pk < 0.25 ? vec3(0.16, 0.32, 0.24) : pk < 0.5 ? vec3(0.18, 0.24, 0.38) : pk < 0.75 ? vec3(0.5, 0.16, 0.14) : vec3(0.88, 0.87, 0.83);
        float lv = fract(py * 12.0), edge = min(min(abs(px), abs(px + sw)), min(abs(px - sz.x), abs(px - sz.x - sw)));
        alb = sc * (edge < 0.04 ? 1.08 : 0.82 + 0.18 * smoothstep(0.1, 0.6, lv)); nt = vec3(0.0, edge < 0.04 ? 0.0 : (lv < 0.25 ? -0.5 : 0.2), 1.0); rough = 0.6;
        gAlb = alb; gRough = rough; gMetal = 0.0; gEmi = vec3(0.0); gNT = nt;
        return;
      }
    }
    if (shopFloor && q.y > 2.85) {   // fascia: each shopfront its own paint, a lit sign strip at night
      float fk = gh21(vec2(seed, 26.0));
      vec3 fc = fk < 0.17 ? vec3(0.12, 0.26, 0.19) : fk < 0.34 ? vec3(0.38, 0.1, 0.12) : fk < 0.5 ? vec3(0.1, 0.15, 0.3) : fk < 0.66 ? vec3(0.08, 0.08, 0.09) : fk < 0.82 ? vec3(0.86, 0.82, 0.72) : base * 0.55;
      alb = fc; nt = vec3(0.0, q.y < 2.9 ? -0.6 : 0.0, 1.0); rough = 0.5;
      if (q.y > 2.98 && q.y < 3.18 && abs(q.x - CW * 0.5) < CW * 0.32) emi += vec3(1.0, 0.9, 0.7) * 0.35 * uNight;
    }
    vec2 pw = q - o0;
    // the recess: look through the opening to the glass 0.14 m in; outside the opening there = the reveal
    float rd = shopFloor ? 0.08 : 0.14;
    vec2 pg = pw - vt.xy / max(vt.z, 0.08) * rd;
    bool inOpen = pw.x > 0.0 && pw.x < sz.x && pw.y > 0.0 && pw.y < sz.y;
    if (inOpen) {
      gOpen = 1.0;
      nt = vec3(0.0, 0.0, 1.0);
      if (pg.x < 0.0 || pg.x > sz.x || pg.y < 0.0 || pg.y > sz.y) {
        alb = base * 0.62; rough = 0.9;                // the reveal (side of the recess)
      } else {
        float fr = 0.06;
        float wseed = gh21(ci * 3.1 + vec2(step(CW * 0.5, q.x), 0.0) + seed * 13.0);
        vec3 frameC = gh21(vec2(seed, 9.0)) > 0.35 ? vec3(0.93, 0.92, 0.88) : vec3(0.18, 0.18, 0.2);
        if (door && !shopFloor) frameC = vec3(0.3, 0.18, 0.12);
        bool frame = pg.x < fr || pg.x > sz.x - fr || pg.y < fr || pg.y > sz.y - fr
          || (!door && !shopFloor && abs(pg.x - sz.x * 0.5) < fr * 0.5 && sz.x > 1.1)
          || (!door && abs(pg.y - sz.y * 0.72) < fr * 0.5 && !shopFloor);
        if (door && !shopFloor && pg.y < sz.y * 0.62 && !frame) { alb = mix(vec3(0.42, 0.24, 0.15), base * 0.5, gh21(vec2(seed, 12.0)) * 0.6); rough = 0.6; nt = vec3(0.0, 0.0, 1.0); }  // door panel
        else if (frame) { alb = frameC; rough = 0.5; }
        else {
          lit = shopFloor ? 1.0 : step(gh21(ci * 1.91 + wseed), 0.5) * smoothstep(0.3, 0.7, uNight);
          if (shopFloor) lit = mix(0.35, 1.0, smoothstep(0.3, 0.7, uNight));
          // blinds / curtains on part of the glass
          float bl = gh21(vec2(wseed, 8.0));
          float blind = shopFloor ? 0.0 : (bl < 0.45 ? 0.0 : bl < 0.8 ? 0.15 + 0.4 * gh21(vec2(wseed, 9.0)) : 0.85);
          if (pg.y > sz.y * (1.0 - blind)) {
            vec3 bc = bl > 0.96 ? vec3(0.8, 0.5, 0.46) : vec3(0.92, 0.88, 0.8);
            bc *= 1.0 - 0.12 * detail * step(0.5, fract(pg.y * 18.0));
            alb = bc * 0.6; rough = 0.8;
            emi = bc * (0.08 * uDay + lit * (0.5 + 0.45 * pg.y / sz.y) * warmOf(wseed));
          } else {
            vec3 rc;
            if (shopFloor && sOn > 0.5) rc = shopRoom(pg, sz, -vt, sill, gh21(ci * 3.1 + seed * 13.0), lit, shopK, sz, 0.0, sgx, sgy, door);
            else rc = room(pg, sz, -vt, sill, wseed, lit, shopFloor ? 1.0 : 0.0);
            alb = vec3(0.02); rough = 0.03;
            // glass reflects the sky, more at a glancing angle (Fresnel); the room shows through the rest
            float fres = 0.08 + 0.5 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 4.0);
            vec3 sky = reflSky(vt);
            if (uGlass > 0.5) { fres = (shopFloor ? 0.1 : 0.46 - 0.32 * lit) + 0.6 * pow(1.0 - clamp(vt.z, 0.0, 1.0), 4.0); sky = reflCity(V, N, T, m.y, fw, wseed, distance(cameraPosition, vWP)); }
            emi = rc * (1.0 - fres) + sky * fres;
          }
        }
      }
    }
  }
  gAlb = alb; gRough = rough; gMetal = metal; gEmi = emi; gNT = nt;
  if (uDbg > 0.5) { gAlb = vec3(0.0); gRough = 1.0; gMetal = 0.0; gNT = vec3(0.0, 0.0, 1.0);
    gEmi = uDbg < 1.5 ? vt * 0.5 + 0.5 : uDbg < 2.5 ? fract(vec3(m, 0.0)) : uDbg < 3.5 ? vec3(fract(cell), 0.0) : vec3(detail); }
}
// Ivy (2026-12-28): grown by a formula on about one house in four. It climbs from the ground to a ragged top line, leaves windows
// and doors free, and is made of two layers of leaves with their own shape, tilt and shade that stir in the wind. On some
// houses it has turned red. Close up only: far away the same leaves blur into one leafy colour.
vec4 ivyLeaf(vec2 p, float sc, float seed, out vec2 tilt) {   // rgb-less: x = inside a leaf, y = its shade, z = rib, w = colour seed
  vec2 g = p / sc, ig = floor(g), fg = fract(g); vec4 best = vec4(0.0); float top = -1.0; tilt = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = vec2(float(i), float(j)), id = ig + c; float h = gh21(id + seed), h2 = gh21(id * 1.7 + seed + 9.0);
    if (h2 < top) continue;
    vec2 q = fg - c - 0.5 - (vec2(h, gh21(id + seed + 23.0)) - 0.5) * 0.7;
    float a = (h - 0.5) * 2.2 + 0.16 * (1.0 - uCalm) * sin(uTime * (1.0 + h) + id.x * 0.7 + id.y * 0.4), cs = cos(a), sn = sin(a);
    q = mat2(cs, sn, -sn, cs) * q; float an = atan(q.x, -q.y), r = length(q);                              // the tip points down
    float lobe = abs(cos(an * 2.5)), edge = (0.31 + 0.15 * lobe * lobe * (3.0 - 2.0 * lobe) + 0.13 * cos(an)) * (0.92 + 0.35 * h2);   // five soft lobes, the longest at the tip
    if (r < edge) { top = h2; float rib = min(abs(q.x), abs(abs(an) - 1.25) * r); best = vec4(1.0, 0.72 + 0.42 * h2, 1.0 - smoothstep(0.0, 0.035, rib), h); tilt = q * 1.1 + (vec2(h, h2) - 0.5) * 0.9; }
  }
  return best;
}
void ivy() {
  if (uIvy < 0.5 || gOpen > 0.5) return;
  bool gab = vWA.x > 19.5; float st = gab ? mod(floor(vWA.x + 0.5), 10.0) : vWA.x > 6.5 ? vWA.x - 7.0 : vWA.x, seed = floor(vWA.y + 0.5); if (gab) seed -= 1000.0 * floor((seed + 0.5) / 1000.0); if (st > 5.5) return;
  float who = gh21(vec2(seed, 71.0)); if (who > 0.27) return;
  vec2 m = vec2(vFU.x * 4.0 * CW, vFU.y * 4.0 * FH); if (vWA.x > 6.5 && !gab) m.y -= vWA.z * 0.5;
  float fw = max(fwidth(m.x), fwidth(m.y)), x = m.x * 0.16 + seed * 3.7;
  float reach = (gn2(vec2(x, 2.0)) * 1.5 - 0.42) * (5.0 + 34.0 * who) + 1.3 * gn2(vec2(m.x * 0.9, seed)) + 0.5 * gn2(m * 2.3);
  float cov = reach - m.y; cov = min(cov * 0.5, 1.0) + (gfbm(m * vec2(0.8, 0.55) + seed) - 0.5) * 1.5;           // 0 at the ragged edge
  if (cov < -0.25) return;
  gAlb *= 1.0 - 0.38 * smoothstep(-0.25, 0.3, cov);                                                              // the shade under it
  float vine = 1.0 - smoothstep(0.006, 0.014 + fw, abs(gn2(m * vec2(2.6, 0.7) + seed) - 0.5) * 0.4);
  gAlb = mix(gAlb, vec3(0.2, 0.14, 0.09), vine * smoothstep(-0.25, 0.0, cov) * 0.8);
  vec3 dark = vec3(0.09, 0.2, 0.06), light = vec3(0.33, 0.5, 0.14);
  if (who < 0.07) { dark = vec3(0.4, 0.07, 0.05); light = vec3(0.86, 0.36, 0.1); } else if (who > 0.2) { dark = vec3(0.1, 0.23, 0.13); light = vec3(0.42, 0.6, 0.24); }
  float clump = gfbm(m * 1.3 + seed), far = smoothstep(0.02, 0.07, fw);
  vec3 blur = mix(dark, light, 0.12 + 0.75 * clump * gn2(m * 6.0)); float bk = smoothstep(-0.05, 0.25, cov) * 0.9;
  if (far < 1.0) {
    vec2 t1, t2; vec4 a = ivyLeaf(m, 0.13, seed, t1), b = ivyLeaf(m + 0.057, 0.17, seed + 50.0, t2);
    float ka = a.x * step(a.w * 0.5 - 0.1, cov), kb = b.x * step(b.w * 0.55 - 0.05, cov);
    vec3 ca = mix(dark, light, 0.1 + 0.35 * a.w * clump) * a.y * 0.62, cb = mix(dark, light, clamp(0.15 + 0.6 * b.w + 0.5 * (clump - 0.5), 0.0, 1.0)) * b.y;
    ca = mix(ca, light, a.z * 0.2); cb = mix(cb, light * 1.1, b.z * 0.35);
    vec3 c = mix(ca, cb, kb); float k = max(ka, kb); vec2 t = mix(t1, t2, kb);
    float kk = mix(k, bk, far); gAlb = mix(gAlb, mix(c, blur, far), kk); gRough = mix(gRough, 0.55, kk); gNT = normalize(mix(gNT, normalize(vec3(t * (1.0 - far), 1.0)), kk));
  } else { gAlb = mix(gAlb, blur, bk); gRough = mix(gRough, 0.75, bk); }
}
void facade(vec3 base) { facade0(base); ivy(); }
`;

// ------------------------------------------------------------------ roofs
const ROOF_HEAD = NOISE + `
varying vec3 vWP; varying vec3 vWN; varying vec4 vRU;
vec3 gAlb; float gRough; vec3 gNT;
// Real flat roofs (2026-12-28, the user: "the player will spend a lot of time on them... procedural textures"). vRU = metres from
// the middle of the building, square to its longest wall (x, y) · roof type 1..8 + painted sign / 10 (z) · its turn (w).
// 1 tar rolls, 2 gravel, 3 white membrane, 4 living green, 5 patched silver paint, 6 pavers, 7 wooden deck, 8 clay tiles.
vec3 rcell(vec2 p) {   // nearest pebble: how far, its own number, how much it leans (x)
  vec2 i = floor(p), f = p - i; vec3 r = vec3(9.0, 0.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), c = i + g; float h = gh21(c); vec2 d = g + 0.15 + 0.7 * vec2(h, gh21(c + 31.7)) - f; float q = dot(d, d);
    if (q < r.x) r = vec3(q, h, d.x);
  }
  r.x = sqrt(r.x); return r;
}
float rline(float d, float w, float fw) { return 1.0 - smoothstep(w, w + max(0.012, fw), abs(d)); }
// the painted signs: 1 smiley, 2 helipad, 3 hopscotch, 4 bullseye, 5 a chessboard for giants
vec4 roofPaint(float k, vec2 p, float fw) {
  float r = length(p); vec4 c = vec4(0.0);
  if (k < 1.5) {
    if (r < 2.7) { c = vec4(0.95, 0.74, 0.1, 1.0);
      float ey = min(length((p - vec2(-0.85, -0.75)) * vec2(1.5, 1.0)), length((p - vec2(0.85, -0.75)) * vec2(1.5, 1.0)));
      float ink = max(max(rline(r - 2.58, 0.1, fw), 1.0 - smoothstep(0.42, 0.45 + fw, ey)), p.y > 0.35 ? rline(length(p - vec2(0.0, 0.2)) - 1.55, 0.13, fw) : 0.0);
      c.rgb = mix(c.rgb, vec3(0.05), ink); }
  } else if (k < 2.5) {
    float h = max(rline(abs(p.x) - 0.95, 0.2, fw) * step(abs(p.y), 1.5), step(abs(p.x), 0.95) * rline(p.y, 0.2, fw));
    c = vec4(0.9, 0.9, 0.86, max(h, rline(r - 2.6, 0.16, fw))); if (r > 2.95 && r < 3.2 && fract(atan(p.y, p.x) * 3.82) > 0.45) c = vec4(0.85, 0.12, 0.08, 1.0);
  } else if (k < 3.5) {
    vec2 q = p + vec2(0.0, 3.2); float row = floor(q.y / 0.8), two = mod(row, 3.0) > 1.5 ? 1.0 : 0.0, hw = two > 0.5 ? 0.8 : 0.4;
    if (row >= 0.0 && row < 8.0 && abs(p.x) < hw + 0.06) {
      float e = min(abs(abs(p.x) - hw), min(fract(q.y / 0.8), 1.0 - fract(q.y / 0.8)) * 0.8); if (two > 0.5) e = min(e, abs(p.x));
      c = vec4(0.55 + 0.45 * sin(row * 1.7 + vec3(0.0, 2.1, 4.2)), max(rline(e, 0.045, fw), 0.4 * step(abs(p.x), hw))); }
  } else if (k < 4.5) { if (r < 2.8) c = vec4(mod(floor(r / 0.56), 2.0) < 0.5 ? vec3(0.8, 0.09, 0.07) : vec3(0.92, 0.9, 0.85), 1.0); }
  else if (max(abs(p.x), abs(p.y)) < 3.2) { vec2 q = floor(p / 0.8); c = vec4(vec3(mod(q.x + q.y, 2.0) < 0.5 ? 0.07 : 0.85), 1.0); }
  return c;
}
void flatRoof(vec3 base, float fw) {
  float k = floor(vRU.z + 0.02), sg = floor(fract(vRU.z + 0.02) * 10.0), sd = floor(vRU.w * 97.0); vec2 p = vRU.xy, P = p + sd * 7.3, n = vec2(0.0);
  float near = 1.0 - smoothstep(0.008, 0.035, fw), mid = 1.0 - smoothstep(0.06, 0.3, fw);
  float big = gfbm(P * 0.13), stain = gfbm(P * 0.5 + 7.0), grit = mix(0.5, gn2(P * 41.0) * 0.6 + gn2(P * 97.0) * 0.4, near), gap = 0.0, wet = 1.0, moss = 0.0;
  vec3 c = base; gRough = 0.93;
  if (k < 1.5 || (k > 4.5 && k < 5.5)) {   // rolls of tar paper, lapped, with a shiny bead of tar along every seam
    float x = P.x + 0.012 * (gn2(P * 3.0) - 0.5), sx = abs(fract(x) - 0.5) - 0.5, roll = floor(x), ey = fract(P.y / 7.0 + gh21(vec2(roll, 4.0)));
    float bead = max(rline(sx, 0.018 + 0.014 * gn2(P * 6.0), fw), rline((ey - 0.5) * 7.0, 0.03, fw)) * mid;
    c = base * (0.86 + 0.24 * gh21(vec2(roll, floor(P.y / 7.0 + gh21(vec2(roll, 4.0)))))) * (0.7 + 0.6 * grit);
    if (k > 3.0) {   // silver paint against the heat, flaking off
      float fl = smoothstep(0.44, 0.5, gfbm(P * 0.9) + 0.1 * (gn2(P * 14.0) - 0.5)); c = mix(c * 0.6, vec3(0.6, 0.62, 0.63) * (0.85 + 0.2 * stain), fl); gRough = mix(0.93, 0.5, fl); n += (gn2(P * 14.0) - 0.5) * 0.35 * near; }
    vec2 pc = floor(P / 3.4), pf = (fract(P / 3.4) - 0.5) * 3.4, ph = vec2(0.45 + 0.7 * gh21(pc + 2.0), 0.4 + 0.6 * gh21(pc + 5.0)); float pd = max(abs(pf.x) - ph.x, abs(pf.y) - ph.y);
    if (gh21(pc + 9.0) < 0.3) { float in1 = 1.0 - smoothstep(0.0, 0.01 + fw, pd); c = mix(c, vec3(0.055, 0.055, 0.06) * (1.0 + grit), in1 * 0.8); bead = max(bead, rline(pd, 0.035, fw) * mid); }   // repairs
    c = mix(c, vec3(0.03), bead * 0.8); gRough = mix(gRough, 0.32, bead); n += vec2(sx > -0.04 ? 0.3 : 0.0, 0.0) * near + (grit - 0.5) * 0.5; moss = 0.25;
  } else if (k < 2.5) {   // river gravel over the membrane, kicked aside here and there
    float bare = smoothstep(0.66, 0.73, gfbm(P * 0.55 + 3.0) + 0.05 * gn2(P * 9.0)), av = 1.0 - smoothstep(0.012, 0.06, fw); vec3 a = vec3(0.5, 0.5, 0.0), s = a;
    if (fw < 0.06) { a = rcell(P * 19.0); s = rcell(P * 41.0 + 5.0); }
    vec3 st = mix(vec3(0.75, 0.68, 0.58), vec3(1.12, 1.08, 1.0), a.y) * (a.y > 0.93 ? vec3(1.1, 0.85, 0.74) : a.y < 0.14 ? vec3(0.62, 0.66, 0.74) : vec3(1.0));
    c = base * mix(vec3(0.92), st * (0.42 + 0.68 * (1.0 - smoothstep(0.1, 0.62, a.x))) * (0.85 + 0.3 * s.y), av) * (0.84 + 0.3 * stain);
    c = mix(c, vec3(0.1, 0.1, 0.105) * (0.8 + 0.5 * grit), bare * 0.85); n += vec2(a.z, a.x - 0.4) * 1.5 * av * (1.0 - bare); moss = 0.4;
  } else if (k < 3.5) {   // white membrane: wide welded sheets, rows of fasteners under them, grey dirt where people walk
    vec2 q = vec2(P.x / 1.9, P.y / 9.0); float sx = (abs(fract(q.x) - 0.5) - 0.5) * 1.9, sh = gh21(floor(q));
    c = mix(base, vec3(0.78, 0.79, 0.78), 0.55) * (0.94 + 0.08 * sh) * (0.95 + 0.06 * grit); float sm = rline(sx + 0.03, 0.03, fw) * mid;
    vec2 fa = vec2(sx + 0.16, (fract(P.y / 0.45) - 0.5) * 0.45); float fd = length(fa); c *= 1.0 - 0.2 * sm - 0.12 * (1.0 - smoothstep(0.03, 0.05, fd)) * near; n += fa * (1.0 - smoothstep(0.03, 0.07, fd)) * 7.0 * near;
    c *= mix(vec3(1.0), vec3(0.66, 0.63, 0.57), smoothstep(0.42, 0.72, stain) * 0.75); gRough = 0.62;
  } else if (k < 4.5) {   // sedum: cushions of green, red and yellow, a few flowers, gravel paths between the trays
    float av = 1.0 - smoothstep(0.02, 0.12, fw); vec3 a = vec3(0.4, 0.5, 0.0); if (fw < 0.12) a = rcell(P * 5.5 + 0.5 * gn2(P * 9.0));
    float m = gfbm(P * 0.42 + 2.0), m2 = gfbm(P * 0.8 + 19.0); c = mix(vec3(0.17, 0.27, 0.07), vec3(0.34, 0.4, 0.12), smoothstep(0.35, 0.6, m));
    c = mix(c, vec3(0.42, 0.14, 0.09), smoothstep(0.55, 0.68, m2) * 0.8); c = mix(c, vec3(0.55, 0.48, 0.12), smoothstep(0.62, 0.72, m) * 0.7);
    c *= mix(0.9, (0.5 + 0.7 * (1.0 - smoothstep(0.1, 0.65, a.x))) * (0.8 + 0.4 * a.y), av) * (0.72 + 0.56 * grit);
    if (near > 0.0) { vec3 fl = rcell(P * 3.1 + 40.0); float on = step(0.72, fl.y) * (1.0 - smoothstep(0.1, 0.13, fl.x)) * near; c = mix(c, fl.y > 0.9 ? vec3(0.9, 0.85, 0.9) : fl.y > 0.82 ? vec3(0.85, 0.3, 0.55) : vec3(0.95, 0.75, 0.15), on); }
    n += vec2(a.z, a.x - 0.3) * 1.3 * av + (grit - 0.5) * 0.8 * near; wet = 0.0;
  } else if (k < 6.5) {   // concrete pavers on feet: every one its own grey, a few cracked or sunk, weeds in the gaps
    vec2 q = P / 0.6; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 i = floor(q), f = (abs(q - i - 0.5) - 0.5) * 0.6; float h = gh21(i), e = max(f.x, f.y); gap = rline(e, 0.009, fw) * mid;
    c = base * mix(1.0, 0.78 + 0.36 * h, mid) * (0.86 + 0.28 * grit) * (h > 0.95 ? vec3(1.15, 0.85, 0.75) : vec3(1.0)); n += (vec2(h, gh21(i + 7.0)) - 0.5) * 0.12;
    if (h < 0.09) c *= 1.0 - 0.6 * rline(q.x - i.x - 0.5 + 0.25 * (gn2(P * 5.0) - 0.5) + 0.4 * (q.y - i.y - 0.5), 0.008, fw) * near; n += step(-0.03, f) * 0.35 * near; moss = 0.5;
  } else if (k < 7.5) {   // a wooden deck: long boards, grain, knots, two screws at every joist
    float x = P.x / 0.142, b = floor(x), f = (abs(fract(x) - 0.5) - 0.5) * 0.142, h = gh21(vec2(b, 3.0)), y = P.y / 3.6 + h, bd = gh21(vec2(b, floor(y))); gap = max(rline(f, 0.004, fw), rline((abs(fract(y) - 0.5) - 0.5) * 3.6, 0.005, fw)) * (1.0 - smoothstep(0.02, 0.09, fw));
    float gr = gn2(vec2(P.x * 60.0 + 3.0 * gn2(P * vec2(3.0, 1.1) + bd * 50.0), P.y * 1.6 + bd * 90.0)); vec2 kn = vec2(f + 0.07, (fract(P.y * 0.7 + bd * 5.0) - 0.5) * 1.4);
    c = mix(base, vec3(0.42, 0.4, 0.37), 0.35 * stain + 0.25 * bd) * mix(1.0, 0.74 + 0.48 * bd, mid) * mix(1.0, 0.72 + 0.5 * gr, near) * (0.85 + 0.25 * stain);
    c *= 1.0 - 0.55 * step(0.6, bd) * (1.0 - smoothstep(0.012, 0.03, length(kn * vec2(1.0, 0.6)))) * near; vec2 sc = vec2(abs(fract(x) - 0.5) - 0.3, (fract(P.y / 0.6) - 0.5) * 4.2); c = mix(c, vec3(0.2), (1.0 - smoothstep(0.03, 0.05, length(sc))) * near);
    n += vec2((gr - 0.5) * 0.5, 0.0) * near; gRough = 0.8; moss = 0.35;
  } else {   // clay tiles, a pattern of eight-sided ones with little dark squares
    vec2 q = P / 0.32, i = floor(q), f = abs(q - i - 0.5); float h = gh21(i), e = max(max(f.x, f.y) - 0.5, (f.x + f.y - 0.82) * 0.7) * 0.32, in2 = step(0.82, f.x + f.y); gap = rline(e, 0.007, fw) * mid;
    c = base * mix(1.0, 0.76 + 0.42 * h, mid) * (0.9 + 0.2 * grit); c = mix(c, vec3(0.12, 0.16, 0.2), in2 * mid); gRough = 0.6; n += (vec2(h, gh21(i + 7.0)) - 0.5) * 0.08; moss = 0.4;
  }
  c *= 0.78 + 0.4 * big; c *= 0.86 + 0.24 * stain; c = mix(c, vec3(0.05, 0.045, 0.04), gap * 0.85); n *= 1.0 - gap;
  float gm = smoothstep(0.5, 0.66, gfbm(P * 0.7 + 23.0) + 0.16 * gap) * moss; c = mix(c, vec3(0.16, 0.22, 0.06) * (0.6 + 0.8 * grit), gm * (0.35 + 0.6 * gap)); gRough = mix(gRough, 0.95, gm);
  if (sg > 0.5) { vec4 pt = roofPaint(sg, p, fw); float wear = smoothstep(0.24, 0.42, gfbm(P * 2.3 + 5.0) + 0.25 * (grit - 0.5)) * (1.0 - 0.7 * gap); c = mix(c, pt.rgb * (0.8 + 0.25 * stain), pt.a * (0.35 + 0.65 * wear) * 0.92); }
  if (wet > 0.0) {   // rain that never found the drain: a dark ring of dirt, a shallow mirror inside
    float w = gfbm(P * 0.21 + 51.0) + 0.012 * (gn2(P * 5.0) - 0.5), ring = smoothstep(0.62, 0.68, w) - smoothstep(0.69, 0.72, w), in3 = smoothstep(0.69, 0.705, w);
    c *= 1.0 - 0.2 * ring; c = mix(c, c * 0.58, in3); gRough = mix(gRough, 0.07, in3); n *= 1.0 - 0.93 * in3;
    vec2 dc = (fract(P / 9.5) - 0.5) * 9.5; float dr = length(dc); c *= 1.0 - 0.45 * (1.0 - smoothstep(0.15, 0.9, dr + 0.3 * stain)) * mid; if (dr < 0.17) { c = vec3(0.22) * (0.25 + 0.9 * step(0.45, fract(dc.x * 22.0))); gRough = 0.5; }   // a drain
  }
  gAlb = c; float ca = cos(vRU.w), sa = sin(vRU.w); n *= 0.8; gNT = normalize(vec3(n.x * ca - n.y * sa, -(n.x * sa + n.y * ca), 1.0));
}
void roofSurface(vec3 base) {
  vec3 N = normalize(vWN);
  float fw = max(fwidth(vWP.x), fwidth(vWP.z));
  float detail = 1.0 - smoothstep(0.006, 0.025, fw);
  gNT = vec3(0.0, 0.0, 1.0); gRough = 0.92; gAlb = base;
  if (N.y > 0.96 && vRU.z > 0.5) flatRoof(base, fw);
  else if (N.y > 0.96) {                  // a small flat top (a ledge, a hut): membrane sheets with seams, gravel speckle
    vec2 p = vWP.xz;
    float seam = 1.0 - (1.0 - smoothstep(0.0, 0.03, abs(fract(p.x / 1.0) - 0.5) * 1.0 - 0.47)) * 0.10;   // seams are a hint, not stripes (2026-12-24)
    float g = gn2(p * 22.0) * 0.5 + gn2(p * 47.0) * 0.5;
    float big = gfbm(p * 0.12);
    float stain = gfbm(p * 0.45 + 7.0);                                   // water stains and patched sheets, seen from far
    float sheet = gh21(floor(p / vec2(1.0, 6.0)));
    float edge = 1.0 - 0.06 * (1.0 - smoothstep(0.0, max(0.04, fw * 1.5), min(fract(p.x), 1.0 - fract(p.x))));
    gAlb = base * mix(1.0, (0.86 + 0.22 * g) * seam, detail) * (0.8 + 0.3 * big) * (0.78 + 0.32 * stain) * (0.97 + 0.05 * sheet) * edge;
    gRough = 0.95 - 0.35 * smoothstep(0.62, 0.8, big);
    gNT = normalize(vec3((gn2(p * 22.0 + 3.0) - 0.5) * 0.3 * detail, (gn2(p * 22.0 + 9.0) - 0.5) * 0.3 * detail, 1.0));
  } else if (N.y > 0.2) {                 // pitched roof: shingle rows down the slope
    vec2 dirH = normalize(vec2(-N.z, N.x));
    float along = dot(vWP.xz, dirH);
    float slope = vWP.y / max(0.2, length(N.xz)) * 1.0;
    float row = floor(slope / 0.17);
    float f = fract(slope / 0.17);
    float tab = fract(along / 0.33 + gh21(vec2(row, 1.0)) * 0.5);
    float gap = smoothstep(0.0, 0.04, min(tab, 1.0 - tab));
    float vr = 0.82 + 0.3 * gh21(vec2(floor(along / 0.33 + gh21(vec2(row, 1.0)) * 0.5), row));
    float tk = gh21(vec2(floor(along / 0.33 + gh21(vec2(row, 1.0)) * 0.5) + 5.0, row + 9.0)), tf = 1.0 - smoothstep(0.05, 0.3, fw);
    // every tile its own shade: warmer or cooler, the odd new or faded one (2026-12-24); kept until a tile is a pixel wide
    vec3 tv = mix(vec3(0.84, 0.92, 1.12), vec3(1.16, 0.98, 0.8), tk) * (tk > 0.93 ? 1.35 : tk < 0.06 ? 0.62 : 1.0) * mix(vr, 1.0, 0.35);
    float blot = gfbm(vWP.xz * 0.35);
    gAlb = base * mix(vec3(1.0), tv, tf * 0.8) * mix(1.0, (0.62 + 0.38 * gap) * (0.72 + 0.28 * f), detail) * (0.82 + 0.3 * blot);
    float mo = smoothstep(0.6, 0.8, gfbm(vWP.xz * 0.8 + 4.0) + 0.12 * (1.0 - gap) * detail);
    gAlb = mix(gAlb, vec3(0.3, 0.37, 0.14) * (0.7 + 0.6 * gn2(vWP.xz * 17.0)), mo * 0.55);
    gNT = normalize(vec3(0.0, (0.5 - f) * 0.6 * detail, 1.0));
    gRough = 0.85;
  } else {                                // ledges, huts, tanks: weathered paint / concrete
    float g = gfbm(vec2(vWP.x + vWP.z, vWP.y * 3.0) * 1.5);
    gAlb = base * (0.88 + 0.16 * g);
  }
}
`;

// ------------------------------------------------------------------ fire (2026-12-25)
// The reel's advice: fire has to give light and never sit still. One quad that turns to the camera; noise climbing through a
// flame shape, dark red at the edge to white-hot in the middle, brighter than white so the bloom catches it, embers on top.
const FLAME_VS = `
uniform float uTime; varying vec2 vF; varying float vSd;
void main() {
  vec3 o = modelMatrix[3].xyz; float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
  vec3 to = cameraPosition - o; vec3 rt = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0));
  vF = vec2(position.x, position.y); vSd = fract(o.x * 0.713 + o.z * 0.377) * 40.0;
  vec3 w = o + rt * position.x * 1.15 * sx + vec3(0.0, (position.y * 2.9 - 0.12) * sy, 0.0) + normalize(vec3(to.x, 0.0, to.z) + 1e-4) * 0.25 * sx;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FLAME_FS = NOISE + `
uniform float uTime; varying vec2 vF; varying float vSd;
void main() {
  float t = uTime, x = vF.x, y = vF.y;
  float n = gfbm(vec2(x * 1.7 + vSd, y * 2.1 - t * 1.7)), n2 = gfbm(vec2(x * 4.2 - vSd, y * 4.6 - t * 3.1));
  x += (n - 0.5) * 1.1 * y + 0.12 * y * sin(t * 2.3 + vSd);
  float wd = 0.72 * pow(max(1.0 - y, 0.0), 0.75) * (0.55 + 0.45 * smoothstep(0.0, 0.18, y)) + 0.02;
  float f = 1.0 - abs(x) / wd + (n2 - 0.5) * 1.5 - y * 0.45;
  float a = smoothstep(0.02, 0.32, f) * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.82, 1.0, y));
  float T = clamp(f * (1.15 - 0.75 * y), 0.0, 1.0);
  vec3 c = mix(vec3(0.75, 0.07, 0.01), vec3(1.25, 0.42, 0.05), smoothstep(0.03, 0.35, T));
  c = mix(c, vec3(1.75, 1.05, 0.28), smoothstep(0.3, 0.68, T)); c = mix(c, vec3(2.3, 1.95, 1.2), smoothstep(0.68, 1.0, T));
  vec2 e = vec2(vF.x * 7.0 + sin(y * 9.0 + t * 2.0 + vSd) * 0.7, y * 7.0 - t * 2.6), ei = floor(e); float h = gh21(ei + vSd);
  float em = step(0.86, h) * (1.0 - smoothstep(0.03, 0.1, length(fract(e) - 0.5))) * smoothstep(0.2, 0.45, y) * (1.0 - smoothstep(0.7, 1.0, y)) * step(abs(vF.x), 0.75);
  gl_FragColor = vec4(c * a * 0.95 + vec3(2.2, 0.9, 0.2) * em, max(a * 0.86, em));
}`;

// ------------------------------------------------------------------ surface classes for merged models
const PBR_HEAD = NOISE + `
varying float vMK; varying vec3 vLP; varying vec3 vLN;
uniform highp sampler2DArray matTex; uniform float mOn; uniform vec3 mMean[5]; uniform float mScale[5]; uniform float mK[5]; uniform float mBump[5];
float gMH = 0.0; float gMB = 0.0;
// triplanar sample of detail layer L at object position p, object normal n
vec4 matSample(int L, vec3 p, vec3 n) {
	vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
	float s = 1.0 / mScale[L], l = float(L);
	return texture(matTex, vec3(p.zy * s, l)) * w.x + texture(matTex, vec3(p.xz * s, l)) * w.y + texture(matTex, vec3(p.xy * s, l)) * w.z;
}
`;
// Detail textures (2026-11-27): name, metres per tile, colour strength, bump strength. Order = tools/material_render.py ORDER.
// Wall photos (2026-12-15): name, metres per tile. Order = facade style 0..5 = tools/wall_textures.py SETS.
const WALL_TEX = [['redbrick', 2.4], ['buffbrick', 2.1], ['stucco', 2.6], ['concrete', 2.7], ['siding', 1.9], ['stone', 2.6]];
const MAT_TEX = [['bark', 0.9, 1.0, 0.06], ['leaves', 0.55, 0.85, 0.07], ['wood', 1.1, 0.85, 0.035], ['grime', 2.4, 0.35, 0.015], ['metal', 0.5, 0.5, 0.01]];

// ------------------------------------------------------------------ linear light + street lamps (2026-12-15)
// The user: "make it look as much as possible like the enhanced image". The game's colours are display (sRGB) values and
// used to be lit as they were, which flattens light: soft shadows went chalky and lamps could not stand out. Now every lit
// material (Lambert and Standard, also the ones other files make) is lit in linear light, by changing three.js's own
// shader chunks while a high-quality world is alive: colours and light colours go linear, the sum goes back to display
// colours at the end (the frame buffer, fog, sprites and cft-post.js still work in display colours). MeshBasic is untouched.
// The same chunks add the lamps: cftLamp / cftLampC hold the LAMPS street lamps and shopfronts nearest to you (cft-world
// updateLamps), so they light the ground, walls, cars and people, with highlights on wet surfaces.
// cftKeep = how much of a pixel's light is lamp light or a lit window: the colour blocks (cgPatch) leave that part warm.
// cftEnv = [seconds, wetness 0..1, night 0..1, rain 0..1]. Float32Arrays, because three clones plain arrays per material.
const LAMPS = 16, LIN_K = '1.55';
const CFT_PARS = `
#define CFT_LIN
uniform vec4 cftLamp[${LAMPS}]; uniform vec4 cftLampC[${LAMPS}]; uniform vec4 cftEnv;
uniform vec4 cftFx; uniform vec4 cftSun, cftSunC, cftHaze, cftHzC;   // the look round (2026-12-24), filled by cft-world fxTick: see X.sun4 below
float cftKeep = 0.0; vec3 cftWarm = vec3(0.0);
vec3 cftToLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
vec3 cftLightLin(vec3 c) { return cftToLin(c * 0.31830989) * 3.14159265; }   // three multiplies light colours by PI
// Cloud shadows (2026-12-28): soft patches some 90 m wide that drift over the city with the clouds. They dim the sun, never the sky's light.
float cftH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cftN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cftH(i), cftH(i + vec2(1.0, 0.0)), f.x), mix(cftH(i + vec2(0.0, 1.0)), cftH(i + vec2(1.0, 1.0)), f.x), f.y); }
float cftCloud(vec3 pv) {
	if (cftFx.y < 0.01) return 1.0;
	vec3 w = cameraPosition + (vec4(pv, 0.0) * viewMatrix).xyz; vec2 p = (w.xz - cftSun.xz * (w.y / max(cftSun.y, 0.3))) * 0.0125 + cftFx.zw;
	return 1.0 - cftFx.y * smoothstep(0.47, 0.62, cftN(p) * 0.72 + cftN(p * 2.7 + 5.0) * 0.28);
}
`;
const CFT_LAMPS = `
	#if defined( RE_Direct )
	{
		vec3 wpL = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
		vec3 before = reflectedLight.directDiffuse + reflectedLight.directSpecular;
		for (int i = 0; i < ${LAMPS}; i++) {
			vec3 dL = cftLamp[i].xyz - wpL; float d2 = dot(dL, dL), r2 = cftLampC[i].w;
			if (cftLamp[i].w <= 0.0 || d2 > r2) continue;
			float win = 1.0 - d2 / r2;
			directLight.direction = normalize((viewMatrix * vec4(dL, 0.0)).xyz);
			directLight.color = cftLampC[i].rgb * (cftLamp[i].w * win * win / (1.0 + d2 * 0.11));
			directLight.visible = true;
			RE_Direct(directLight, geometry, material, reflectedLight);
		}
		cftWarm = reflectedLight.directDiffuse + reflectedLight.directSpecular - before;
	}
	#endif
`;
// Haze (2026-12-24): the fog veil is thicker near the street than above the roofs, and takes the sun's colour when you look
// towards it. Only lit materials (labels, signs and lamps stay clear). Same colour rule as the sky dome's horizon.
const HAZE_FOG = `#ifdef USE_FOG
	float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#ifdef CFT_LIN
	{
		vec3 rel = -(vec4(vViewPosition, 0.0) * viewMatrix).xyz; float dv = length(rel);
		float low = exp(-max(cameraPosition.y + rel.y - cftHaze.y, 0.0) / 15.0);
		fogFactor = 1.0 - (1.0 - fogFactor) * (1.0 - cftHaze.x * (0.3 + 0.7 * low) * (1.0 - exp(-max(dv - 14.0, 0.0) / 130.0)));
		float tw = max(dot(rel / max(dv, 0.01), cftSun.xyz), 0.0);
		vec3 fc = mix(fogColor, cftHzC.rgb, cftHzC.w * (0.25 * tw + 0.75 * tw * tw * tw * tw));
		gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, fogFactor);
	}
	#else
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#endif
#endif`;
// Rim light + light through thin things (2026-12-24). A material opts in with material.defines.CFT_RIM / CFT_SSS (cloth,
// capes, banners): the edge turned to the sun or moon catches its colour; backlit cloth glows with its own.
// CFT_RIMW = how white that edge is (hair: hardly, or dark hair turns grey).
const RIM = `#ifndef CFT_RIMW
#define CFT_RIMW 0.35
#endif
#ifdef CFT_RIM
	{
		vec3 vV = normalize(vViewPosition), nW = (vec4(normal, 0.0) * viewMatrix).xyz;
		float fr = 1.0 - clamp(dot(normal, vV), 0.0, 1.0), sd = clamp(dot(nW, cftSun.xyz) * 0.6 + 0.5, 0.0, 1.0);
		fr *= fr * fr;
		outgoingLight += cftSunC.rgb * (fr * cftSunC.w * (0.22 + 0.78 * sd) * (0.6 + 0.8 * clamp(nW.y * 0.5 + 0.5, 0.0, 1.0)) * (CFT_RIMW + diffuseColor.rgb));
	}
#endif
#ifdef CFT_SSS
	{
		vec3 rW = -(vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz; float bl = max(dot(rW, cftSun.xyz), 0.0);
		outgoingLight += diffuseColor.rgb * cftSunC.rgb * (bl * bl * bl * cftSun.w * 1.2 * cftFx.x);
	}
#endif
`;
// Sharp shadows near you (2026-12-30): a second light in cft-world (`near`, black, the sun's direction) draws only the 30 m round you
// into its own map, every frame: 1.5 cm a texel instead of 6. It gives no light; where its map reaches, the sun takes its shade from
// it (cftHaze.z = 1: on). The edge is hard where a thing touches the ground and softer the further it is from what throws it.
const NEAR_SHADOW = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
	float cftNearShadow(vec3 c) {
		c.z += directionalLightShadows[1].shadowBias;
		if (c.z > 1.0) return 1.0;
		vec2 px = 1.0 / directionalLightShadows[1].shadowMapSize; float per = 1.0 / directionalLightShadows[1].shadowRadius;   // radius = metres across the map
		float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, n = 0.0, d = 0.0;
		for (int i = 0; i < 9; i++) {
			float r = sqrt(float(i) / 8.0) * 0.13 * per, t = a + float(i) * 2.39996; float z = unpackRGBAToDepth(texture2D(directionalShadowMap[1], c.xy + vec2(cos(t), sin(t)) * r));
			if (z < c.z) { n += 1.0; d += c.z - z; }
		}
		if (n < 0.5) return 1.0;
		float w = clamp(d / n * 840.0 * 0.02, 0.012, 0.13) * per, s = 0.0; w = max(w, px.x * 1.1);
		for (int i = 0; i < 16; i++) { float r = sqrt((float(i) + 0.5) / 16.0) * w, t = a + float(i) * 2.39996; s += step(c.z, unpackRGBAToDepth(texture2D(directionalShadowMap[1], c.xy + vec2(cos(t), sin(t)) * r))); }
		return s / 16.0;
	}
	float cftSunShadow() {
		vec3 c = vDirectionalShadowCoord[1].xyz / vDirectionalShadowCoord[1].w; vec2 e = abs(c.xy - 0.5) * 2.0;
		float k = cftHaze.z > 0.5 ? 1.0 - smoothstep(0.86, 0.98, max(e.x, e.y)) : 0.0, f = 1.0;
		if (k < 1.0) f = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, 1.0, vDirectionalShadowCoord[0]);
		return k > 0.0 ? mix(f, cftNearShadow(c), k) : f;
	}
#endif
`;
// Light in the shade by day (2026-12-30, cftHaze.w): the sky alone made every shadow navy. In a real street half of that light has
// bounced off sunny brick and asphalt first, so it is paler and a little stronger. It changes the LIGHT, before the paint: done after
// it, red shirts went salmon and autumn trees grey.
const BOUNCE = `
	#if defined( RE_IndirectDiffuse )
	irradiance = mix(irradiance, vec3(1.08, 1.0, 0.9) * dot(irradiance, vec3(0.25, 0.6, 0.15)) * 1.22, 0.6 * cftHaze.w);
	#ifdef STANDARD
	iblIrradiance = mix(iblIrradiance, vec3(1.08, 1.0, 0.9) * dot(iblIrradiance, vec3(0.25, 0.6, 0.15)) * 1.22, 0.6 * cftHaze.w);
	#endif
	#endif
`;
let chunks0 = null;
function linearChunks(THREE, on) {
  const C = THREE.ShaderChunk;
  if (!chunks0) chunks0 = { pars: C.lights_pars_begin, phys: C.lights_physical_fragment, lam: C.lights_lambert_fragment, end: C.lights_fragment_end, out: C.output_fragment, fog: C.fog_fragment, beg: C.lights_fragment_begin, shp: C.shadowmap_pars_fragment };
  if (!on) { C.lights_pars_begin = chunks0.pars; C.lights_physical_fragment = chunks0.phys; C.lights_lambert_fragment = chunks0.lam; C.lights_fragment_end = chunks0.end; C.output_fragment = chunks0.out; C.fog_fragment = chunks0.fog; C.lights_fragment_begin = chunks0.beg; C.shadowmap_pars_fragment = chunks0.shp; return; }
  C.fog_fragment = HAZE_FOG;
  C.shadowmap_pars_fragment = chunks0.shp + NEAR_SHADOW;
  {   // the sun (light 0) asks both maps; light 1 is only there for its map
    const head = 'directionalLight = directionalLights[ i ];', call = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
    const loop = chunks0.beg.indexOf(head), a = chunks0.beg.indexOf('directLight.color *= ( directLight.visible && receiveShadow ) ? ' + call, loop), b = chunks0.beg.indexOf('RE_Direct( directLight', a);
    if (loop > 0 && a > 0 && b > 0) C.lights_fragment_begin = chunks0.beg.slice(0, a) + '#if NUM_DIR_LIGHT_SHADOWS > 1\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= ( directLight.visible && receiveShadow ) ? cftSunShadow() : 1.0;\n#endif\n#else\n' + chunks0.beg.slice(a, b).replace('#endif', '#endif\n#endif\n#if NUM_DIR_LIGHT_SHADOWS < 2 || UNROLLED_LOOP_INDEX != 1') + 'RE_Direct( directLight, geometry, material, reflectedLight );\n#endif' + chunks0.beg.slice(chunks0.beg.indexOf(';', b) + 1);
  }
  C.lights_pars_begin = CFT_PARS + chunks0.pars.replace('light.color = directionalLight.color;', 'light.color = cftLightLin(directionalLight.color) * cftCloud(geometry.position);')
    .replace('light.color = pointLight.color;', 'light.color = cftLightLin(pointLight.color);')
    .replace('vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );', 'vec3 irradiance = cftLightLin(mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight ));')
    .replace('vec3 irradiance = ambientLightColor;', 'vec3 irradiance = cftLightLin(ambientLightColor);');
  const pre = 'diffuseColor.rgb = cftToLin(diffuseColor.rgb);\ntotalEmissiveRadiance = cftToLin(totalEmissiveRadiance);\n';
  C.lights_physical_fragment = pre + chunks0.phys;
  C.lights_lambert_fragment = pre + chunks0.lam;
  C.lights_fragment_end = CFT_LAMPS + BOUNCE + chunks0.end;
  C.output_fragment = RIM + `#ifdef CFT_LIN
	cftKeep = clamp(dot(cftWarm + totalEmissiveRadiance * cftEnv.z, vec3(0.3333)) / max(dot(outgoingLight, vec3(0.3333)), 1e-4), 0.0, 1.0);
	cftKeep = smoothstep(0.1, 0.75, cftKeep);
	outgoingLight = pow(max(outgoingLight * ${LIN_K}, vec3(0.0)), vec3(0.45454545));
#endif
` + chunks0.out;
}

// The shop windows' pictures (24 kinds of shop, 2026-12-31) are painted by cft-windows.js; shopRoom below puts them behind the glass.
const WINS = window.CFTWindows, winList = f => WINS.KINDS.map(f).join();
const ENV_K = 0.5;   // how much the sky's environment map lights and reflects (the hemisphere light does the rest)
function create(THREE, renderer) {
  const X = {};
  X.LAMPS = LAMPS;
  X.lamp = new Float32Array(LAMPS * 4); X.lampC = new Float32Array(LAMPS * 4); X.env4 = new Float32Array([0, 0.5, 0, 0]);
  // sun4 = direction to the sun (by night the moon) + how strong its light is; sunC = its colour (linear) + rim strength;
  // haze4 = [amount, street height, sharp shadows near you 0 / 1, light in the shade 0..1]; hazeC = the haze's colour towards the sun (display) + how much
  X.sun4 = new Float32Array([0, 1, 0, 0]); X.sunC = new Float32Array([1, 1, 1, 0]); X.haze4 = new Float32Array(4); X.hazeC = new Float32Array(4);
  X.fx4 = new Float32Array([1, 0, 0, 0]);   // [light through cloth and leaves on / off, how dark cloud shadows are, how far they have drifted x, z]
  X.rim = (mat, sss) => { if (!mat || mat.isMeshBasicMaterial) return mat; mat.defines = Object.assign(mat.defines || {}, { CFT_RIM: '' }, sss ? { CFT_SSS: '' } : null); mat.needsUpdate = true; return mat; };
  // Cut-out edges (leaves, hair, brows) without steps (2026-12-31): instead of yes or no per pixel, the edge covers the part of the MSAA
  // samples it really covers. The picture's alpha is the mirror strength (cft-post), so the edge must not write its own: MAX keeps 1.
  // a2c 0 = no samples to share out (edge smoothing off or light on a weak machine): a plain cut.
  X.a2c = { value: 1 };
  // solid: an attribute cftSolid says 1 = never cut (skin; and only its outside is drawn: slivers that look the wrong way made dark dots); more than 1, up to 1.4 = painted stubble, see softHairline (cft-faces.js F.fine); a mesh without it reads 0
  // the hairline painted on a skin is a small picture seen from very near: thirteen soft looks at it instead of one (only where cftSolid is over 1)
  const HAIRLINE = `#ifdef USE_MAP
	{ vec4 skin = texture2D(map, vUv); float hl = clamp((vSolid - 1.02) * 2.7, 0.0, 1.0); if (hl > 0.0) { vec2 px = 2.6 / vec2(textureSize(map, 0)); vec3 s = skin.rgb * 0.16;
	for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; vec2 d = vec2(cos(a), sin(a)); s += textureLod(map, vUv + d * px, 0.0).rgb * 0.08 + textureLod(map, vUv + d.yx * px * 2.0, 0.0).rgb * 0.06; }
	skin.rgb = mix(skin.rgb, s, hl); } diffuseColor *= skin; }
#endif`;
  // the back of the lips (cftSolid 0.6 to 1): no shine of the sun or the sky in there
  const LIPS = s => s.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n\tfloat lipIn = vSolid > 0.55 ? clamp((vSolid - 0.62) * 2.8, 0.0, 1.0) : 1.0; reflectedLight.directSpecular *= lipIn; reflectedLight.indirectSpecular *= lipIn;').replace('#include <output_fragment>', '#include <output_fragment>\n\tgl_FragColor.rgb *= mix(0.5, 1.0, lipIn);');
  X.softHairline = mat => {   // for a skin that has no cut-outs (the quest givers)
    if (!renderer.capabilities.isWebGL2) return mat; const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey();
    mat.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); sh.vertexShader = 'attribute float cftSolid; varying float vSolid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSolid = cftSolid;'); sh.fragmentShader = 'varying float vSolid;\n' + LIPS(sh.fragmentShader).replace('#include <map_fragment>', HAIRLINE); };
    mat.customProgramCacheKey = () => key0 + '|hairline'; return mat;
  };
  X.softCut = (mat, cut, solid) => {
    if (!renderer.capabilities.isWebGL2) return mat;
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey();
    Object.assign(mat, { alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.uniforms.cftA2C = X.a2c;
      if (solid) sh.vertexShader = 'attribute float cftSolid; varying float vSolid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSolid = cftSolid;');
      if (solid) sh.fragmentShader = LIPS(sh.fragmentShader).replace('#include <map_fragment>', HAIRLINE);
      sh.fragmentShader = 'uniform float cftA2C;\n' + (solid ? 'varying float vSolid;\n' : '') + sh.fragmentShader.replace('#include <alphatest_fragment>', `{ float cw = max(fwidth(diffuseColor.a), 1e-3); diffuseColor.a = clamp((diffuseColor.a - ${cut.toFixed(3)}) / cw + 0.5, 0.0, 1.0); if (diffuseColor.a <= 0.5 - 0.49 * cftA2C) discard; if (cftA2C < 0.5) diffuseColor.a = 1.0; }`.replace('{', solid ? '{ if (vSolid > 0.5) { if (vSolid < 1.45 && !gl_FrontFacing) discard; diffuseColor.a = 1.0; }' : '{'));
    };
    mat.customProgramCacheKey = () => key0 + '|soft' + cut + (solid ? 's' : '');
    return mat;
  };
  linearChunks(THREE, true);
  for (const k of ['standard', 'physical', 'lambert']) Object.assign(THREE.ShaderLib[k].uniforms, { cftLamp: { value: X.lamp }, cftLampC: { value: X.lampC }, cftEnv: { value: X.env4 }, cftSun: { value: X.sun4 }, cftSunC: { value: X.sunC }, cftHaze: { value: X.haze4 }, cftHzC: { value: X.hazeC }, cftFx: { value: X.fx4 } });
  const U = X.U = {
    uNight: { value: 0 }, uDay: { value: 1 }, uDbg: { value: 0 }, uTime: { value: 0 }, uFx: { value: 1 }, uIvy: { value: 1 }, uGlass: { value: 1 }, uSunD: { value: new THREE.Vector4(0, 1, 0, 0) }, uSunCol: { value: new THREE.Vector4(1, 1, 1, 0) }, uRoom: { value: 1 }, uCalm: { value: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 },
    uSkyTop: { value: new THREE.Color(0x4f8fe0) }, uSkyLow: { value: new THREE.Color(0xaecde9) },
  };
  const blankW = new THREE.DataArrayTexture(new Uint8Array(4 * WALL_TEX.length).fill(128), 1, 1, WALL_TEX.length);
  blankW.needsUpdate = true;
  Object.assign(U, { wallTex: { value: blankW }, wallNrm: { value: blankW }, wOn: { value: 0 }, wMean: { value: WALL_TEX.map(() => new THREE.Vector3(1, 1, 1)) }, wScale: { value: WALL_TEX.map(t => t[1]) } });
  // the wall photos, two texture arrays; until they are in, the facades draw their own simple bricks
  (function loadWalls() {
    const base = window.CFT_ASSET_BASE || '_/theme/';
    const one = f => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = base + f + '?v=1'; });
    const pack = (ims, S, aniso, mean) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * ims.length);
      g.translate(0, S); g.scale(1, -1);   // rows of a data texture run upwards, like the wall
      ims.forEach((im, i) => {
        g.drawImage(im, 0, 0, S, S); const p = g.getImageData(0, 0, S, S).data;
        if (mean) { let a = 0, b = 0, c = 0, n = 0; for (let k = 0; k < p.length; k += 28) { a += p[k]; b += p[k + 1]; c += p[k + 2]; n++; } mean[i].set(a / n / 255, b / n / 255, c / n / 255); }
        data.set(p, i * S * S * 4);
      });
      const t = new THREE.DataArrayTexture(data, S, S, ims.length);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
      t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
      return t;
    };
    Promise.all([...WALL_TEX.map(t => one('wall-' + t[0] + '.jpg')), ...WALL_TEX.map(t => one('wall-' + t[0] + '-n.jpg'))]).then(ims => {
      if (ims.some(i => !i)) { console.warn('Wall photos did not load; the drawn walls stay.'); return; }
      U.wallTex.value = pack(ims.slice(0, WALL_TEX.length), 1024, 8, U.wMean.value);
      U.wallNrm.value = pack(ims.slice(WALL_TEX.length), 512, 4);
      U.wOn.value = 1; X.wallsReady = true;
    });
  })();
  // the shop windows (cft-windows.js paints and packs them in two workers, about 90 MB on the card; a computer with little memory, or
  // one that can't read packed pictures, gets them half as sharp: a quarter of that)
  X.SHOP_WIN = WINS.KINDS.map(q => q[0]);
  Object.assign(U, { shopTex: { value: blankW }, sOn: { value: 0 } });
  {
    const dxt = !!renderer.extensions.get('WEBGL_compressed_texture_s3tc'), fill = () => WINS.load({ dxt, half: !dxt || (navigator.deviceMemory || 8) < 6 }, r => {
      const t = dxt ? new THREE.CompressedArrayTexture(r.levels, r.w, r.h, r.n, THREE.RGBA_S3TC_DXT5_Format) : new THREE.DataArrayTexture(r.levels[0].data, r.w, r.h, r.n), t0 = performance.now();
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = !dxt; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
      X.shopMB = Math.round(r.levels.reduce((a, l) => a + l.data.length, 0) / 1048576 * (dxt ? 1 : 4 / 3)); renderer.initTexture(t);
      if (dxt) for (const l of r.levels) l.data = new Uint8Array(0);   // it is on the card now: no second copy in memory
      U.shopTex.value = t; U.sOn.value = 1; X.shopMs = r.ms; X.shopUp = Math.round(performance.now() - t0); X.shopHow = r.how; X.shopsReady = true;
    });
    fill(); renderer.domElement.addEventListener('webglcontextrestored', () => { U.sOn.value = 0; U.shopTex.value = blankW; fill(); });
  }
  const blank = new THREE.DataArrayTexture(new Uint8Array(4 * MAT_TEX.length).fill(255), 1, 1, MAT_TEX.length);
  blank.needsUpdate = true;
  const MU = X.MU = {
    matTex: { value: blank }, mOn: { value: 0 }, mMean: { value: MAT_TEX.map(() => new THREE.Vector3(1, 1, 1)) },
    mScale: { value: MAT_TEX.map(t => t[1]) }, mK: { value: MAT_TEX.map(t => t[2]) }, mBump: { value: MAT_TEX.map(t => t[3]) },
  };
  // colour + height (alpha) of every layer in one texture array; until it loads the materials look as before
  (function loadMat() {
    const S = 512, base = window.CFT_ASSET_BASE || '_/theme/';
    const one = f => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = base + f + '?v=1'; });
    Promise.all(MAT_TEX.map(t => Promise.all([one('mat-' + t[0] + '.jpg'), one('mat-' + t[0] + '-h.jpg')]))).then(pairs => {
      if (pairs.some(p => !p[0] || !p[1])) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * MAT_TEX.length);
      pairs.forEach(([c, h], i) => {
        g.drawImage(h, 0, 0, S, S); const hp = g.getImageData(0, 0, S, S).data;
        g.drawImage(c, 0, 0, S, S); const cp = g.getImageData(0, 0, S, S).data;
        let r = 0, gg = 0, b = 0, n = 0;
        for (let k = 0; k < cp.length; k += 4) { cp[k + 3] = hp[k]; if (!(k % 28)) { r += cp[k]; gg += cp[k + 1]; b += cp[k + 2]; n++; } }
        MU.mMean.value[i].set(r / n / 255, gg / n / 255, b / n / 255);
        data.set(cp, i * S * S * 4);
      });
      const tex = new THREE.DataArrayTexture(data, S, S, MAT_TEX.length);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      MU.matTex.value = tex; MU.mOn.value = 1;
    });
  })();
  const tangentNormal = `
	{
		vec3 nT = normalize((viewMatrix * vec4(normalize(vec3(vWN.z, 0.0, -vWN.x)), 0.0)).xyz);
		vec3 nB = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
		normal = normalize(nT * gNT.x + nB * gNT.y + normal * gNT.z);
	}`;
  const roofNormal = `
	{
		vec3 wn = normalize(vWN);
		vec3 wt = abs(wn.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-wn.z, 0.0, wn.x));
		vec3 wb = normalize(cross(wn, wt));
		vec3 nT = normalize((viewMatrix * vec4(wt, 0.0)).xyz), nB = normalize((viewMatrix * vec4(wb, 0.0)).xyz);
		normal = normalize(nT * gNT.x + nB * gNT.y + normal * gNT.z);
	}`;

  const fl1 = v => v.toFixed(1), rgb1 = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join();
  const SHOP_HEAD = WALL_HEAD.replace('SHOP_BACKLIST', winList(q => fl1(q[1]))).replace('SHOP_MAINLIST', WINS.AT.main.map(fl1).join()).replace('SHOP_NUMLIST', winList(q => fl1(q[2]))).replace('SHOP_LEDGELIST', winList(q => 'vec4(' + rgb1(q[3]) + ',' + fl1(q[4]) + ')'))
    .replace(/SHOPN/g, WINS.KINDS.length).replace(/SHOP_SHEET/g, fl1(WINS.AT.sheet[0])).replace(/SHOP_ROOM/g, fl1(WINS.AT.room)).replace(/SHOP_BACK(?!S)/g, fl1(WINS.AT.back)).replace(/SHOP_DOOR/g, fl1(WINS.AT.door)).replace(/SHOP_GLASS/g, fl1(WINS.AT.glass));
  X.wallMaterial = function () {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: ENV_K });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec3 wa;\nvarying vec3 vWA; varying vec3 vWP; varying vec3 vWN; varying vec2 vFU;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n\tvWA = wa; vFU = uv; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = SHOP_HEAD + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n\tfacade(diffuseColor.rgb);\n\tdiffuseColor.rgb = gAlb;')
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	{   // rain soaks into the wall: damp all over, wet and dark where it splashes up from the pavement
		float dw = cftEnv.y * (0.22 + 0.78 * (1.0 - smoothstep(0.15, 1.5, vFU.y * 4.0 * FH + 0.4 * sin(vFU.x * 9.0) * sin(vFU.x * 3.1 + 2.0)))) * smoothstep(0.3, 0.6, gRough);
		diffuseColor.rgb *= 1.0 - 0.38 * dw; gRough *= 1.0 - 0.5 * dw;
	}
	roughnessFactor = gRough;`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = gMetal;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + tangentNormal)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance = gEmi;');
    };
    mat.customProgramCacheKey = () => 'cft-facade2';
    return mat;
  };

  X.roofMaterial = function () {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: ENV_K });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec4 ru;\nvarying vec3 vWP; varying vec3 vWN; varying vec4 vRU;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n\tvRU = ru; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = ROOF_HEAD + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n\troofSurface(diffuseColor.rgb);\n\tdiffuseColor.rgb = gAlb;')
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	{ float dw = cftEnv.y * smoothstep(0.35, 0.9, vWN.y); diffuseColor.rgb *= 1.0 - 0.25 * dw; gRough = mix(gRough, 0.34, dw * 0.75); }   // wet flat roofs and ledges
	roughnessFactor = gRough;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + roofNormal);
    };
    mat.customProgramCacheKey = () => 'cft-roof';
    return mat;
  };

  // A vertex-coloured MeshStandardMaterial that reads the surface class `mk` (0 when a geometry has none).
  // o: {color, transparent, opacity, rough (default for class 0), instanced: true when per-instance tints, leaf / bark: one class
  // for the whole material, hair: cft-hair's hairdos (cft-world hairify), cards: leaves that bring their own photo (cft-world leafify), so no leaf detail texture on top}
  X.pbr = function (o) {
    o = o || {};
    const mat = new THREE.MeshStandardMaterial({ vertexColors: o.vertexColors !== false, color: o.color == null ? 0xffffff : o.color, roughness: o.rough || 0.78, metalness: 0, envMapIntensity: ENV_K, transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity });
    const key = 'cft-pbr' + (o.cards ? '-cards' : o.leaf ? '-leaf' : o.bark ? '-bark' : o.car ? '-car' : o.hair ? '-hair' : '');
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, MU);
      sh.vertexShader = 'attribute float mk;\nvarying float vMK; varying vec3 vLP; varying vec3 vLN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvMK = mk; vLP = position; vLN = objectNormal;');
      if (o.car) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tif (abs(mk - 1.0) > 0.4) vColor.xyz = color.xyz;');   // the instance's colour is for the paint only, not tyres, glass, chrome
      sh.fragmentShader = PBR_HEAD + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
	int K = int(vMK + 0.5);
	${o.leaf ? 'K = 8;' : o.bark ? 'K = 11;' : ''}
	{   // Blender-rendered detail texture for bark / leaves / wood / matte / metal
		int L = K == 11 ? 0 : K == 8 ? ${o.cards ? -1 : 1} : K == 10 ? 2 : K == 0 ? 3 : K == 3 ? 4 : -1;
		vec3 fwP = fwidth(vLP);
		if (mOn > 0.5 && L >= 0) {
			vec4 t = matSample(L, vLP, normalize(vLN));
			diffuseColor.rgb *= mix(vec3(1.0), t.rgb / mMean[L], mK[L]);
			// bump only while a texel still covers a pixel or more (minified it would just sparkle)
			float tpp = max(fwP.x, max(fwP.y, fwP.z)) / mScale[L] * 512.0;
			gMH = t.a; gMB = mBump[L] * (1.0 - smoothstep(0.7, 2.5, tpp));
		}
	}
	float fwL = max(fwidth(vLP.x), max(fwidth(vLP.y), fwidth(vLP.z)));
	float dK = 1.0 - smoothstep(0.004, 0.02, fwL);
	if (K == 6) diffuseColor.rgb *= 1.0 - dK * 0.09 * step(0.5, fract((vLP.x + vLP.y * 0.7 + vLP.z) * 90.0));   // cloth weave
	${o.hair ? '' : 'if (K == 7) diffuseColor.rgb *= 0.86 + 0.22 * mix(0.5, gn2(vec2((vLP.x + vLP.z) * 160.0, vLP.y * 9.0)), dK);'}  // hair strands (the hairdos bring a painted texture)
	${o.cards ? '' : 'if (K == 8) '}diffuseColor.rgb *= ${o.cards ? '1.0;   // ' : ''}0.78 + 0.4 * gn2(vLP.xz * 7.0 + vLP.y * 5.0);                               // leaves: lighter / darker clumps
	if (K == 4) diffuseColor.rgb *= 0.97 + 0.05 * gn2(vLP.xy * 80.0);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = K == 1 ? 0.26 : K == 2 ? 0.05 : K == 3 ? 0.28 : K == 4 ? 0.52 : K == 5 ? 0.12 : K == 6 ? 0.95 : K == 7 ? ${o.hair ? '0.62' : '0.42'} : K == 8 ? 0.82 : K == 9 ? 0.38 : K == 10 ? 0.8 : K == 11 ? 0.92 : roughnessFactor;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	if (gMB > 0.0) {   // bump from the detail height (three's perturbNormalArb, screen-space derivatives)
		vec2 dH = vec2(dFdx(gMH), dFdy(gMH)) * gMB;
		vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
		vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
		float det = dot(sx, r1) * faceDirection;
		normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
	}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
	metalnessFactor = K == 3 ? 0.9 : K == 1 ? 0.12 : 0.0;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	if (K == 4) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.16, 0.05, 0.03) * ${o.leaf ? '0.0' : '1.0'};   // a little warmth in the shadows of skin
	if (K == 8) reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.05, 0.09, 0.02);
	if (K == 8 || K == 6 || K == 7) {   // the sun shining through (2026-12-24): backlit leaves glow yellow-green, cloth and hair a little
		vec3 rW = -(vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz; float bl = max(dot(rW, cftSun.xyz), 0.0);
		reflectedLight.directDiffuse += diffuseColor.rgb * cftSunC.rgb * (K == 8 ? vec3(1.15, 1.2, 0.45) * 1.7 : K == 6 ? vec3(0.95) : vec3(0.55)) * (bl * bl * (0.25 + 0.75 * bl * bl) * cftSun.w * cftFx.x);
	}`);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  };

  // a flame: X.flame() = a mesh about 2.4 x 2.9 m, standing on its origin; its size follows the scale
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); flameGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const flameMat = new THREE.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  X.flame = () => { const m = new THREE.Mesh(flameGeo, flameMat); m.frustumCulled = false; m.renderOrder = 6; m.userData.shared = true; return m; };

  // ---------------------------------------------------------------- environment map (sky reflections)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, ground: { value: new THREE.Color(0x6b6a66) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) } };
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: envU,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, low, ground, sunDir, sunCol; varying vec3 vD;
      void main() { vec3 d = normalize(vD); float h = d.y;
        vec3 sky = mix(low, top, smoothstep(0.0, 0.6, h));
        vec3 c = h > 0.0 ? sky : mix(low * 0.8, ground, (1.0 - smoothstep(-0.25, 0.0, h)));
        // a band of buildings around the horizon, so reflections are not pure sky
        float city = step(h, 0.06 + 0.05 * step(0.5, fract(atan(d.z, d.x) * 6.0))) * step(-0.02, h);
        c = mix(c, ground * 1.1, city * 0.6);
        c = pow(max(c, 0.0), vec3(2.2));   // reflections are added in linear light (linearChunks)
        float s = max(0.0, dot(d, normalize(sunDir)));
        c += pow(sunCol, vec3(2.2)) * (pow(s, 600.0) * 30.0 + pow(s, 12.0) * 0.3);
        gl_FragColor = vec4(c, 1.0); }`,
  })));
  let envRT = null;
  X.envTexture = null;
  let envKept = false;
  X.updateEnv = function (top, low, sunDir, sunCol, night) {
    const g = (c, o) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11, k = 0.56; return o.setRGB(c.r + (l - c.r) * k + night * 0.1, c.g + (l - c.g) * k + night * 0.12, c.b + (l - c.b) * k + night * 0.15); };   // less blue in the shade; a cloudy glow at night
    g(top, envU.top.value); g(low, envU.low.value);
    envU.ground.value.setRGB(0.42, 0.41, 0.4).multiplyScalar(1 - night * 0.8);
    envU.sunDir.value.copy(sunDir); envU.sunCol.value.copy(sunCol).multiplyScalar(1 - night * 0.85);
    const prev = envRT;
    // three makes a small background material for this and throws it away with its shader: a 100 ms rebuild each time the light
    // of the hour changed. The first one is kept, so its shader stays (2026-12-29)
    const MB = THREE.MeshBasicMaterial.prototype, own = Object.prototype.hasOwnProperty.call(MB, 'dispose'), was = MB.dispose;
    if (!envKept) MB.dispose = function () { if (this.name !== 'PMREM.Background') was.call(this); };
    try { envRT = pmrem.fromScene(envScene, 0, 0.1, 100); } finally { if (!envKept) { envKept = true; if (own) MB.dispose = was; else delete MB.dispose; } }
    X.envTexture = envRT.texture;
    if (prev) prev.dispose();
    return X.envTexture;
  };
  X.dispose = () => { flameGeo.dispose(); flameMat.dispose(); if (envRT) envRT.dispose(); pmrem.dispose(); linearChunks(THREE, false); };
  return X;
}

window.CFTGfx = { create };
})();
