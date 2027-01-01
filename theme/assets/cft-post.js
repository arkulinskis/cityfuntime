/* City Fun Time: post-processing for high quality (2026-11-19 graphics overhaul).
   The world is drawn into an off-screen target (HDR half-float on WebGL2, 4x MSAA, with a depth texture), then:
     1. ambient occlusion (SAO-style, half resolution, from depth only) + a depth-aware blur
     2. bloom (bright pass + a 4-level down/up-sample chain), so lamps, neon, fire and the sun glow
     3. wet-ground reflections (2026-12-15, level 3 = the High preset): the ground shader leaves 1 - mirror strength in the
        alpha channel (cft-world wetify); there, a half-resolution pass marches the mirrored view ray through the depth
        texture and picks up what it hits (lamps, windows, people), blurred a little downwards like real wet asphalt
     4. one composite: AO, bloom, exposure + a filmic curve, contrast / saturation / warmth, vignette, dither (+ FXAA
        when the target has no MSAA)
     5. edge smoothing (2026-12-31, the user: "rough edge smoothing? is it called anti aliasing?"): P.setAA({samples, fx, ss}). samples = MSAA
        of the scene; fx = EDGE_FS over the finished picture (it finds each step's whole edge and moves the pixel by exactly the part
        the edge covers, so nothing between the edges changes); ss = draws the scene that much bigger and scales it down with a
        sharp cubic (DOWNS_FS). Nothing is taken from the frame before: no ghosts, no smear.
   const P = CFTPost.create(renderer, {low})   P.setSize(w, h) / P.render(scene, camera) / P.set({...}) / P.dispose()
   P.params: exposure, ao (strength 0-1), aoR (metres), bloom (strength), thr (bloom threshold), sat, con, warm, vig, crisp (sharpening, 2026-12-30).
   P.level: 1 or more = on (P.on says which effects), 0 = off (the world renders straight to the screen). P.adapt(dt) lowers the level
   when frames are slow for a few seconds (and never raises it again in this session). */
(function () {
'use strict';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const AO_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 res;          // AO target size
uniform mat4 projInv;
uniform float proj11, radius, near, far, fade, nS;
float depthAt(vec2 uv) { return texture2D(tDepth, uv).x; }
vec3 viewPos(vec2 uv, float d) {
  vec4 c = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 v = projInv * c; return v.xyz / v.w;
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float d = depthAt(vUv);
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = viewPos(vUv, d);
  float dist = -P.z;
  if (dist > fade) { gl_FragColor = vec4(1.0); return; }
  // normal from the neighbour that is closest in depth on each axis (keeps edges clean)
  vec2 px = 1.0 / res;
  vec3 Pr = viewPos(vUv + vec2(px.x, 0.0), depthAt(vUv + vec2(px.x, 0.0)));
  vec3 Pl = viewPos(vUv - vec2(px.x, 0.0), depthAt(vUv - vec2(px.x, 0.0)));
  vec3 Pu = viewPos(vUv + vec2(0.0, px.y), depthAt(vUv + vec2(0.0, px.y)));
  vec3 Pd = viewPos(vUv - vec2(0.0, px.y), depthAt(vUv - vec2(0.0, px.y)));
  vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
  vec3 dy = abs(Pu.z - P.z) < abs(P.z - Pd.z) ? Pu - P : P - Pd;
  vec3 N = normalize(cross(dx, dy));
  float r = radius * (1.0 + dist * 0.012);               // a bigger reach far away, so whole buildings shade the street
  float ssR = r * proj11 * 0.5 * res.y / dist;           // the radius in AO pixels
  ssR = min(ssR, 90.0);
  if (ssR < 1.0) { gl_FragColor = vec4(1.0); return; }
  float ang = hash12(gl_FragCoord.xy) * 6.2831853, sum = 0.0;
  const int N_S = 12;
  for (int i = 0; i < N_S; i++) {
    if (float(i) >= nS) break;                           // half the samples on fxq 2 and below
    float a = (float(i) + 0.5) / nS;
    float rr = a * a;                                    // more samples near the centre
    float th = ang + a * 6.2831853 * 3.0;
    vec2 o = vec2(cos(th), sin(th)) * rr * ssR * px;
    vec2 suv = vUv + o;
    float sd = depthAt(suv);
    if (sd >= 0.99999) continue;
    vec3 S = viewPos(suv, sd), v = S - P;
    float vv = dot(v, v), vn = dot(v, N);
    float fall = max(0.0, 1.0 - vv / (r * r));
    sum += fall * max(0.0, vn - 0.012 * dist) / (vv + 0.02);
  }
  float ao = max(0.0, 1.0 - 2.2 * sum / nS);
  ao = mix(ao, 1.0, smoothstep(fade * 0.55, fade, dist));
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`;

// depth-aware 9-tap blur (run twice: across, then down)
const BLUR_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tAO, tDepth;
uniform vec2 dir;
uniform float near, far;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main() {
  float d0 = lin(texture2D(tDepth, vUv).x), sum = 0.0, wsum = 0.0;
  for (int i = -4; i <= 4; i++) {
    vec2 uv = vUv + dir * float(i);
    float w = exp(-float(i * i) / 10.0);
    float dz = abs(lin(texture2D(tDepth, uv).x) - d0) / max(d0, 0.5);
    w *= max(0.0, 1.0 - dz * 18.0);
    sum += texture2D(tAO, uv).x * w; wsum += w;
  }
  float ao = wsum > 0.0 ? sum / wsum : 1.0;
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`;

const SSR_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform mat4 proj, projInv, camW;
uniform vec3 upV;
uniform vec4 gStep[10];   // rings in the puddles: the ground's own list (cft-ground.js)
uniform float time;
vec3 viewPos(vec2 uv, float d) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
${window.CFTWater ? '#define gvn vn\n' + window.CFTWater.WAVES : 'vec2 wWave(vec2 p, float t, float px, float r, out float l) { l = 0.0; return vec2(0.0); } float wRuf(vec2 p, float t) { return 0.0; }'}
void main() {
  float m = 1.0 - texture2D(tColor, vUv).a;
  gl_FragColor = vec4(0.0);
  if (m < 0.012) return;
  float d = texture2D(tDepth, vUv).x;
  if (d >= 0.99999) return;
  vec3 P = viewPos(vUv, d), V = normalize(P);
  vec3 wp = (camW * vec4(P, 1.0)).xyz;
  // slow ripples in a puddle: the mirrored world sways a little. A pond has its own waves, the same ones its surface is drawn with.
  float mk = fract((1.0 - texelFetch(tColor, ivec2(vUv * vec2(textureSize(tColor, 0))), 0).a) * 64.0), nl = 0.035;
  vec2 rip = vec2(vn(wp.xz * 2.3 + time * 0.35), vn(wp.xz * 2.3 + 9.0 - time * 0.31)) - 0.5 + (vec2(vn(wp.xz * 9.0), vn(wp.xz * 9.0 + 4.0)) - 0.5) * 0.5;
  mat3 vm = mat3(camW);
  if (mk > 0.25 && mk < 0.75) {
    float dist = -P.z, lost, ny = max(abs(dot(V, upV)), 0.03), pxm = dist * 0.0017 / ny; vec2 w = wWave(wp.xz, time, pxm, wRuf(wp.xz, time), lost);
    float j = hash12(gl_FragCoord.xy + 7.0) - 0.5; rip = -w + vec2(0.0); nl = 0.75;
    vec3 g = normalize(vec3(wp.x - camW[3].x, 0.0, wp.z - camW[3].z)); rip += g.xz * j * sqrt(lost) * 1.6;      // the waves too small to draw stretch the mirror image towards you
  }
  else for (int i = 0; i < 10; i++) {   // where a foot or a tyre came down: the picture in the puddle bends with the rings (2027-01-01)
    vec4 S = gStep[i]; if (S.w < 0.01 || S.z > 2.6 || -P.z > 22.0) continue;
    vec2 q = wp.xz - S.xy; float R0 = length(q), f = R0 - S.z * 1.1;
    if (abs(f) < 1.0) rip += q / max(R0, 0.03) * cos(f * 24.0) * exp(-f * f * 9.0 - S.z * 1.5) * S.w * 4.5;
  }
  vec3 N = normalize(upV + (vec3(rip.x, 0.0, rip.y) * nl) * vm);
  vec3 R = reflect(V, N);
  if (dot(R, upV) < 0.0) R = reflect(V, upV);
  float st = 0.12 + (-P.z) * 0.012, t = st * (0.4 + 0.9 * hash12(gl_FragCoord.xy)), tp = 0.0, hit = 0.0;
  vec2 uv = vUv;
  for (int i = 0; i < 34; i++) {
    vec3 Q = P + R * t;
    vec4 c = proj * vec4(Q, 1.0);
    if (c.w <= 0.0) break;
    uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sd = texture2D(tDepth, uv).x;
    if (sd < 0.99999) {
      float dz = viewPos(uv, sd).z - Q.z;            // > 0: the ray went behind what is drawn there
      if (dz > 0.0 && dz < st * 2.2 + 0.25) {
        float a = tp, b = t;                         // close in on the surface
        for (int k = 0; k < 5; k++) {
          float mid = (a + b) * 0.5; vec3 M = P + R * mid; vec4 mc = proj * vec4(M, 1.0); vec2 mu = mc.xy / mc.w * 0.5 + 0.5;
          if (viewPos(mu, texture2D(tDepth, mu).x).z > M.z) { b = mid; uv = mu; } else a = mid;
        }
        hit = 1.0; break;
      }
    }
    tp = t; t += st; st *= 1.16;
  }
  if (hit < 0.5) return;
  vec2 e = smoothstep(vec2(0.0), vec2(0.09), uv) * smoothstep(vec2(0.0), vec2(0.09), 1.0 - uv);
  vec4 s = texture2D(tColor, uv);
  if (s.a < 0.98) { s.rgb *= 0.6; }                  // ground seen in the ground: keep it quiet
  hit *= e.x * e.y;
  gl_FragColor = vec4(min(pow(max(s.rgb, 0.0), vec3(2.2)), vec3(6.0)) * hit, hit);
}`;

// God rays (2026-12-24): from every pixel towards the sun on the screen, how much open sky lies on the way (quarter size, one
// pass + a smoothing pass). Buildings, trees and people cut the shafts out by themselves.
const RAY_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform vec2 sun; uniform float aspect, amt;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec2 d = sun - vUv; float L = length(d * vec2(aspect, 1.0));
  vec2 stp = d * min(1.0, 0.75 / max(L, 1e-3)) / 22.0;
  vec2 uv = vUv + stp * hash12(gl_FragCoord.xy);
  float s = 0.0, w = 1.0, ws = 0.0;
  for (int i = 0; i < 22; i++) {
    vec2 q = clamp(uv, vec2(0.002), vec2(0.998));
    float o = length((uv - sun) * vec2(aspect, 1.0));
    s += step(0.99999, texture2D(tDepth, q).x) * w * exp(-o * o * 3.2); ws += w;
    w *= 0.955; uv += stp;
  }
  float g = s / ws * exp(-L * 0.9);
  gl_FragColor = vec4(vec3(g * amt), 1.0);
}`;
const RAYBLUR_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 sun;
void main() {
  vec2 stp = (sun - vUv) * 0.018; float s = 0.0;
  for (int i = -3; i <= 3; i++) s += texture2D(tSrc, vUv + stp * float(i)).x;
  gl_FragColor = vec4(vec3(s / 7.0), 1.0);
}`;

// Projected marks (2026-12-25): paint, scorch, wet splashes and stickers. Each is a box in the world; every pixel already
// drawn inside it is painted along the box's axis, so a mark bends over kerbs, bins, sills and steps like a real one.
// They go into their own picture; the composite lays it over the scene with the light that is already there.
const DECAL_VS = `
attribute vec4 iP, iN, iC; attribute vec2 iK;
varying vec3 vO, vN, vT, vB; varying vec4 vC; varying vec3 vS;
void main() {
  vN = normalize(iN.xyz); vT = normalize(cross(abs(vN.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), vN)); vB = cross(vN, vT);
  vO = iP.xyz; vC = iC; vS = vec3(iP.w, iN.w, iK.x + iK.y * 0.999);
  gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + (vT * position.x + vB * position.y) * iP.w + vN * position.z * iN.w, 1.0);
}`;
const DECAL_FS = `
precision highp float;
varying vec3 vO, vN, vT, vB; varying vec4 vC; varying vec3 vS;
uniform sampler2D tDepth; uniform vec2 res; uniform mat4 projInv, camW;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 uv = gl_FragCoord.xy / res; float d = texture2D(tDepth, uv).x;
  vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 w = (camW * vec4(v.xyz / v.w, 1.0)).xyz;
  vec3 g = cross(dFdx(w), dFdy(w)); g /= max(length(g), 1e-9);
  if (dot(g, camW[3].xyz - w) < 0.0) g = -g;
  vec3 r = w - vO; vec2 p = vec2(dot(r, vT), dot(r, vB)) / vS.x; float z = abs(dot(r, vN)) / vS.y;
  if (d >= 0.99999 || z > 1.0 || max(abs(p.x), abs(p.y)) > 1.0) discard;
  float kind = floor(vS.z), sd = fract(vS.z) * 91.7, a = 0.0, L = length(p); vec3 col = vC.rgb;
  if (kind < 0.5) {                                  // scorch: soot with a ragged edge, ash in the middle
    float n = vn(p * 3.1 + sd) * 0.6 + vn(p * 8.3 + sd) * 0.4;
    a = (1.0 - smoothstep(0.35, 0.95, L + (n - 0.5) * 0.7)) * 0.9; col = mix(col, vec3(0.32, 0.3, 0.28), smoothstep(0.55, 0.8, n) * 0.5 * (1.0 - L));
  } else if (kind < 2.5) {                           // 1 paint, 2 water: a blob with arms, and drops thrown out round it
    float an = atan(p.y, p.x), arm = pow(vn(vec2(an * 2.6 + sd, sd)) * 0.55 + vn(vec2(-an * 5.2 + sd, sd + 4.0)) * 0.45, 2.0);
    float e = 0.36 + 0.62 * arm * smoothstep(3.14159, 2.7, abs(an)) + 0.05 * vn(p * 9.0 + sd);
    a = 1.0 - smoothstep(e - 0.03, e, L);
    vec2 c = floor(p * 6.0 + sd), f = fract(p * 6.0 + sd) - 0.5; float h = h21(c);
    a = max(a, step(0.72, h) * (1.0 - smoothstep(0.1 + 0.25 * fract(h * 7.0), 0.14 + 0.25 * fract(h * 7.0), length(f))) * (1.0 - smoothstep(0.7, 0.95, L)));
    if (kind < 1.5) col *= 0.86 + 0.3 * smoothstep(e - 0.16, e - 0.04, L) + 0.12 * vn(p * 5.0 + sd); else a *= 0.5;
  } else {                                           // 3 a sticker: white edge, a star / heart / smile inside
    float big = 1.0 - smoothstep(0.93, 0.96, L), in_ = 1.0 - smoothstep(0.8, 0.83, L), k = fract(vS.z) * 3.0, s;
    if (k < 1.0) { float an = atan(p.x, p.y); s = 1.0 - smoothstep(0.0, 0.05, L - mix(0.28, 0.62, abs(fract(an / 1.25664 + 0.5) - 0.5) < 0.5 ? 1.0 - 2.0 * abs(fract(an / 1.25664 + 0.5) - 0.5) : 0.0)); }
    else if (k < 2.0) { vec2 q = vec2(abs(p.x), p.y + 0.12) * 1.75; float hh = q.y - sqrt(q.x) * 0.72; s = 1.0 - smoothstep(0.78, 0.86, sqrt(q.x * q.x + hh * hh)); }
    else { s = max(1.0 - smoothstep(0.09, 0.12, length(vec2(abs(p.x) - 0.27, p.y - 0.2))), (1.0 - smoothstep(0.05, 0.08, abs(L - 0.48))) * step(p.y, -0.08)); }
    col = mix(vec3(0.96), mix(col, k < 2.0 ? vec3(1.0) : vec3(0.1, 0.08, 0.2), s), in_); col *= 0.9 + 0.12 * vn(p * 7.0 + sd);
    a = big * (0.94 - 0.5 * smoothstep(0.62, 0.8, vn(p * 3.0 + sd)));      // worn through in places
  }
  a *= vC.a * smoothstep(0.12, 0.4, dot(g, vN)) * (1.0 - smoothstep(0.75, 1.0, z)) * (1.0 - smoothstep(48.0, 68.0, length(camW[3].xyz - w)));
  gl_FragColor = vec4(col * a, a);
}`;

const BRIGHT_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform vec2 px;
uniform float thr;
vec3 pick(vec2 uv) { vec3 c = texture2D(tColor, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * max(0.0, l - thr) / max(l, 1e-4); }
void main() {
  // 4 taps = a soft downsample, so single bright pixels do not flicker
  vec3 c = pick(vUv + px * vec2(-0.5, -0.5)) + pick(vUv + px * vec2(0.5, -0.5)) + pick(vUv + px * vec2(-0.5, 0.5)) + pick(vUv + px * vec2(0.5, 0.5));
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

const DOWN_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 px;   // source texel
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0, -1.0)).rgb;
  c += texture2D(tSrc, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;

const UP_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc, tBase;
uniform vec2 px;   // source texel
void main() {
  vec3 c = texture2D(tSrc, vUv + px * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0, 0.0)).rgb;
  c += texture2D(tSrc, vUv + px * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + px * vec2(0.0, 1.0)).rgb;
  c = c * 0.18 + texture2D(tSrc, vUv).rgb * 0.28;
  gl_FragColor = vec4(c + texture2D(tBase, vUv).rgb, 1.0);
}`;

// The last pass (2026-12-29), over the finished picture: motion blur worked out from the depth and where the camera was one
// frame ago (never on you: nearer than `keep` stays sharp), and a soft background behind the people in a conversation.
const FIN_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc, tDepth; uniform mat4 projInv, camW, prevVP; uniform vec2 px; uniform float amt, keep, dof, focus;
vec3 viewAt(vec2 uv) { vec4 p = projInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb, v = viewAt(vUv); float dist = min(length(v), 1500.0);
  if (amt > 0.001 && dist > keep) {
    vec4 q = prevVP * (camW * vec4(v, 1.0)); vec2 vel = q.w > 0.0 ? (vUv - (q.xy / q.w * 0.5 + 0.5)) * amt : vec2(0.0);
    float L = length(vel); vel *= min(1.0, 0.03 / max(L, 1e-5)) * smoothstep(keep, keep * 1.7, dist);
    if (length(vel / px) > 0.8) {
      float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5, n = 1.0;
      for (int i = 0; i < 8; i++) { vec2 uv = clamp(vUv + vel * ((float(i) + 0.5 + j * 0.7) / 8.0 - 0.5), px, 1.0 - px); float w = step(keep, length(viewAt(uv))); c += texture2D(tSrc, uv).rgb * w; n += w; }
      c /= n;
    }
  }
  if (dof > 0.01) {
    float r = dof * clamp((dist - focus * 1.35) / (focus * 2.5), 0.0, 1.0) * 0.0085, n = 1.0;
    if (r > px.y * 0.6) {
      for (int i = 0; i < 22; i++) {
        float a = float(i) * 2.39996, k = sqrt((float(i) + 0.5) / 22.0); vec2 uv = clamp(vUv + vec2(cos(a) * px.x / px.y, sin(a)) * k * r, px, 1.0 - px);
        vec3 s = texture2D(tSrc, uv).rgb; float w = step(focus * 1.3, length(viewAt(uv))) * (1.0 + 1.6 * smoothstep(0.72, 1.0, max(s.r, max(s.g, s.b))));   // lights open up into discs; nobody in front smears in
        c += s * w; n += w;
      }
      c /= n;
    }
  }
  gl_FragColor = vec4(c, 1.0);
}`;
// Edge smoothing over the finished picture: steps that MSAA can't see (drawn in a shader, cut out of a texture, made by the light).
// Which way the edge runs, how far it goes both ways, and how much of this pixel the other side covers.
const EDGE_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 px;
float L(vec2 uv) { return dot(texture2D(tSrc, uv).rgb, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb; float m = dot(c, vec3(0.299, 0.587, 0.114));
  float n = L(vUv + vec2(0.0, px.y)), s = L(vUv - vec2(0.0, px.y)), e = L(vUv + vec2(px.x, 0.0)), w = L(vUv - vec2(px.x, 0.0));
  float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), rng = hi - lo;
  gl_FragColor = vec4(c, 1.0);
  if (rng < max(0.055, hi * 0.13)) return;
  float ne = L(vUv + px), sw = L(vUv - px), nw = L(vUv + vec2(-px.x, px.y)), se = L(vUv + vec2(px.x, -px.y));
  float eh = abs(nw + sw - 2.0 * w) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e), ev = abs(nw + ne - 2.0 * n) + 2.0 * abs(w + e - 2.0 * m) + abs(sw + se - 2.0 * s);
  bool hz = eh >= ev; float a = hz ? s : w, b = hz ? n : e, ga = abs(a - m), gb = abs(b - m), stp = hz ? px.y : px.x;
  float g = max(ga, gb) * 0.25, mid; if (ga >= gb) { stp = -stp; mid = 0.5 * (a + m); } else mid = 0.5 * (b + m);
  vec2 q = vUv, o = hz ? vec2(px.x, 0.0) : vec2(0.0, px.y); if (hz) q.y += stp * 0.5; else q.x += stp * 0.5;
  vec2 p1 = q - o, p2 = q + o; float d1 = L(p1) - mid, d2 = L(p2) - mid; bool r1 = abs(d1) >= g, r2 = abs(d2) >= g;
  for (int i = 0; i < 10; i++) {
    if (r1 && r2) break;
    float k = i < 4 ? 1.0 : i < 7 ? 2.0 : 4.0;
    if (!r1) { p1 -= o * k; d1 = L(p1) - mid; r1 = abs(d1) >= g; }
    if (!r2) { p2 += o * k; d2 = L(p2) - mid; r2 = abs(d2) >= g; }
  }
  float l1 = hz ? vUv.x - p1.x : vUv.y - p1.y, l2 = hz ? p2.x - vUv.x : p2.y - vUv.y; bool one = l1 < l2;
  float off = ((one ? d1 : d2) < 0.0) != (m < mid) ? 0.5 - min(l1, l2) / (l1 + l2) : 0.0;
  float av = (2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0, sp = smoothstep(0.0, 1.0, clamp(abs(av - m) / rng, 0.0, 1.0));   // a lone bright or dark dot: a little
  off = max(off, sp * sp * 0.3);
  vec2 f = vUv; if (hz) f.y += off * stp; else f.x += off * stp;
  gl_FragColor = vec4(texture2D(tSrc, f).rgb, 1.0);
}`;
// from the bigger picture to the screen's own pixels: a cubic as wide as one screen pixel asks for (it keeps edges crisp)
const DOWNS_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 size; uniform float k;
float w3(float x) { x = abs(x); return x < 1.0 ? (1.4 * x - 2.4) * x * x + 1.0 : x < 2.0 ? ((-0.6 * x + 3.0) * x - 4.8) * x + 2.4 : 0.0; }
void main() {
  vec2 p = vUv * size - 0.5, b = floor(p) - 2.0; vec3 c = vec3(0.0); float s = 0.0; ivec2 mx = ivec2(size) - 1;
  for (int y = 0; y < 6; y++) { float wy = w3((b.y + float(y) - p.y) / k); if (wy == 0.0) continue;
    for (int x = 0; x < 6; x++) { float w = wy * w3((b.x + float(x) - p.x) / k); c += texelFetch(tSrc, clamp(ivec2(b) + ivec2(x, y), ivec2(0), mx), 0).rgb * w; s += w; } }
  gl_FragColor = vec4(clamp(c / s, 0.0, 1.0), 1.0);
}`;
const COMP_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tAO, tBloom, tRefl, tRay, tDecal; uniform float useDecal, decalAmb;
uniform vec3 rayC, shT, hiT; uniform float useRay, grade;
uniform vec2 px, rpx;
uniform float useRefl, reflK;
uniform float aoK, bloomK, exposure, sat, con, warm, vig, fxaa, useAO, crisp;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 fetch(vec2 uv) { return texture2D(tColor, uv).rgb; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fxaaColor(vec2 uv) {
  vec3 m = fetch(uv), n = fetch(uv + vec2(0.0, -px.y)), s = fetch(uv + vec2(0.0, px.y)), e = fetch(uv + vec2(px.x, 0.0)), w = fetch(uv - vec2(px.x, 0.0));
  float lm = luma(m), ln = luma(n), ls = luma(s), le = luma(e), lw = luma(w);
  float mn = min(lm, min(min(ln, ls), min(le, lw))), mx = max(lm, max(max(ln, ls), max(le, lw)));
  if (mx - mn < max(0.04, mx * 0.12)) return m;
  vec2 dir = vec2(ln - ls, le - lw);   // along the edge (perpendicular to the gradient)
  float rc = 1.0 / (min(abs(dir.x), abs(dir.y)) + 0.02);
  dir = clamp(dir * rc, -2.0, 2.0) * px;
  vec3 a = 0.5 * (fetch(uv + dir * (1.0 / 3.0 - 0.5)) + fetch(uv + dir * (2.0 / 3.0 - 0.5)));
  vec3 b = a * 0.5 + 0.25 * (fetch(uv - dir * 0.5) + fetch(uv + dir * 0.5));
  float lb = luma(b);
  return (lb < mn || lb > mx) ? a : b;
}
void main() {
  vec3 c = fxaa > 0.5 ? fxaaColor(vUv) : fetch(vUv);
  if (crisp > 0.001) {   // sharpen what is a little soft, leave hard edges alone (no halos): the more contrast round a pixel, the less
    vec3 n = fetch(vUv + vec2(0.0, px.y)), s = fetch(vUv - vec2(0.0, px.y)), e = fetch(vUv + vec2(px.x, 0.0)), w = fetch(vUv - vec2(px.x, 0.0)), lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
    vec3 k = sqrt(clamp(min(lo, 1.0 - min(hi, 1.0)) / max(hi, 1e-3), 0.0, 1.0));
    c = clamp(c + (c - (n + s + e + w) * 0.25) * k * crisp, lo * 0.9, hi * 1.08);
  }
  if (useDecal > 0.5) { vec4 d = texture2D(tDecal, vUv); c = c * (1.0 - d.a) + d.rgb * (decalAmb * (0.5 + 0.75 * min(luma(c), 1.0))); }
  if (useAO > 0.5) { float ao = mix(1.0, texture2D(tAO, vUv).x, aoK); c *= ao + (1.0 - ao) * ao * vec3(0.05, 0.05, 0.16); }   // shade in a corner is a little blue, not black
  c += texture2D(tBloom, vUv).rgb * bloomK;
  // the scene is drawn in display (gamma) colours: go linear, expose, filmic curve, back
  vec3 lin = pow(max(c, 0.0), vec3(2.2));
  if (useRefl > 0.5) {
    float m = 1.0 - texture2D(tColor, vUv).a;
    if (m > 0.012) {   // mirror image, smeared downwards (rougher = more), over the ground's own sky reflection
      vec4 r = texture2D(tRefl, vUv) * 0.28;
      r += (texture2D(tRefl, vUv + rpx * vec2(0.5, 1.5)) + texture2D(tRefl, vUv - rpx * vec2(0.5, 1.5))) * 0.2;
      r += (texture2D(tRefl, vUv + rpx * vec2(-0.5, 3.5)) + texture2D(tRefl, vUv - rpx * vec2(-0.5, 3.5))) * 0.11;
      r += texture2D(tRefl, vUv + rpx * vec2(0.0, 6.0)) * 0.05 + texture2D(tRefl, vUv - rpx * vec2(0.0, 6.0)) * 0.05;
      float k = m * reflK;
      lin = lin * (1.0 - min(0.85, r.a * m * 1.2)) + r.rgb * k;
    }
  }
  if (useRay > 0.5) { float r = texture2D(tRay, vUv).x; lin += rayC * r * (1.0 - 0.45 * clamp(dot(lin, vec3(0.3333)), 0.0, 1.0)); }
  lin *= exposure;
  c = pow(aces(lin), vec3(1.0 / 2.2));
  float l = luma(c);
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * con + 0.5;
  c += vec3(0.012, 0.004, -0.014) * warm;
  { float t = clamp(l, 0.0, 1.0); c += grade * (shT * (1.0 - t) * (1.0 - t) + hiT * t * t * (1.0 - 0.5 * t)); }   // split tone: the shadows' colour, the lights' colour
  vec2 q = vUv - 0.5;
  c *= 1.0 - vig * smoothstep(0.32, 0.92, dot(q, q) * 2.2);
  // tiny dither so the sky gradient never bands
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

function create(renderer, opts) {
  const THREE = window.THREE;
  opts = opts || {};
  const gl2 = renderer.capabilities.isWebGL2;
  const halfOK = gl2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const P = {
    level: 3,
    params: { exposure: 0.84, ao: 0.9, aoR: 1.5, bloom: 0.45, thr: 0.98, sat: 1.1, con: 1.04, warm: 1, vig: 0.26, refl: 1.15, crisp: 0.9 },
    // the look round (2026-12-24): fxq 3 = all, 2 = no god rays + half the AO samples, 1 = the grade only, 0 = the plain picture
    // (cft-world fxTick copies PERF.fxq here). sun = {dir (world), col [linear], k 0..1}; shT / hiT = split-tone colours of the hour
    // on = the switches of the graphics panel (2026-12-25, cft-world FX_LIST): each off one skips its pass
    on: { ao: true, rays: true, mirror: true, decals: true, grade: true, blur: true, focus: true, crisp: true }, fin: { k: 0, keep: 6, dof: 0, focus: 3, dt: 1 / 60 },   // fin: cft-world draw()
    decals: [], decalAmb: 1,
    fxq: 3, sun: { dir: new THREE.Vector3(0, 1, 0), col: [1, 0.8, 0.5], k: 0 }, shT: [0, 0, 0], hiT: [0, 0, 0],
    info: null,
  };
  const msaa = gl2 ? 4 : 0;
  const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
  let W = 1, H = 1, OW = 1, OH = 1;   // the picture we draw, and the screen's own pixels (P.setAA ss)
  const depthTex = new THREE.DepthTexture(1, 1);
  depthTex.type = THREE.UnsignedIntType;
  const rtScene = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: msaa, depthTexture: depthTex, stencilBuffer: false });
  const rtAO = new THREE.WebGLRenderTarget(1, 1, lin), rtAO2 = new THREE.WebGLRenderTarget(1, 1, lin);
  const rtR = new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType }, lin));
  const bloomType = halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rtB = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: bloomType }, lin)));
  const rtU = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: bloomType }, lin)));

  const rtRay = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: bloomType }, lin)));
  const rtDecal = new THREE.WebGLRenderTarget(1, 1, lin);
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const aoMat = mat(AO_FS, { tDepth: { value: depthTex }, res: { value: new THREE.Vector2() }, projInv: { value: new THREE.Matrix4() }, proj11: { value: 1 }, radius: { value: 1.4 }, near: { value: 0.3 }, far: { value: 2000 }, fade: { value: 220 }, nS: { value: 12 } });
  const rayMat = mat(RAY_FS, { tDepth: { value: depthTex }, sun: { value: new THREE.Vector2() }, aspect: { value: 1 }, amt: { value: 1 } });
  const rayBlurMat = mat(RAYBLUR_FS, { tSrc: { value: rtRay[0].texture }, sun: { value: new THREE.Vector2() } });
  const blurMat = mat(BLUR_FS, { tAO: { value: null }, tDepth: { value: depthTex }, dir: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 2000 } });
  const ssrMat = mat(SSR_FS, { tColor: { value: rtScene.texture }, tDepth: { value: depthTex }, proj: { value: null }, projInv: { value: null }, camW: { value: null }, upV: { value: new THREE.Vector3() }, time: { value: 0 }, gStep: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 9, 0)) } });
  P.rings = u => { ssrMat.uniforms.gStep = u; };
  const brightMat = mat(BRIGHT_FS, { tColor: { value: rtScene.texture }, px: { value: new THREE.Vector2() }, thr: { value: 0.8 } });
  const downMat = mat(DOWN_FS, { tSrc: { value: null }, px: { value: new THREE.Vector2() } });
  const upMat = mat(UP_FS, { tSrc: { value: null }, tBase: { value: null }, px: { value: new THREE.Vector2() } });
  const compMat = mat(COMP_FS, { tColor: { value: rtScene.texture }, tAO: { value: rtAO.texture }, tBloom: { value: rtU[0].texture }, px: { value: new THREE.Vector2() }, aoK: { value: 0.8 }, bloomK: { value: 0.5 }, exposure: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, warm: { value: 1 }, vig: { value: 0.3 }, fxaa: { value: msaa ? 0 : 1 }, useAO: { value: 1 }, crisp: { value: 0 }, tRefl: { value: rtR.texture }, rpx: { value: new THREE.Vector2() }, useRefl: { value: 0 }, reflK: { value: 1 }, tRay: { value: rtRay[1].texture }, rayC: { value: new THREE.Vector3() }, useRay: { value: 0 }, tDecal: { value: rtDecal.texture }, useDecal: { value: 0 }, decalAmb: { value: 1 }, shT: { value: new THREE.Vector3() }, hiT: { value: new THREE.Vector3() }, grade: { value: 1 } });
  // the marks, all in one draw: P.decals = [{x, y, z, nx, ny, nz, size, depth, r, g, b, a, kind, seed}]
  const DN = 96, dGeo = new THREE.InstancedBufferGeometry(), dAt = {}, dBox = new THREE.BoxGeometry(2, 2, 2);
  dGeo.setIndex(dBox.index); dGeo.setAttribute('position', dBox.attributes.position);
  for (const [n, s] of [['iP', 4], ['iN', 4], ['iC', 4], ['iK', 2]]) { dAt[n] = new THREE.InstancedBufferAttribute(new Float32Array(DN * s), s).setUsage(THREE.DynamicDrawUsage); dGeo.setAttribute(n, dAt[n]); }
  const dMat = new THREE.ShaderMaterial({ vertexShader: DECAL_VS, fragmentShader: DECAL_FS, uniforms: { tDepth: { value: depthTex }, res: { value: new THREE.Vector2() }, projInv: { value: new THREE.Matrix4() }, camW: { value: new THREE.Matrix4() } },
    side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  dMat.extensions.derivatives = true;
  const dMesh = new THREE.Mesh(dGeo, dMat), dScene = new THREE.Scene(); dMesh.frustumCulled = false; dScene.add(dMesh);
  const _cc = new THREE.Color();
  function drawDecals(camera) {
    const n = Math.min(DN, P.decals.length);
    for (let i = 0; i < n; i++) { const q = P.decals[i]; dAt.iP.setXYZW(i, q.x, q.y, q.z, q.size); dAt.iN.setXYZW(i, q.nx, q.ny, q.nz, q.depth); dAt.iC.setXYZW(i, q.r, q.g, q.b, q.a); dAt.iK.setXY(i, q.kind, q.seed); }
    for (const k in dAt) dAt[k].needsUpdate = true;
    dGeo.instanceCount = n;
    if (rtDecal.width !== W || rtDecal.height !== H) rtDecal.setSize(W, H);
    dMat.uniforms.res.value.set(W, H); dMat.uniforms.projInv.value.copy(camera.projectionMatrixInverse); dMat.uniforms.camW.value.copy(camera.matrixWorld);
    renderer.getClearColor(_cc); const ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rtDecal); renderer.clear(); renderer.render(dScene, camera); renderer.setClearColor(_cc, ca);
  }
  const _sv = new THREE.Vector3();
  let rtLook = null; P.looks = window.CFTLooks && window.CFTLooks.list.length ? window.CFTLooks.create(THREE) : null;
  let rtTale = null; const TL = window.CFT_DATA && window.CFT_DATA.TALE; P.tale = window.CFTLooks && TL ? window.CFTLooks.create(THREE, Object.keys(TL.LOOKS).map(k => [k, TL.LOOKS[k][0], TL.LOOKS[k][1], 'tale', TL.LOOKS[k][2]])) : null;   // whoever you are helping: over your own style (cft-tale.js)

  const finMat = mat(FIN_FS, { tSrc: { value: null }, tDepth: { value: depthTex }, projInv: { value: new THREE.Matrix4() }, camW: { value: new THREE.Matrix4() }, prevVP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, amt: { value: 0 }, keep: { value: 6 }, dof: { value: 0 }, focus: { value: 3 } });
  const wasVP = new THREE.Matrix4(), wasAt = new THREE.Vector3(1e9, 0, 0); let rtFin = null;
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

  P.setSize = function (w, h) {
    // w, h = drawing-buffer pixels
    OW = Math.max(1, w | 0); OH = Math.max(1, h | 0);
    let k = gl2 ? AA.ss : 1; if (k > 1) { k = Math.min(k, Math.sqrt(AA.most / (OW * OH)), renderer.capabilities.maxTextureSize / Math.max(OW, OH)); if (k < 1.12) k = 1; }   // a 4K screen is fine enough already
    P.ss = k; W = Math.round(OW * k); H = Math.round(OH * k);
    rtScene.setSize(W, H);
    const aw = Math.max(1, W >> 1), ah = Math.max(1, H >> 1);
    rtAO.setSize(aw, ah); rtAO2.setSize(aw, ah); rtR.setSize(aw, ah);
    rtRay.forEach(r => r.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)));
    for (let i = 0; i < rtB.length; i++) rtB[i].setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)));
    for (let i = 0; i < rtU.length; i++) rtU[i].setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)));
  };
  P.set = o => Object.assign(P.params, o || {});
  // edge smoothing samples (4, 2, 0 = FXAA in the last pass instead); P.bloomOn = false skips the glow (cft-world applyPerf)
  P.bloomOn = true;
  P.setSamples = n => { n = gl2 ? n : 0; if (rtScene.samples === n) return; rtScene.samples = n; rtScene.dispose(); };
  // {samples, fx: the pass over the finished picture, ss: how much bigger the scene is drawn}: see 5 at the top
  const AA = { fx: true, ss: 1, most: 9.5e6 };
  P.ss = 1; P.aa = AA;
  P.setAA = o => { P.setSamples(o.samples); AA.fx = !!o.fx; const s = o.ss || 1; if (s !== AA.ss) { AA.ss = s; P.setSize(OW, OH); } };
  const edgeMat = mat(EDGE_FS, { tSrc: { value: null }, px: { value: new THREE.Vector2() } }), downsMat = mat(DOWNS_FS, { tSrc: { value: null }, size: { value: new THREE.Vector2() }, k: { value: 1 } });
  let rtEdge = null;

  P.render = function (scene, camera) {
    if (P.level <= 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); P.info = { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }; return; }
    const p = P.params, auto = renderer.info.autoReset;
    renderer.info.autoReset = false; renderer.info.reset();
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, camera);
    P.info = { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
    const useAO = P.level >= 1 && P.on.ao && p.ao > 0.01;
    if (useAO) {
      const u = aoMat.uniforms;
      u.res.value.set(rtAO.width, rtAO.height);
      u.projInv.value.copy(camera.projectionMatrixInverse);
      u.proj11.value = camera.projectionMatrix.elements[5];
      u.radius.value = p.aoR; u.nS.value = P.fxq >= 3 ? 12 : 6; u.near.value = camera.near; u.far.value = camera.far;
      pass(aoMat, rtAO);
      blurMat.uniforms.near.value = camera.near; blurMat.uniforms.far.value = camera.far;
      blurMat.uniforms.tAO.value = rtAO.texture; blurMat.uniforms.dir.value.set(1.6 / rtAO.width, 0); pass(blurMat, rtAO2);
      blurMat.uniforms.tAO.value = rtAO2.texture; blurMat.uniforms.dir.value.set(0, 1.6 / rtAO.height); pass(blurMat, rtAO);
    }
    const useDecal = P.on.decals && (P.decals.length > 0 || P.warm);
    if (useDecal) drawDecals(camera);
    const useRefl = P.on.mirror && p.refl > 0.01;
    if (useRefl) {
      const u = ssrMat.uniforms;
      u.proj.value = camera.projectionMatrix; u.projInv.value = camera.projectionMatrixInverse; u.camW.value = camera.matrixWorld;
      u.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); u.time.value = (performance.now() / 1000) % 1000;
      pass(ssrMat, rtR);
    }
    // god rays: only while the sun is on the screen or not far outside it
    let rayK = 0;
    if (P.on.rays && P.sun.k > 0.01) {
      _sv.copy(P.sun.dir).transformDirection(camera.matrixWorldInverse);
      if (_sv.z < -0.05) {
        const e = camera.projectionMatrix.elements, sx = e[0] * _sv.x / -_sv.z * 0.5 + 0.5, sy = e[5] * _sv.y / -_sv.z * 0.5 + 0.5;
        const out = Math.max(0, Math.abs(sx - 0.5) - 0.5, Math.abs(sy - 0.5) - 0.5);
        rayK = P.sun.k * Math.max(0, 1 - out / 0.7);
        if (rayK > 0.01) {
          rayMat.uniforms.sun.value.set(sx, sy); rayMat.uniforms.aspect.value = W / H; rayMat.uniforms.amt.value = 1; pass(rayMat, rtRay[0]);
          rayBlurMat.uniforms.sun.value.set(sx, sy); pass(rayBlurMat, rtRay[1]);
        }
      }
    }
    // bloom chain
    const useBloom = P.bloomOn && p.bloom > 0.01;
    if (useBloom) {
    brightMat.uniforms.px.value.set(1 / W, 1 / H); brightMat.uniforms.thr.value = p.thr;
    pass(brightMat, rtB[0]);
    for (let i = 1; i < rtB.length; i++) { downMat.uniforms.tSrc.value = rtB[i - 1].texture; downMat.uniforms.px.value.set(1 / rtB[i - 1].width, 1 / rtB[i - 1].height); pass(downMat, rtB[i]); }
    // up: rtU[3] = rtB[4] up + rtB[3], ... rtU[0] = rtU[1] up + rtB[0]
    for (let i = rtU.length - 1; i >= 0; i--) {
      const src = i === rtU.length - 1 ? rtB[rtB.length - 1] : rtU[i + 1];
      upMat.uniforms.tSrc.value = src.texture; upMat.uniforms.tBase.value = rtB[i].texture; upMat.uniforms.px.value.set(1 / src.width, 1 / src.height);
      pass(upMat, rtU[i]);
    }
    }
    const c = compMat.uniforms;
    c.px.value.set(1 / W, 1 / H);
    c.useRay.value = rayK > 0.01 ? 1 : 0; c.rayC.value.fromArray(P.sun.col).multiplyScalar(rayK); c.grade.value = P.on.grade ? 1 : 0; c.useDecal.value = useDecal ? 1 : 0; c.decalAmb.value = P.decalAmb; c.shT.value.fromArray(P.shT); c.hiT.value.fromArray(P.hiT);
    c.aoK.value = p.ao; c.useAO.value = useAO ? 1 : 0; c.bloomK.value = useBloom ? p.bloom : 0; c.fxaa.value = 0; c.exposure.value = p.exposure;
    c.crisp.value = P.on.crisp ? p.crisp : 0; c.sat.value = p.sat; c.con.value = p.con; c.warm.value = p.warm; c.vig.value = p.vig;
    c.useRefl.value = useRefl ? 1 : 0; c.reflK.value = p.refl; c.rpx.value.set(1 / rtR.width, 1 / rtR.height);
    const LK = P.looks && P.looks.mat ? P.looks : null;   // a style to try over the finished picture (cft-looks.js, for testing)
    if (LK) { if (!rtLook) rtLook = new THREE.WebGLRenderTarget(1, 1, lin); if (rtLook.width !== OW || rtLook.height !== OH) rtLook.setSize(OW, OH); }
    const TK = P.tale && P.tale.mat ? P.tale : null; if (TK) { if (!rtTale) rtTale = new THREE.WebGLRenderTarget(1, 1, lin); if (rtTale.width !== OW || rtTale.height !== OH) rtTale.setSize(OW, OH); }
    const out = LK ? rtLook : TK ? rtTale : null, big = P.ss > 1, smooth = big || AA.fx, F = P.fin, moved = wasAt.distanceTo(camera.position);
    const blur = P.on.blur && F.k > 0.01 && moved < 4 ? F.k * 0.5 * Math.min(1.5, 1 / 60 / F.dt) : 0, soft = P.on.focus ? F.dof : 0;   // a cut or a jump to another place is no movement
    if (smooth || P.warm) { if (!rtEdge) rtEdge = new THREE.WebGLRenderTarget(1, 1, lin); if (rtEdge.width !== W || rtEdge.height !== H) rtEdge.setSize(W, H); }
    const end = smooth ? rtEdge : out;
    if (blur > 0 || soft > 0 || P.warm) {
      if (!rtFin) rtFin = new THREE.WebGLRenderTarget(1, 1, lin); if (rtFin.width !== W || rtFin.height !== H) rtFin.setSize(W, H);
      pass(compMat, rtFin);
      const u = finMat.uniforms; u.tSrc.value = rtFin.texture; u.projInv.value.copy(camera.projectionMatrixInverse); u.camW.value.copy(camera.matrixWorld); u.prevVP.value.copy(wasVP); u.px.value.set(1 / W, 1 / H);
      u.amt.value = blur; u.keep.value = F.keep; u.dof.value = soft; u.focus.value = F.focus; pass(finMat, end);
    } else pass(compMat, end);
    if (big || P.warm) { const u = downsMat.uniforms; u.tSrc.value = rtEdge.texture; u.size.value.set(W, H); u.k.value = P.ss; pass(downsMat, out); }
    if (smooth && !big || P.warm) { edgeMat.uniforms.tSrc.value = rtEdge.texture; edgeMat.uniforms.px.value.set(1 / W, 1 / H); pass(edgeMat, out); }
    wasVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); wasAt.copy(camera.position);
    if (LK) { LK.feed(rtLook.texture, depthTex, OW, OH, camera); pass(LK.mat, TK ? rtTale : null); }
    if (TK) { TK.feed(rtTale.texture, depthTex, OW, OH, camera); pass(TK.mat, null); }
    renderer.info.autoReset = auto;
  };

  // frame-time watchdog: about 4 s of frames slower than 1/34 s drops a level (AO first, then post entirely)
  let slow = 0, seen = 0;
  P.adapt = function (dt) {
    if (P.level <= 0 || !(dt > 0) || dt > 0.5) return;  // ignore pauses and tab switches
    seen += dt;
    if (seen < 6) return;                               // let the first tiles settle
    slow = dt > 1 / 34 ? slow + dt : Math.max(0, slow - dt * 0.5);
    if (slow > 4) { P.level--; slow = 0; if (P.onLevel) P.onLevel(P.level); }
  };

  P.dispose = function () {
    if (rtFin) rtFin.dispose(); finMat.dispose(); if (rtEdge) rtEdge.dispose(); edgeMat.dispose(); downsMat.dispose(); if (rtLook) rtLook.dispose(); if (P.looks) P.looks.dispose(); if (rtTale) rtTale.dispose(); if (P.tale) P.tale.dispose();
    [rtScene, rtAO, rtAO2, rtR, rtDecal].concat(rtB, rtU, rtRay).forEach(r => r.dispose());
    [dGeo, dBox, dMat, ssrMat, rayMat, rayBlurMat, aoMat, blurMat, brightMat, downMat, upMat, compMat].forEach(m => m.dispose());
    quad.geometry.dispose(); depthTex.dispose();
  };
  return P;
}

window.CFTPost = { create };
})();
