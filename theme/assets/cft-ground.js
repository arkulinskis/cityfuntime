/* The surface of the ground, moved out of cft-world.js on 2026-12-28 (no line changed): the photo textures of roads, pavements,
   grass and paths with their normal maps, the wet look and the puddles, which layer lies on top of which (PRIO, biasMat), and
   the colours and heights of every kind of road and area (ROAD_STYLE, AREA).
     CFTGround.create(X)   called once by cft-world.js; X = {THREE, LOW, renderer, GFX, MAT, W() , destroyed()}
   The shapes of streets come from cft-streets.js, of ponds from cft-water.js; the meshes are built in cft-world.js. */
(function () {
'use strict';

function create(X) {
  const { THREE, LOW, renderer, GFX, MAT } = X;

  // ---------------------------------------------------------------- ground textures (2026-11-17)
  // Photo textures on every floor surface: Poly Haven CC0 photos (theme/assets/ground-*.jpg, 1024 px, AO baked in; the
  // sources are listed in the guide). They sit in one texture array (WebGL2), so a sub-tile's whole drape mesh stays one
  // draw call. Each drape/terrain vertex carries `glayer` (TEX index, -1 = plain colour, e.g. water) and `guv`, ground
  // coordinates in metres (world x/z, or along the street for pavement slabs). The vertex colour stays the surface's
  // colour: the shader divides the photo by its average colour, so it adds detail and keeps the palette, then mixes in
  // `real` of the photo's own hues. m = metres one photo covers (their real size), k = how strong the detail is.
  // Without WebGL2, or until the photos load, the ground looks as it did before (plain colours).
  const TEX = [
    { f: 'asphalt', m: 4.2, k: 0.95, real: 0.25, nk: 0.8, anti: 1, pud: 1, dep: 0.014 },  // 0 car roads, service lanes, cycleways, road paint
    { f: 'sidewalk', m: 6.0, k: 1.0, real: 0.5, nk: 1.0, pud: 0.86, dep: 0.03 },  // 1 pavements and footways: cast concrete slabs 1.5 x 2 m, laid along the street (modelled in Blender)
    { f: 'grass', m: 2.4, k: 0.95, real: 0.4, anti: 1, pud: 0.2, dep: 0.07 },     // 2 grass, parks, pitches, cemeteries
    { f: 'forest', m: 3.0, k: 0.9, real: 0.45, anti: 1, pud: 0.1, dep: 0.08 },    // 3 woods
    { f: 'bricks', m: 2.4, k: 0.9, real: 0.5, pud: 0.8, dep: 0.045 },     // 4 plazas, pedestrian streets, steps
    { f: 'sand', m: 1.8, k: 0.9, real: 0.35, anti: 1, pud: 0.15, dep: 0.035 },      // 5 sand, playgrounds
    { f: 'ground', m: 2.6, k: 0.85, real: 0.3, anti: 1, pud: 0.75, dep: 0.06 },    // 6 the terrain between everything (yards, lots)
    { f: 'path', m: 2.0, k: 0.9, real: 0.2, nk: 0.7, anti: 1, pud: 0.6, dep: 0.012 },       // 7 kerb stones, steps' edges (plain concrete, no slab joints)
  ];
  // Normal maps (2026-11-27): the photo layers' ground-<f>-n.jpg are rendered in Blender from the really displaced
  // Poly Haven surface (tools/ground_render.py); red = u, green = v). They sit
  // in a second texture array and tilt the lit normal, so grass blades, brick joints and pebbles catch the game's sun.
  // nk = strength (default 1).
  const TL = { asphalt: 0, sidewalk: 1, grass: 2, forest: 3, bricks: 4, sand: 5, ground: 6, path: 7, none: -1 };
  const NT = TEX.length, TERRAIN_COL = new THREE.Color(0x8f9282);  // a touch greener than the far floor: yards
  const blankArr = new THREE.DataArrayTexture(new Uint8Array(4 * NT).fill(255), 1, 1, NT);
  blankArr.needsUpdate = true;
  const GU = {
    groundTex: { value: blankArr }, gOn: { value: 0 },
    gMean: { value: TEX.map(() => new THREE.Vector3(1, 1, 1)) },
    gScale: { value: TEX.map(t => 1 / t.m) }, gK: { value: TEX.map(t => t.k) }, gReal: { value: TEX.map(t => t.real) },
    groundNrm: { value: blankArr }, gNOn: { value: 0 }, gNK: { value: TEX.map(t => t.nk == null ? 1 : t.nk) },
    gAnti: { value: TEX.map(t => t.anti || 0) }, groundMsk: { value: blankArr }, gMOn: { value: 0 }, gPudK: { value: TEX.map(t => t.pud || 0) },   // mirror puddles: 0 while the Mirror switch is off (fxTick)
    // 2026-12-25: gDep = how deep each photo's surface really is (metres), gDisp / gCau / gBio / gMir = the panel's switches,
    // gEye = how high the camera is over the ground, metres; gFoot = [x, z, how much you stir the water, -]
    gDep: { value: TEX.map(t => t.dep) }, gDisp: { value: 1 }, gCau: { value: 1 }, gBio: { value: 1 }, gMir: { value: 1 }, gEye: { value: 2 }, gFoot: { value: new THREE.Vector4(0, 0, 0, 0) },
    gStep: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 9, 0)) },   // rings in puddles: [x, z, age in seconds, how hard] (cft-world ripple)
  };
  // Draw priority (2026-12-15, the user: "the road often has layer on top of layer overlay creating weird clipping"):
  // parks, roads, markings, kerbs and pavements overlap in one mesh a few centimetres apart, and far away (or on a slope,
  // where two triangulations of the same hill disagree by a few cm) the depth buffer can't tell them apart, so they
  // flickered through each other. Every drape vertex now carries \`gprio\` (Geo.prio, the PRIO table below) and is pulled
  // towards the camera by gprio x DEPTH_STEP in clip space: a constant number of depth-buffer steps, so the higher layer
  // wins at every distance. Decals that sit on top (names, light pools, contact shadows) use the same scale (biasMat).
  const DEPTH_STEP = 1.2e-6;
  const PRIO = { verge: 0.5, plaza: 1, grass: 2, cemetery: 2, park: 3, wood: 4, pitch: 5, playground: 5, sand: 5, water: 6,
    footway: 7, steps: 7.4, cycleway: 7.8, rail: 8, pedestrian: 8.2, creep: 8.95, service: 9, car: 10, gutter: 11.6, marking: 12, zebra: 13,
    pave: 14, kerb: 15.5, blob: 17, name: 18, pool: 19 };
  // a material drawn at priority level k on top of the drapes (Meshes, InstancedMeshes, any built-in material)
  function biasMat(mat, k, key) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position.z -= ' + (k * DEPTH_STEP).toExponential(3) + ' * gl_Position.w;');
    };
    const pk = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
    mat.customProgramCacheKey = () => (pk ? pk() : '') + '|bias' + k + (key || '');
    return mat;
  }
  // ---- the wet ground (2026-12-15, high quality; the user's reference: dark wet asphalt and slabs, puddles that mirror
  // lamps and shop windows). Everything is worked out in world space per pixel, so it needs no extra meshes:
  //  - damp: the whole surface darkens and gets smoother with cftEnv.y (W.wetness), the low parts of the photo first
  //  - puddles: soft noise (big dips + small ones) + the layer's height map + a push towards the gutters; gPudK = how much
  //    water a layer holds. Flat (no photo normals), dark, near mirror-smooth, with ripples and, in rain, drop rings
  //  - leaves: a few fallen leaves on paved layers, one per 0.45 m cell where the noise says so
  //  - gRefl goes out in the pixel's alpha (1 - strength): cft-post.js traces the mirror image there (screen-space reflections)
  const WATER = window.CFTWater;   // ponds and lakes: their shape and their look (cft-water.js)
  const WET_PARS = `uniform highp sampler2DArray groundMsk; uniform float gMOn; uniform float gPudK[${NT}]; uniform float gDep[${NT}]; uniform float gDisp, gCau, gBio, gMir; uniform vec4 gFoot; uniform vec4 gStep[10];
float gWat = 0.0, gNight = 0.0;
varying vec3 vGW; varying vec3 vGN;
float gRgh = 0.85, gPud = 0.0, gShore = 0.0, gDamp = 0.0, gLeaf = 0.0, gSpk = 0.0, gGli = 0.0; vec3 gRip = vec3(0.0);
vec2 gRings(vec2 p, float t) {   // expanding drop rings, one per cell
	vec2 c = floor(p), f = fract(p) - 0.5; float h = gvh(c + 3.1), ph = fract(t * (0.7 + 0.5 * h) + h * 9.0);
	vec2 d = f - (vec2(gvh(c + 7.7), gvh(c + 1.9)) - 0.5) * 0.5; float r = length(d);
	return d / max(r, 1e-3) * sin((r - ph * 0.45) * 60.0) * (1.0 - smoothstep(0.0, 0.07, abs(r - ph * 0.45))) * (1.0 - ph);
}
${WATER ? WATER.WAVES : ''}`;
  const WET_COLOR = `
	{
		int WL = int(vGL + 0.5); float has = step(-0.5, vGL), wet = cftEnv.y, hgt = 0.5;
		vec2 wp = vGW.xz;
		if (has > 0.5 && gMOn > 0.5) { vec2 mk = texture(groundMsk, vec3(gUV * gScale[WL], float(WL))).rg; hgt = mk.r; gRgh = mix(0.75, 1.0, mk.g); }
		float paved = (WL == 0 || WL == 1 || WL == 4 || WL == 7) ? has : 0.0;
		float lod = length(fwidth(wp));
		// fallen leaves
		if (paved > 0.5 && lod < 0.06) {
			vec2 lc = floor(wp / 0.45), lf = fract(wp / 0.45) - 0.5; float lh = gvh(lc);
			float many = smoothstep(0.5, 0.8, gvn(wp * 0.13 + 4.4));
			if (lh < 0.05 + 0.34 * many) {
				float a = lh * 190.0; vec2 q = lf - (vec2(gvh(lc + 5.3), gvh(lc + 8.8)) - 0.5) * 0.6;
				q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / (0.055 + 0.05 * gvh(lc + 2.2));
				float w = 0.62 * (1.0 - q.x * q.x) * (1.0 - 0.45 * q.x);
				float in_ = step(abs(q.x), 1.0) * smoothstep(w, w - 0.12, abs(q.y));
				float lk = gvh(lc + 6.6);
				vec3 lcol = lk < 0.4 ? vec3(0.50, 0.31, 0.13) : lk < 0.7 ? vec3(0.60, 0.42, 0.15) : vec3(0.38, 0.20, 0.11);
				lcol *= 1.1 + 0.4 * smoothstep(0.0, 0.1, abs(q.y));
				gLeaf = in_ * (1.0 - smoothstep(0.03, 0.06, lod));
				diffuseColor.rgb = mix(diffuseColor.rgb, lcol, gLeaf);
			}
		}
		float lev = smoothstep(0.965, 0.995, normalize(vGN).y);
		float dip = gvn(wp * 0.17 + 11.3) * 0.5 + gvn(wp * 0.43 + 2.9) * 0.32 + gvn(wp * 1.7 + 6.1) * 0.18;
		// the gutter strip (drawn at its own priority) darkens towards the kerb: use that as "how close to the kerb"
		float gut = (vGP > 11.5 && vGP < 11.98) ? 1.0 - smoothstep(0.19, 0.31, dot(vColor.rgb, vec3(0.3333))) : 0.0;
		float pk = has > 0.5 ? gPudK[WL] : 0.0;
		float lvl = dip + (0.5 - hgt) * 0.16 + gut * 0.24 - (1.0 - pk) * 0.42;
		float T = mix(0.86, 0.49, wet);
		gPud = smoothstep(T, T + 0.05, lvl) * lev * step(0.02, wet) * has * (1.0 - gLeaf * 0.75);
		gShore = smoothstep(T - 0.05, T + 0.004, lvl) * lev * step(0.02, wet) * has * (1.0 - gLeaf * 0.75);
		float seep = smoothstep(T - 0.26, T, lvl);
		gDamp = clamp(wet * (0.62 + 0.5 * seep + 0.25 * (0.5 - hgt)), 0.0, 1.0) * has;
		float lum0 = dot(diffuseColor.rgb, vec3(0.3333));
		diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.74 - 0.12 * smoothstep(0.35, 0.7, lum0)), gDamp);
		diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, gPud);
		gRgh = mix(gRgh, 0.34 + 0.3 * hgt, gDamp * (paved > 0.5 ? 0.9 : 0.45));
		gRgh = mix(gRgh, max(gRgh, 0.5), gShore * (1.0 - gPud));
		gRgh = mix(gRgh, 0.07, smoothstep(0.02, 0.35, gPud));   // smooth right up to the shore (a half-rough rim drew a gold line round every puddle)
		gRgh = clamp(gRgh + smoothstep(0.03, 0.25, lod) * 0.1, 0.05, 1.0);
		if (gPud > 0.01 || gDamp > 0.3) {
			float t = cftEnv.x;
			vec2 r = gPud > 0.01 ? vec2(gvn(wp * 2.3 + t * 0.35) - 0.5, gvn(wp * 2.3 + 9.0 - t * 0.31) - 0.5) * 0.03 : vec2(0.0);
			if (cftEnv.w > 0.01 && lod < 0.05) r += (gRings(wp * 3.1, t) + gRings(wp * 4.7 + 5.0, t * 1.2)) * 0.10 * cftEnv.w;
			// where a foot or a tyre came down (2027-01-01): every ring is a slope with a sign, so two that meet cancel or add up, as in
			// real water (the rendering kit's puddles); the wave runs out at 1.1 m/s and dies away
			vec2 gst = vec2(0.0);
			if (lod < 0.06) for (int i = 0; i < 10; i++) {
				vec4 S = gStep[i]; if (S.w < 0.01 || S.z > 2.6) continue;
				vec2 q = wp - S.xy; float R = length(q); if (R > 3.2) continue;
				float f = R - S.z * 1.1, e = exp(-f * f * 9.0) * exp(-S.z * 1.5) * (1.0 - smoothstep(0.03, 0.06, lod));
				gst += q / max(R, 0.03) * cos(f * 24.0) * e * S.w * 0.34;
			}
			r += gst;
			gRip = vec3(r.x, 0.0, r.y);
			gGli = clamp(dot(gst, normalize(wp - cameraPosition.xz)), -0.3, 0.3) * max(smoothstep(0.0, 0.35, gPud), 0.3 * gDamp);   // the far side of each ring shows brighter sky, the near side darker
		}
${WATER ? WATER.COLOR : ''}
	}`;
  // Real depth in the ground (2026-12-25, displacement): within 26 m of the eye the view ray is walked down through the photo's
  // height map until it meets the surface, so slabs stand out of their joints, grass and gravel hide what is behind them, and
  // a short second walk towards the sun gives the bumps their own shadows. The triangles stay flat: no extra geometry.
  const RELIEF = `
	{
		vec2 wx = dFdx(vGW.xz), wy = dFdy(vGW.xz), ux = dFdx(vGUV), uy = dFdy(vGUV);
		float det = wx.x * wy.y - wy.x * wx.y, eye = length(cameraPosition - vGW);
		if (gDisp > 0.5 && gMOn > 0.5 && vGL > -0.5 && eye < 26.0 && abs(det) > 1e-14) {
			int DL = int(vGL + 0.5); float s = gScale[DL], fade = 1.0 - smoothstep(13.0, 26.0, eye), dep = gDep[DL] * fade;
			vec3 vd = (cameraPosition - vGW) / eye; vec2 sh = -vd.xz / max(vd.y, 0.22) * dep;
			vec2 duv = (ux * (sh.x * wy.y - sh.y * wy.x) + uy * (sh.y * wx.x - sh.x * wx.y)) / det * s;
			vec2 u0 = vGUV * s, gx = ux * s, gy = uy * s; mat2 R = mat2(1.0); vec2 ofs = vec2(0.0);
			if (gAnti[DL] > 0.5 && gvn(vGUV * 0.09 + float(DL) * 7.1) * 0.65 + gvn(vGUV * 0.31 + 3.7) * 0.35 > 0.5) { R = mat2(0.42, -0.91, 0.91, 0.42) * 0.83; ofs = vec2(0.53); }   // the same photo the colour uses here
			#define GH(p) textureGrad(groundMsk, vec3(R * (p) + ofs, float(DL)), R * gx, R * gy).r
			float N = mix(18.0, 8.0, clamp(vd.y, 0.0, 1.0)), k = 0.0, pk = 0.0, ph = 0.0, h = 1.0 - GH(u0);
			for (int i = 0; i < 18; i++) { if (k >= h || float(i) >= N) break; pk = k; ph = h; k += 1.0 / N; h = 1.0 - GH(u0 + duv * k); }
			float g1 = ph - pk, g2 = k - h; if (k > 0.0) k = mix(pk, k, clamp(g1 / max(g1 + g2, 1e-4), 0.0, 1.0));
			gUV = vGUV + duv * k / s;
			if (eye < 14.0 && cftSun.w > 0.05 && cftSun.y > 0.06) {
				vec2 ss = cftSun.xz / max(cftSun.y, 0.25) * dep; vec2 su = (ux * (ss.x * wy.y - ss.y * wy.x) + uy * (ss.y * wx.x - ss.x * wx.y)) / det * s;
				float o = 0.0; vec2 p0 = u0 + duv * k;
				for (int i = 1; i <= 5; i++) { float q = float(i) / 5.0 * k; o = max(o, (k - q) - (1.0 - GH(p0 + su * q)) - 0.04); }
				diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.0, 0.22, o) * cftSun.w * (1.0 - smoothstep(9.0, 14.0, eye));
			}
			diffuseColor.rgb *= 1.0 - 0.22 * k * fade;   // less sky reaches the bottom of a joint
		}
	}`;
  function wetify(sh) {
    sh.vertexShader = 'varying vec3 vGW; varying vec3 vGN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = objectNormal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + WET_PARS)
      .replace('#include <roughnessmap_fragment>', WET_COLOR + '\n#include <roughnessmap_fragment>\n\troughnessFactor = gRgh;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	// the water lies flat before it turns to a mirror: rough stones under a thin glossy film sparkled white all along the shore
	if (gShore > 0.01) normal = normalize(mix(normal, mat3(viewMatrix) * normalize(normalize(vGN) + gRip), gShore));
	diffuseColor.rgb *= 1.0 + 2.0 * min(gGli, 0.0); totalEmissiveRadiance += max(gGli, 0.0) * 1.7 * mix(cftSunC.rgb, vec3(0.75, 0.9, 1.1) * dot(cftSunC.rgb, vec3(0.3333)), 0.6);
	totalEmissiveRadiance += gSpk * cftSunC.rgb * 1.6 + gNight * mix(vec3(0.03, 0.55, 0.85), vec3(0.2, 1.35, 1.15), min(gNight, 1.0));`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\t{ float rim = 1.0 - 0.9 * gShore * (1.0 - smoothstep(0.5, 1.0, gPud)); reflectedLight.directSpecular *= rim; reflectedLight.indirectSpecular *= rim; }   // the half-wet rim threw the low sun back as a gold lace round every puddle')
      .replace('#include <premultiplied_alpha_fragment>', `{
		float nv = clamp(dot(normalize(vGN), normalize(cameraPosition - vGW)), 0.0, 1.0);
		float fr = mix(0.05 + 0.95 * pow(1.0 - nv, 3.6), 0.02 + 0.98 * pow(1.0 - nv, 4.6), step(0.001, gWat));   // water: 2% straight down, a mirror far off
		float rs = gMir * fr * max(max(gPud, gWat), gDamp * 0.42 * (1.0 - smoothstep(0.3, 0.75, gRgh)));
		#ifdef USE_FOG
		rs *= 1.0 - fogFactor;
		#endif
		// in steps of 1/64, half a step more on water: that is how the mirror pass knows which waves to bend its picture with
		gl_FragColor.a = 1.0 - clamp((floor(rs * 64.0) + (gWat > 0.5 ? 0.5 : 0.0)) / 64.0, 0.0, 0.96);
	}`);
  }
  function groundify(mat) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, GU);
      sh.vertexShader = 'attribute float glayer;\nattribute vec2 guv;\nattribute float gprio;\nuniform float gEye;\nattribute float gedge;\nvarying float vGL;\nvarying float vGE;\nvarying float vGP;\nvarying vec2 vGUV;\n' +
        sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tvGL = glayer; vGUV = guv; vGE = gedge; vGP = gprio;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position.z -= gprio * ' + DEPTH_STEP.toExponential(3) + ' * gl_Position.w;' +
            // Two triangulations of the same hill disagree by a few centimetres, so what lies lower also counts as deeper: the bare
            // terrain 32 cm, a lawn 20, a footpath 6, its grassy edge 0 (depth only, nothing moves on the screen). 2026-12-28 (the user:
            // "fighting for Z space, so the path appears and disappears"): this used to push every vertex away from the eye, which
            // threw away the gprio line above and bent across big triangles, so a path sank into the lawn and came back as you moved.
            // Scaling a flat ground about the eye by sink / eye height lowers it by exactly `sink`, and in clip space that is one
            // constant added to z: the same for every triangle, however big, near or half behind you.
            '\n\tif (gprio < 8.94) { float sink = gprio < 0.01 ? 0.32 : max(0.26 - 0.029 * gprio, 0.0); gl_Position.z -= sink / gEye * projectionMatrix[3][2]; }');
      sh.fragmentShader = `uniform highp sampler2DArray groundTex; uniform highp sampler2DArray groundNrm;
uniform float gOn; uniform vec3 gMean[${NT}]; uniform float gScale[${NT}]; uniform float gK[${NT}]; uniform float gReal[${NT}];
uniform float gNOn; uniform float gNK[${NT}]; uniform float gAnti[${NT}];
varying float vGL; varying float vGE; varying float vGP; varying vec2 vGUV;
vec2 gUV, gDN = vec2(0.0); float gDirt = 0.0;
float gvh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(gvh(i), gvh(i + vec2(1.0, 0.0)), f.x), mix(gvh(i + vec2(0.0, 1.0)), gvh(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
	// a growing edge (Geo.strip): grass and earth reach over a path in tufts and crumbs instead of stopping on a ruled line
	float gLip = 0.0;
	if (vGE > 0.5) {
		float fe = length(fwidth(vGUV)), far = smoothstep(0.03, 0.2, fe);
		float th = mix(gvn(vGUV * 2.3) * 0.42 + gvn(vGUV * 7.0 + 3.0) * 0.3 + gvn(vGUV * 26.0 + 8.0) * 0.28, 0.5, far), d = vGE - 1.0 - (0.04 + 0.9 * th);
		if (d < 0.0) discard;
		gLip = (1.0 - smoothstep(0.0, 0.16, d)) * (1.0 - far) * step(vGE, 1.97);
	}
	gUV = vGUV;${GFX ? RELIEF : ''}
	if (gOn > 0.5 && vGL > -0.5) {
		int L = int(vGL + 0.5);
		vec2 uv = gUV * gScale[L];
		vec3 m = gMean[L];
		vec3 t = texture(groundTex, vec3(uv, float(L))).rgb;
		// anti-tiling (2026-12-15): organic layers read the photo twice, the second time turned and scaled, and a soft
		// noise picks between them in patches a few photos wide, so the repeat never lines up into a grid
		if (gAnti[L] > 0.5) {
			vec3 t2 = texture(groundTex, vec3(mat2(0.42, -0.91, 0.91, 0.42) * uv * 0.83 + 0.53, float(L))).rgb;
			float pick = gvn(vGUV * 0.09 + float(L) * 7.1) * 0.65 + gvn(vGUV * 0.31 + 3.7) * 0.35;
			t = mix(t, t2, smoothstep(0.38, 0.62, pick));
		}
		// big soft patches (the same photo, ~14x larger and turned) so wide lawns and long roads don't repeat
		vec3 big = texture(groundTex, vec3(mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.071 + 0.37, float(L))).rgb / m;
		float patchy = mix(1.0, dot(big, vec3(0.3333)), 0.55);
		// micro-variation: a few per cent of light and shade at 1-2 m and 8-10 m (wear, damp, sun-bleached spots)
		patchy *= 0.95 + 0.07 * gvn(vGUV * 0.55 + 1.3) + 0.05 * gvn(vGUV * 0.11 + 9.1) - 0.025;
		vec3 base = diffuseColor.rgb;
		// bare yards and lots (layer 6): weedy grass and darker dirt grow in, in soft multi-scale patches, instead of one
		// photo repeated edge to edge
		if (L == 6) {
			float w = gvn(vGUV * 0.07 + 2.3) * 0.55 + gvn(vGUV * 0.23 + 5.1) * 0.3 + gvn(vGUV * 0.9 + 8.7) * 0.15;
			float weeds = smoothstep(0.46, 0.68, w), dirt = (1.0 - smoothstep(0.24, 0.42, w));
			vec3 gt = texture(groundTex, vec3(vGUV * gScale[2], 2.0)).rgb / gMean[2];
			vec3 dt = texture(groundTex, vec3(vGUV * gScale[5] * 0.8, 5.0)).rgb / gMean[5];
			t = mix(t, gMean[6] * gt, weeds * 0.85);
			t = mix(t, gMean[6] * dt * 0.92, dirt * 0.7);
			base *= mix(vec3(1.0), vec3(0.9, 1.07, 0.82), weeds * 0.8) * mix(1.0, 0.86, dirt);
		}
		float gfw = length(fwidth(vGUV)), near_ = 1.0 - smoothstep(0.02, 0.09, gfw);
		if (L == 1) {   // every slab has its own age: some newer and paler, some stained; chewing gum, and weeds in the joints
			vec2 sc = vGUV / vec2(1.5, 2.0), si = floor(sc), sf = (fract(sc) - 0.5) * vec2(1.5, 2.0); float h1 = gvh(si + 3.7), h2 = gvh(si + 51.3);
			patchy *= 0.9 + 0.2 * h1; if (h2 > 0.93) base *= vec3(1.13, 1.12, 1.08); else if (h2 < 0.08) base *= vec3(0.86, 0.83, 0.8);
			float jd = min(0.75 - abs(sf.x), 1.0 - abs(sf.y)), wd = smoothstep(0.6, 0.8, gvn(vGUV * 0.7 + 4.0)) * (1.0 - smoothstep(0.012, 0.05, jd + 0.04 * gvn(vGUV * 31.0)));
			base = mix(base, vec3(0.3, 0.4, 0.17), wd * 0.8 * near_);
			vec2 gc = floor(vGUV / 0.6), gf = fract(vGUV / 0.6) - 0.5; float gh = gvh(gc + 17.0);
			if (gh > 0.86) base *= 1.0 - 0.42 * near_ * (1.0 - smoothstep(0.02, 0.035, length((gf - (vec2(gvh(gc + 2.0), gvh(gc + 6.0)) - 0.5) * 0.7) * 0.6)));
		} else if (L == 0) {   // old asphalt: square repairs in a newer, darker mix with a tar seam, and oil under where cars stop
			vec2 pc = floor(vGUV / 7.0), pf = (fract(vGUV / 7.0) - 0.5) * 7.0; float ph1 = gvh(pc + 23.0);
			if (ph1 > 0.8) { float a = ph1 * 90.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * pf; vec2 hs = vec2(0.5 + 1.1 * gvh(pc + 4.0), 0.4 + 0.8 * gvh(pc + 9.0)); float e = max(abs(q.x) - hs.x, abs(q.y) - hs.y);
				base *= 1.0 - 0.17 * (1.0 - smoothstep(-0.01, 0.01, e)) - 0.4 * near_ * (1.0 - smoothstep(0.015, 0.04, abs(e))); }
			float oil = smoothstep(0.76, 0.9, gvn(vGUV * 0.8 + 31.0)) * smoothstep(0.4, 0.7, gvn(vGUV * 5.0 + 2.0)); base *= 1.0 - 0.28 * oil;
		} else if (L == 2) {   // lawns: straw-dry and lush patches, clover, a mown sheen
			float dr = gvn(vGUV * 0.16 + 7.0) * 0.6 + gvn(vGUV * 0.61 + 1.0) * 0.4; base *= mix(vec3(0.86, 1.0, 0.8), vec3(1.0), smoothstep(0.25, 0.45, dr)); base = mix(base, base * vec3(1.28, 1.1, 0.78), smoothstep(0.62, 0.82, dr) * 0.75);
			base *= 1.0 - 0.16 * smoothstep(0.62, 0.7, gvn(vGUV * 1.9 + 5.0)) * near_;
		} else if (L == 7 && vGP < 9.7) {
			// Dirt paths and tracks, all worked out here, no two metres alike (2026-12-28): ochre earth in soft patches, dark damp hollows,
			// a crust that cracks where it dried out, straw, and pebbles of three sizes that stick out and throw a little shade.
			gDirt = 1.0; float lo = gvn(vGUV * 0.19 + 3.0), mi = gvn(vGUV * 0.83 + 11.0), sm = gvn(vGUV * 3.9 + 5.0), fi = gvn(vGUV * 23.0 + 2.0), lum = dot(base, vec3(0.3333)) / 0.62;
			float damp = smoothstep(0.52, 0.78, lo * 0.62 + mi * 0.38), dry = 1.0 - smoothstep(0.3, 0.52, lo * 0.62 + mi * 0.38);
			vec3 e = mix(vec3(0.47, 0.34, 0.215), vec3(0.67, 0.535, 0.37), smoothstep(0.22, 0.78, mi * 0.45 + sm * 0.4 + lo * 0.15));
			e = mix(e, vec3(0.335, 0.235, 0.155), damp * 0.72); e = mix(e, vec3(0.75, 0.64, 0.48), dry * 0.45);
			e *= 0.84 + 0.2 * mix(0.5, fi, near_) + 0.12 * sm;
			t = texture(groundTex, vec3(vGUV * gScale[6] * 1.3, 6.0)).rgb / gMean[6] * m; patchy = 1.0;
			if (near_ > 0.01) {
				gDN = vec2(gvn(vGUV * 6.0 + 1.0) - gvn(vGUV * 6.0 + vec2(1.35, 1.0)), gvn(vGUV * 6.0 + 1.0) - gvn(vGUV * 6.0 + vec2(1.0, 1.35))) * 1.1 * near_;
				if (dry > 0.05) {   // cracks: the seam between the two nearest cells
					vec2 cp = vGUV * 5.2 + (vec2(gvn(vGUV * 3.0), gvn(vGUV * 3.0 + 9.0)) - 0.5) * 0.9, ci = floor(cp), cf = fract(cp); float d1 = 9.0, d2 = 9.0;
					for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + vec2(gvh(ci + o), gvh(ci + o + 37.0)) - cf; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
					e *= 1.0 - 0.5 * (1.0 - smoothstep(0.01, 0.075, sqrt(d2) - sqrt(d1))) * dry * near_;
				}
				for (int s = 0; s < 3; s++) {
					float cs = s == 0 ? 0.31 : s == 1 ? 0.12 : 0.045; vec2 g = vGUV / cs + float(s) * 17.3, id = floor(g), f = fract(g) - 0.5; float h = gvh(id + 5.0), h2 = gvh(id + 71.0);
					if (h < (s == 0 ? 0.13 : s == 1 ? 0.27 : 0.4) * (0.45 + 1.1 * gvn(vGUV * 0.6 + float(s) * 9.0))) {
						float a = h2 * 40.0; vec2 q = f - (vec2(h2, gvh(id + 23.0)) - 0.5) * 0.42; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y *= 1.15 + 0.6 * h2; float R = 0.13 + 0.15 * gvh(id + 47.0), l = length(q) * (1.0 + 0.22 * (gvn(q * 9.0 + id) - 0.5)) / R;
						e *= 1.0 - 0.4 * (1.0 - smoothstep(0.85, 1.45, l)) * step(1.0, l) * near_;
						if (l < 1.0) { vec3 st = mix(mix(vec3(0.44, 0.415, 0.39), vec3(0.72, 0.68, 0.61), h2), vec3(0.52, 0.37, 0.27), step(0.8, gvh(id + 91.0))); e = mix(e, st * (0.72 + 0.4 * (1.0 - l * l)) * (0.92 + 0.16 * fi), near_); vec2 w = f * 0.0 + (f - (vec2(h2, gvh(id + 23.0)) - 0.5) * 0.42) / R; gDN = mix(gDN, w * (0.35 + 0.9 * l), near_); }
					}
				}
				vec2 sc = vGUV / 0.24, si = floor(sc), sf = fract(sc) - 0.5; float sh = gvh(si + 131.0);   // bits of straw and twigs
				if (sh > 0.8) { float a = sh * 400.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * sf; e = mix(e, sh > 0.93 ? vec3(0.27, 0.19, 0.12) : vec3(0.8, 0.68, 0.42), (1.0 - smoothstep(0.012, 0.03, abs(q.y + 0.05 * q.x * q.x))) * step(abs(q.x), 0.22 + 0.18 * gvh(si + 7.0)) * near_ * 0.85); }
			}
			base = mix(vec3(dot(e, vec3(0.3333))), e, 0.86) * 1.22 * clamp(lum, 0.6, 1.25);
		}
		base *= 1.0 - 0.5 * gLip;
		vec3 detail = mix(vec3(1.0), t / m, gK[L]) * patchy;
		if (gDirt > 0.5) detail = mix(vec3(1.0), t / m, 0.42);
		vec3 photo = t * (dot(base, vec3(0.3333)) / max(dot(m, vec3(0.3333)), 0.02)) * patchy;
		diffuseColor.rgb = mix(base * detail, photo, gReal[L] * (1.0 - gDirt));
	}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	if (gNOn > 0.5 && vGL > -0.5) {
		int NL = gDirt > 0.5 ? 6 : int(vGL + 0.5);
		vec3 tn = texture(groundNrm, vec3(gUV * gScale[NL], float(NL))).xyz * 2.0 - 1.0;
		// tangent x = ground u (world x), y = ground v (world z); fade the detail out far away (it only shimmers there)
		float nf = gNK[NL] * (1.0 - smoothstep(0.02, 0.08, length(fwidth(vGUV * gScale[NL]))));
		normal = normalize(normal + mat3(viewMatrix) * vec3(tn.x, 0.0, tn.y) * nf + mat3(viewMatrix) * vec3(gDN.x, 0.0, gDN.y));
	}`);
      if (GFX) wetify(sh);
    };
    mat.customProgramCacheKey = () => 'cft-ground' + (GFX ? '-wet' : '');
  }
  groundify(MAT.terrain); groundify(MAT.drape);
  { // the glow round a lamp head: bright in the middle, nothing at the edge (it was an even disc)
    MAT.halo.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vHa;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	{ vec3 hn = normalize(position - vec3(0.0, 5.12, -1.35));
	#ifdef USE_INSTANCING
	hn = mat3(instanceMatrix) * hn;
	#endif
	vHa = dot(normalize(mat3(modelViewMatrix) * hn), normalize(-mvPosition.xyz)); }`);
      sh.fragmentShader = 'varying float vHa;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= pow(clamp(vHa, 0.0, 1.0), 5.0) * 2.4;');
    };
    MAT.halo.customProgramCacheKey = () => 'cft-halo';
  }
  if (GFX) { // the cone of lit mist under a lamp: soft at its sides, bright at the top, gone at the ground and when you stand in it
    MAT.cone = new THREE.MeshBasicMaterial({ color: 0xffcf86, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    MAT.cone.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vCe; varying float vCy; varying float vCd;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	{ vec3 cn = vec3(position.x, 0.0, position.z + 1.35); cn = normalize(cn);
	#ifdef USE_INSTANCING
	cn = mat3(instanceMatrix) * cn;
	#endif
	vCe = dot(normalize((modelViewMatrix * vec4(cn, 0.0)).xyz), normalize(-mvPosition.xyz)); vCy = clamp((position.y - 0.17) / 4.9, 0.0, 1.0); vCd = length(mvPosition.xyz); }`);
      sh.fragmentShader = 'varying float vCe; varying float vCy; varying float vCd;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= pow(abs(vCe), 2.2) * vCy * vCy * smoothstep(2.0, 7.0, vCd);');
    };
    MAT.cone.customProgramCacheKey = () => 'cft-cone';
  }
  { // the light pools of far lamps: soft round light (the near ones really light the street, so their disc fades out)
    const mat = MAT.pool;
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec2 vPl; varying vec3 vPw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPl = vec2(position.x, position.z + 1.35) / 5.5;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n\tvPw = mvPosition.xyz;');
      sh.fragmentShader = 'varying vec2 vPl; varying vec3 vPw;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\t{ float r = clamp(1.0 - length(vPl), 0.0, 1.0); diffuseColor.a *= r * r' + (GFX ? ' * smoothstep(48.0, 72.0, length(vPw))' : ' * 1.6') + '; }');
    };
    mat.customProgramCacheKey = () => 'cft-pool';
    biasMat(mat, PRIO.pool);
  }
  // Loads the photos into the texture array (512 px on low quality) and measures each photo's average colour.
  function loadGround() {
    if (!renderer.capabilities.isWebGL2) return;
    const S = LOW ? 512 : 1024;
    const load = t => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '_/theme/ground-' + t.f + '.jpg?v=3'; });
    Promise.all(TEX.map(load)).then(ims => {
      if (X.destroyed() || ims.some(im => !im)) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * NT);
      ims.forEach((im, i) => {
        g.drawImage(im, 0, 0, S, S);
        const px = g.getImageData(0, 0, S, S).data;
        data.set(px, i * S * S * 4);
        let r = 0, gg = 0, b = 0, n = 0;
        for (let k = 0; k < px.length; k += 4 * 7) { r += px[k]; gg += px[k + 1]; b += px[k + 2]; n++; }
        GU.gMean.value[i].set(r / n / 255, gg / n / 255, b / n / 255);
      });
      const tex = new THREE.DataArrayTexture(data, S, S, NT);
      tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      tex.anisotropy = Math.min(LOW ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      GU.groundTex.value = tex; GU.gOn.value = 1;
      X.W().groundTextures = true;
      loadGroundMaps('-n', true);
      if (GFX) loadGroundMaps('-m', false);   // height + roughness: where water collects
    });
  }
  const LIN = Uint8Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(255 * (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); });   // sRGB byte -> linear byte
  function loadGroundMaps(suffix, normals) {
    const S = LOW ? 256 : 512;
    const load = t => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '_/theme/ground-' + t.f + suffix + '.jpg?v=3'; });
    Promise.all(TEX.map(load)).then(ims => {
      if (X.destroyed() || ims.some(im => !im)) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * NT);
      ims.forEach((im, i) => {
        g.clearRect(0, 0, S, S); g.drawImage(im, 0, 0, S, S);
        const px = g.getImageData(0, 0, S, S).data;
        // Blender saved these through its sRGB curve (flat = 188, not 128): read raw, every road leaned 30 degrees and lay dark in
        // the sun (2026-12-30). LIN undoes the curve; green is turned round, because Blender's green = image up = -v here.
        if (normals) for (let k = 0; k < px.length; k += 4) { px[k] = LIN[px[k]]; px[k + 1] = 255 - LIN[px[k + 1]]; px[k + 2] = LIN[px[k + 2]]; }
        data.set(px, i * S * S * 4);
      });
      const tex = new THREE.DataArrayTexture(data, S, S, NT);
      tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      tex.needsUpdate = true;
      if (normals) { GU.groundNrm.value = tex; GU.gNOn.value = 1; X.W().groundNormals = true; }
      else { GU.groundMsk.value = tex; GU.gMOn.value = 1; X.W().groundMasks = true; }
    });
  }
  const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'track']);
  const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary']);
  const ROAD_STYLE = {
    car: { col: new THREE.Color(0x50525a), y: 0.08, l: TL.asphalt }, service: { col: new THREE.Color(0x5a5e6c), y: 0.075, l: TL.asphalt },
    // footpaths are gravelly stone dust without slab joints, laid in world coordinates, so where two cross they are one
    // surface (2026-12-27: concrete slabs lying across each other on the grass looked like they floated)
    pedestrian: { col: new THREE.Color(0xc4baa6), y: 0.05, l: TL.bricks }, footway: { col: new THREE.Color(0xb3a68c), y: 0.04, l: TL.path },
    steps: { col: new THREE.Color(0xa69d8f), y: 0.045, l: TL.bricks }, cycleway: { col: new THREE.Color(0x6e7c74), y: 0.045, l: TL.asphalt },
    dirt: { col: new THREE.Color(0xa88c66), y: 0.07, l: TL.path },   // farm and forest tracks
    rail: { col: new THREE.Color(0x857d74), y: 0.05, l: TL.path },   // railways: a bed of stones, sleepers and two rails (railsOn)
  };
  const roadStyle = t => t === 'track' ? ROAD_STYLE.dirt : t === 'service' ? ROAD_STYLE.service : CAR.has(t) ? ROAD_STYLE.car : (ROAD_STYLE[t] || ROAD_STYLE.footway);
  // [3D colour, lift, minimap colour, ground photo]
  const AREA = {
    plaza: [0xb9b2a4, 0.012, '#d9d3c6', TL.bricks], grass: [0x76a457, 0.018, '#bfe0a6', TL.grass], cemetery: [0x7f9f6a, 0.018, '#c4dcb4', TL.grass],
    park: [0x6c9a4e, 0.024, '#b4d89b', TL.grass], wood: [0x4f7f3a, 0.03, '#9cc988', TL.forest], pitch: [0x5f9e48, 0.036, '#a9d68f', TL.grass],
    playground: [0xc4a679, 0.036, '#e5d4b3', TL.sand], sand: [0xd8c9a0, 0.036, '#efe4c4', TL.sand], water: [0x4f8fbf, 0.045, '#9fcff0', TL.none],
  };

  return { TEX, TL, TERRAIN_COL, GU, PRIO, biasMat, DEPTH_STEP, WATER, loadGround, CAR, MAJOR, ROAD_STYLE, roadStyle, AREA };
}

window.CFTGround = { create };
})();
