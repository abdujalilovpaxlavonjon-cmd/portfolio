// Portfolio uchun jonli J.A.R.V.I.S. gologrammasi (Jarvis loyihasidagi holo3d.js ning yengil versiyasi).
// Model: Quaternius Universal Base Characters (CC0). Harakatlar: Quaternius Universal Animation Library (CC0). three.js (MIT).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const BASE = new URL("./", import.meta.url).href;
const canvas = document.getElementById("holo");
const H = window.Holo = { ready: false, talk: false, act: () => {}, mouse: [0, 0] };

// ---------------------------------------------------------------- shaderlar
const PARS = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uTime, uTalk;
uniform vec3 uOrigin, uRight, uUp, uFwd, uMouth;
vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.3)) * 43758.5453) * 2.0 - 1.0; }
vec3 bodyC(vec3 p) { vec3 d = p - uOrigin; return vec3(dot(d, uRight), dot(d, uUp), dot(d, uFwd)); }
`;
const SKIN = /* glsl */`
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
`;
const SUIT = /* glsl */`
uniform vec4 uL1, uL2;
float band(float v, float c, float w) { return smoothstep(w, 0.0, abs(v - c)); }
vec3 suit(vec3 b) {
  vec3 cyan = vec3(0.35, 1.0, 0.95), purple = vec3(0.65, 0.35, 1.0), white = vec3(0.9, 1.0, 1.0), c = vec3(0.0);
  float front = smoothstep(-0.01, 0.03, b.z), ax = abs(b.x);
  bool arm = ax > uL1.z - 0.02 && b.y > uL1.w - 0.12;
  float d = length(vec2(b.x, b.y - uL1.y));
  c += white * (smoothstep(0.015, 0.008, d) * 1.4 + band(d, 0.022, 0.003)) * front;
  if (!arm) {
    c += cyan * band(b.y, uL1.x - 0.015, 0.004) * step(ax, 0.075) * 0.9;
    c += cyan * band(ax, 0.045 + (uL1.y - b.y) * 0.25, 0.0035) * step(b.y, uL1.y) * step(0.02, b.y) * front * 0.8;
    float e = length(vec2(b.x / 0.05, (b.y - 0.13) / 0.085));
    c += cyan * band(e, 1.0, 0.07) * front * 0.55;
    c += purple * smoothstep(0.03, 0.0, abs(b.z)) * smoothstep(0.06, 0.12, ax) * step(0.03, b.y) * step(b.y, 0.3) * 0.9;
  } else {
    c += cyan * band(ax, uL2.y, 0.008) * 1.1 + cyan * band(ax, uL2.z, 0.004) * 0.6;
  }
  if (b.y < -0.06) {
    c += cyan * smoothstep(0.045, 0.03, abs(b.y - uL2.x)) * front * 0.6;
    c += cyan * band(ax, 0.095, 0.003) * step(uL2.x + 0.05, b.y) * front * 0.6;
  }
  float g1 = band(fract(b.y * 22.0), 0.5, 0.03) * step(0.6, fract(b.x * 7.0 + 0.3));
  c += cyan * g1 * 0.3;
  return c;
}
`;
function fillMat(U, kind) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uKind: { value: kind } }),
    vertexShader: PARS + `varying vec3 vN, vV, vRest;
void main() { vRest = position; ${SKIN} #include <project_vertex>
  vN = normalize(transformedNormal); vV = normalize(-mvPosition.xyz); }`,
    fragmentShader: PARS.replace("#include <skinning_pars_vertex>", "") + SUIT + `uniform vec3 uColor; uniform float uKind, uScan; varying vec3 vN, vV, vRest;
void main() {
  float rim = pow(clamp(1.0 - abs(dot(normalize(vN), vV)), 0.0, 1.0), 2.2);
  vec3 b = bodyC(vRest);
  vec3 col = mix(uColor, vec3(0.55, 0.85, 1.0), 0.35);
  float lines = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.5 + uTime * 4.0);
  float sc = (b.y - uScan) * 22.0; sc = exp(-sc * sc);
  vec3 c = col * (0.07 + 0.012 * lines + rim * 0.45 + sc * 0.25) + (uKind < 0.5 ? suit(b) * 0.55 : vec3(0.0));
  if (uKind > 1.5) c = vec3(0.8, 1.0, 1.0);
  float mouth = smoothstep(0.012, 0.0, abs(b.y - uMouth.y)) * smoothstep(0.03, 0.0, abs(b.x)) * step(uMouth.z - 0.03, b.z);
  c += vec3(0.7, 1.0, 1.0) * mouth * uTalk * 1.4;
  gl_FragColor = vec4(c, 1.0);
}`,
    transparent: true, depthWrite: true, blending: THREE.AdditiveBlending,
    side: kind === 1 ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
}
function wireMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: PARS + `varying float vRim; void main() { ${SKIN} #include <project_vertex> vRim = 1.0 - abs(normalize(transformedNormal).z); }`,
    fragmentShader: `uniform vec3 uColor; varying float vRim; void main() { gl_FragColor = vec4(mix(uColor, vec3(0.8, 1.0, 1.0), 0.3) * (0.05 + 0.13 * vRim), 1.0); }`,
    wireframe: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
function ptsMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: PARS + `attribute float aRand; uniform float uSize, uScatter, uScan; varying float vA;
void main() { ${SKIN}
  float sc = clamp(uScatter * 1.6 - (1.0 - aRand) * 0.6, 0.0, 1.0);
  transformed += hash3(aRand * 57.0 + 3.0) * sc * 1.4 + vec3(0.0, sc * 0.6, 0.0);
  float by = transformed.y;
  #include <project_vertex>
  vec3 n = normalize(transformedNormal); float rim = 1.0 - abs(n.z), front = n.z > 0.0 ? 1.0 : 0.3;
  float tw = 0.65 + 0.35 * sin(uTime * 3.0 + aRand * 60.0);
  float s = (by - uScan) * 28.0; s = exp(-s * s);
  vA = ((0.16 + 0.8 * rim * rim) * front * 0.55 * tw + s * 0.35) * (1.0 - sc * 0.8);
  gl_PointSize = uSize * (0.75 + 0.6 * rim + 0.5 * s) / -mvPosition.z;
}`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
void main() { vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.2) * vA * smoothstep(0.25, 0.0, d), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

// ---------------------------------------------------------------- sirtdan nuqtalar
function samplePoints(mesh, count) {
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index;
  const tri = Math.floor((idx ? idx.count : pos.count) / 3), vi = k => (idx ? idx.getX(k) : k);
  const areas = new Float32Array(tri); let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(pos, vi(t * 3)); b.fromBufferAttribute(pos, vi(t * 3 + 1)); c.fromBufferAttribute(pos, vi(t * 3 + 2));
    total += b.sub(a).cross(c.sub(a)).length() * 0.5; areas[t] = total;
  }
  const P = [], N = [], SI = [], SW = [], R = [];
  for (let n = 0; n < count; n++) {
    const r = Math.random() * total; let lo = 0, hi = tri - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (areas[mid] < r) lo = mid + 1; else hi = mid; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = [1 - u - v, u, v], ids = [vi(lo * 3), vi(lo * 3 + 1), vi(lo * 3 + 2)];
    for (const [attr, out] of [[pos, P], [nor, N]]) for (let ax = 0; ax < 3; ax++) { let s = 0; for (let k = 0; k < 3; k++) s += attr.getComponent(ids[k], ax) * w[k]; out.push(s); }
    const acc = new Map();
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) { const bi = si.getComponent(ids[k], j), bw = sw.getComponent(ids[k], j) * w[k]; if (bw > 0) acc.set(bi, (acc.get(bi) || 0) + bw); }
    const top = [...acc.entries()].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0) || 1;
    for (let j = 0; j < 4; j++) { SI.push(top[j] ? top[j][0] : 0); SW.push(top[j] ? top[j][1] / sum : 0); }
    R.push(Math.random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));
  geo.setAttribute("aRand", new THREE.Float32BufferAttribute(R, 1));
  return geo;
}
const meshArea = m => { const g = m.geometry, p = g.attributes.position, ix = g.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0; const n = ix ? ix.count : p.count; for (let t = 0; t + 2 < n; t += 3) { a.fromBufferAttribute(p, ix ? ix.getX(t) : t); b.fromBufferAttribute(p, ix ? ix.getX(t + 1) : t + 1); c.fromBufferAttribute(p, ix ? ix.getX(t + 2) : t + 2); s += b.sub(a).cross(c.sub(a)).length() * 0.5; } return s; };

// ---------------------------------------------------------------- suyak nomlari va retarget (Jarvis loyihasidan)
const RIG = { "DEF-hips": "hips", "DEF-spine001": "spine", "DEF-spine002": "chest", "DEF-spine003": "upperChest", "DEF-neck": "neck", "DEF-head": "head" };
const UE = { hips: "pelvis", spine: "spine_01", chest: "spine_02", upperChest: "spine_03", neck: "neck_01", head: "Head" };
for (const [s, S, u] of [["L", "left", "l"], ["R", "right", "r"]]) {
  Object.assign(RIG, { [`DEF-shoulder${s}`]: `${S}Shoulder`, [`DEF-upper_arm${s}`]: `${S}UpperArm`, [`DEF-forearm${s}`]: `${S}LowerArm`, [`DEF-hand${s}`]: `${S}Hand`,
    [`DEF-thigh${s}`]: `${S}UpperLeg`, [`DEF-shin${s}`]: `${S}LowerLeg`, [`DEF-foot${s}`]: `${S}Foot`, [`DEF-toe${s}`]: `${S}Toes`,
    [`DEF-thumb01${s}`]: `${S}ThumbMetacarpal`, [`DEF-thumb02${s}`]: `${S}ThumbProximal`, [`DEF-thumb03${s}`]: `${S}ThumbDistal` });
  Object.assign(UE, { [`${S}Shoulder`]: `clavicle_${u}`, [`${S}UpperArm`]: `upperarm_${u}`, [`${S}LowerArm`]: `lowerarm_${u}`, [`${S}Hand`]: `hand_${u}`,
    [`${S}UpperLeg`]: `thigh_${u}`, [`${S}LowerLeg`]: `calf_${u}`, [`${S}Foot`]: `foot_${u}`, [`${S}Toes`]: `ball_${u}`,
    [`${S}ThumbMetacarpal`]: `thumb_01_${u}`, [`${S}ThumbProximal`]: `thumb_02_${u}`, [`${S}ThumbDistal`]: `thumb_03_${u}` });
  for (const [f, F, uf] of [["index", "Index", "index"], ["middle", "Middle", "middle"], ["ring", "Ring", "ring"], ["pinky", "Little", "pinky"]]) {
    Object.assign(RIG, { [`DEF-f_${f}01${s}`]: `${S}${F}Proximal`, [`DEF-f_${f}02${s}`]: `${S}${F}Intermediate`, [`DEF-f_${f}03${s}`]: `${S}${F}Distal` });
    Object.assign(UE, { [`${S}${F}Proximal`]: `${uf}_01_${u}`, [`${S}${F}Intermediate`]: `${uf}_02_${u}`, [`${S}${F}Distal`]: `${uf}_03_${u}` });
  }
}
const CHILD = { hips: "spine", spine: "chest", chest: "upperChest", upperChest: "neck", neck: "head" };
for (const S of ["left", "right"]) {
  Object.assign(CHILD, { [`${S}Shoulder`]: `${S}UpperArm`, [`${S}UpperArm`]: `${S}LowerArm`, [`${S}LowerArm`]: `${S}Hand`, [`${S}Hand`]: `${S}MiddleProximal`,
    [`${S}UpperLeg`]: `${S}LowerLeg`, [`${S}LowerLeg`]: `${S}Foot`, [`${S}Foot`]: `${S}Toes`, [`${S}ThumbMetacarpal`]: `${S}ThumbProximal`, [`${S}ThumbProximal`]: `${S}ThumbDistal` });
  for (const F of ["Index", "Middle", "Ring", "Little"]) Object.assign(CHILD, { [`${S}${F}Proximal`]: `${S}${F}Intermediate`, [`${S}${F}Intermediate`]: `${S}${F}Distal` });
}
const GENERIC = Object.values(RIG);

function retargetAll(src, A) {
  const SRC = {}; for (const k in RIG) SRC[RIG[k]] = k;
  const mx = new THREE.AnimationMixer(src.scene);
  const tpose = src.animations.find(a => a.name === "A_TPose");
  if (tpose) { mx.clipAction(tpose).play(); mx.update(0); }
  src.scene.updateMatrixWorld(true); A.root.updateMatrixWorld(true);
  const S = {}, T = {}, align = {};
  for (const g of GENERIC) {
    const sn = src.scene.getObjectByName(SRC[g]), tn = A.node(g);
    if (!sn || !tn) continue;
    S[g] = { q: sn.getWorldQuaternion(new THREE.Quaternion()), pq: sn.parent.getWorldQuaternion(new THREE.Quaternion()), p: sn.getWorldPosition(new THREE.Vector3()), parent: RIG[sn.parent.name] };
    T[g] = { q: tn.getWorldQuaternion(new THREE.Quaternion()), pq: tn.parent.getWorldQuaternion(new THREE.Quaternion()), p: tn.getWorldPosition(new THREE.Vector3()), node: tn };
  }
  for (const g in S) {
    align[g] = new THREE.Quaternion();
    const c = CHILD[g]; if (!c || !S[c] || !T[c]) continue;
    const sd = S[c].p.clone().sub(S[g].p).normalize(), td = T[c].p.clone().sub(T[g].p).normalize();
    if (td.angleTo(sd) > 0.03) align[g].setFromUnitVectors(td, sd);
  }
  const hipsScale = T.hips && S.hips ? T.hips.p.y / S.hips.p.y : 1;
  const hipsParentInv = T.hips ? T.hips.node.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const srcHipsParentM = src.scene.getObjectByName("DEF-hips").parent.matrixWorld.clone();
  mx.stopAllAction();
  const clips = {}, q = new THREE.Quaternion(), p = new THREE.Vector3();
  for (const clip of src.animations) {
    if (/_RM$|TPose/.test(clip.name)) continue;
    const tracks = [];
    for (const tr of clip.tracks) {
      const [sb, prop] = tr.name.split("."); const g = RIG[sb]; if (!g || !S[g]) continue;
      const tn = T[g].node;
      if (prop === "quaternion") {
        const out = new Float32Array(tr.values.length);
        const Ap = S[g].parent && align[S[g].parent] ? align[S[g].parent].clone().invert() : new THREE.Quaternion();
        const left = T[g].pq.clone().invert().multiply(Ap), sInv = S[g].q.clone().invert(), right = align[g].clone().multiply(T[g].q);
        for (let i = 0; i < tr.values.length; i += 4) { q.fromArray(tr.values, i).premultiply(S[g].pq).multiply(sInv); q.premultiply(left).multiply(right); q.toArray(out, i); }
        tracks.push(new THREE.QuaternionKeyframeTrack(`${tn.name}.quaternion`, tr.times, out));
      } else if (prop === "position" && g === "hips") {
        const out = new Float32Array(tr.values.length);
        for (let i = 0; i < tr.values.length; i += 3) { p.fromArray(tr.values, i).applyMatrix4(srcHipsParentM).multiplyScalar(hipsScale).applyMatrix4(hipsParentInv); p.toArray(out, i); }
        tracks.push(new THREE.VectorKeyframeTrack(`${tn.name}.position`, tr.times, out));
      }
    }
    clips[clip.name] = new THREE.AnimationClip(clip.name, clip.duration, tracks);
  }
  return clips;
}

// ---------------------------------------------------------------- model
async function loadUBC() {
  const L = new GLTFLoader();
  const [body, hair] = await Promise.all([L.loadAsync(BASE + "body.gltf"), L.loadAsync(BASE + "hair.gltf")]);
  const root = body.scene, byName = {};
  root.traverse(o => { if (o.isBone) byName[o.name] = o; });
  hair.scene.updateMatrixWorld(true);
  const hairMeshes = []; hair.scene.traverse(o => { if (o.isSkinnedMesh) hairMeshes.push(o); });
  for (const hm of hairMeshes) {
    const sk = new THREE.Skeleton(hm.skeleton.bones.map(b => byName[b.name] || b), hm.skeleton.boneInverses);
    const host = root.getObjectByName("Superhero_Female") ? root.getObjectByName("Superhero_Female").parent : root;
    host.add(hm); hm.position.set(0, 0, 0); hm.quaternion.identity(); hm.scale.set(1, 1, 1); hm.bind(sk, hm.bindMatrix);
  }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true); root.scale.setScalar(1.72 / (box.max.y - box.min.y));
  root.updateMatrixWorld(true);
  const fz = byName.foot_l.getWorldPosition(new THREE.Vector3()).z, bz = byName.ball_l.getWorldPosition(new THREE.Vector3()).z;
  if (bz < fz) root.rotation.y = Math.PI;
  root.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(root, true);
  root.position.y -= b2.min.y; root.position.x -= (b2.min.x + b2.max.x) / 2; root.position.z -= (b2.min.z + b2.max.z) / 2;
  root.updateMatrixWorld(true);
  return { root, byName, hair: hairMeshes, node: g => byName[UE[g]] || null };
}

// ---------------------------------------------------------------- sahna
let renderer, composer, scene, camera, AV, group, U, mixer, CLIPS = {}, ring, floor, dust;
async function init() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  const [av, anim] = await Promise.all([loadUBC(), new GLTFLoader().loadAsync(BASE + "anim.glb")]);
  AV = av;
  group = new THREE.Group(); group.add(AV.root); scene.add(group);
  AV.root.traverse(o => { o.frustumCulled = false; });
  U = {
    uTime: { value: 0 }, uTalk: { value: 0 }, uScatter: { value: 1 }, uScan: { value: 0 }, uSize: { value: 5.5 },
    uColor: { value: new THREE.Color(0.25, 0.9, 1) },
    uOrigin: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFwd: { value: new THREE.Vector3(0, 0, 1) },
    uMouth: { value: new THREE.Vector3(0, 0.6, 0.08) }, uL1: { value: new THREE.Vector4() }, uL2: { value: new THREE.Vector4() },
  };
  const meshes = []; AV.root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const bodyMesh = meshes.find(m => /Superhero/i.test(m.name)) || meshes[0];
  const toMesh = bodyMesh.matrixWorld.clone().invert();
  const wp = g => { const n = AV.node(g); return n ? n.getWorldPosition(new THREE.Vector3()).applyMatrix4(toMesh) : null; };
  const pel = wp("hips"), head = wp("head"), la = wp("leftUpperArm"), ra = wp("rightUpperArm");
  if (pel && head && la && ra) {
    const up = head.clone().sub(pel).normalize(), right = la.clone().sub(ra); right.sub(up.clone().multiplyScalar(right.dot(up))).normalize();
    const fwd = right.clone().cross(up).normalize();
    U.uOrigin.value.copy(pel); U.uUp.value.copy(up); U.uRight.value.copy(right); U.uFwd.value.copy(fwd);
    const B = v => { const d = v.clone().sub(pel); return new THREE.Vector3(d.dot(right), d.dot(up), d.dot(fwd)); };
    const neck = B(wp("neck")), chest = B(wp("upperChest") || wp("chest")), sh = B(la), el = B(wp("leftLowerArm")), wr = B(wp("leftHand")), kn = B(wp("leftLowerLeg")), th = B(wp("leftUpperLeg"));
    U.uL1.value.set(neck.y, (neck.y + chest.y) / 2 - 0.01, Math.abs(sh.x), sh.y);
    U.uL2.value.set(kn.y, Math.abs(wr.x) - 0.03, Math.abs(el.x), Math.abs(th.x) + 0.06);
    // sochni kurakkacha uzaytirish (Jarvis'dagidek)
    const bw = bodyMesh.matrixWorld, R3 = new THREE.Matrix3().setFromMatrix4(bw);
    const upW = up.clone().applyMatrix3(R3).normalize(), rtW = right.clone().applyMatrix3(R3).normalize(), fwW = fwd.clone().applyMatrix3(R3).normalize();
    const pelW = pel.clone().applyMatrix4(bw), headB = B(head), yCut = headB.y - 0.03;
    for (const hm of AV.hair) {
      const pos = hm.geometry.attributes.position, inv = hm.matrixWorld.clone().invert(), w = new THREE.Vector3();
      for (let k = 0; k < pos.count; k++) {
        w.fromBufferAttribute(pos, k).applyMatrix4(hm.matrixWorld);
        const d = w.clone().sub(pelW), by = d.dot(upW), bx = d.dot(rtW), bz = d.dot(fwW) - headB.z;
        if (by >= yCut) continue;
        const ext = (yCut - by) * 3.2;
        w.addScaledVector(upW, -ext).addScaledVector(rtW, Math.sign(bx) * ext * 0.18).addScaledVector(fwW, bz < 0.02 ? -ext * 0.22 : -ext * 0.05);
        w.applyMatrix4(inv); pos.setXYZ(k, w.x, w.y, w.z);
      }
      pos.needsUpdate = true; hm.geometry.computeBoundingSphere();
    }
    // og'iz (burun ostida)
    const hb = bodyMesh.skeleton.bones.indexOf(AV.node("head")), pos = bodyMesh.geometry.attributes.position, si = bodyMesh.geometry.attributes.skinIndex, sw = bodyMesh.geometry.attributes.skinWeight, v = new THREE.Vector3();
    let nose = null;
    for (let k = 0; k < pos.count; k++) {
      let w = 0; for (let j = 0; j < 4; j++) if (si.getComponent(k, j) === hb) w += sw.getComponent(k, j);
      if (w < 0.8) continue;
      const b = B(v.fromBufferAttribute(pos, k)); if (Math.abs(b.x) < 0.01 && (!nose || b.z > nose.z)) nose = b.clone();
    }
    if (nose) U.uMouth.value.set(0, nose.y - 0.038, nose.z - 0.018);
  }
  const pm = ptsMat(U);
  const info = meshes.map(m => {
    const name = ([].concat(m.material)[0].name || "") + " " + m.name;
    const kind = /HAIR|Eyebrow/i.test(name) ? 1 : /EYE/i.test(name) ? 2 : 0;
    return { m, kind, area: meshArea(m) * (kind === 1 ? 0.55 : 1), skip: /Highlight|EyeExtra/i.test(name) };
  });
  const totalArea = info.filter(i => !i.skip && i.kind !== 2).reduce((s, i) => s + i.area, 0), TOTAL = innerWidth < 900 ? 16000 : 34000;
  for (const i of info) {
    i.m.material = fillMat(U, i.kind); i.m.renderOrder = i.kind === 2 ? 1 : 0;
    if (i.skip) { i.m.visible = false; continue; }
    if (i.kind === 2) continue;
    const w = new THREE.SkinnedMesh(i.m.geometry, wireMat(U)); w.bind(i.m.skeleton, i.m.bindMatrix); w.frustumCulled = false; w.renderOrder = 1; i.m.add(w);
    const pts = new THREE.Points(samplePoints(i.m, Math.max(200, Math.round(TOTAL * i.area / totalArea))), pm);
    Object.assign(pts, { isSkinnedMesh: true, skeleton: i.m.skeleton, bindMatrix: i.m.bindMatrix, bindMatrixInverse: i.m.bindMatrixInverse, bindMode: i.m.bindMode });
    pts.frustumCulled = false; pts.renderOrder = 2; i.m.add(pts);
  }
  CLIPS = retargetAll(anim, AV);
  mixer = new THREE.AnimationMixer(AV.root);
  // platforma: halqa + pol nuri + changlar
  ring = new THREE.Group();
  for (const [r, op] of [[0.55, 0.9], [0.7, 0.45], [0.86, 0.25]]) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.012, 96), new THREE.MeshBasicMaterial({ color: 0x22d3ff, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; ring.add(m);
  }
  scene.add(ring);
  floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 64), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform float uTime; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * (0.35 + 0.1 * sin(uTime * 2.0)); a += smoothstep(0.03, 0.0, abs(fract(d * 4.0 - uTime * 0.6) - 0.5)) * smoothstep(1.0, 0.3, d) * 0.25; gl_FragColor = vec4(vec3(0.15, 0.7, 1.0) * a, 1.0); }",
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; scene.add(floor);
  {
    const n = 500, P = new Float32Array(n * 3), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.7; P.set([Math.cos(a) * r, Math.random() * 2.1, Math.sin(a) * r], i * 3); R[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aR", new THREE.BufferAttribute(R, 1));
    dust = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float aR; uniform float uTime; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + uTime * (0.08 + aR * 0.12), 2.1); float a = uTime * 0.2 * (aR - 0.5); p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = sin(p.y / 2.1 * 3.1416) * (0.4 + 0.6 * aR); gl_PointSize = (1.5 + aR * 3.0) * 6.0 / -mv.z; }",
      fragmentShader: "varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; if (dot(c,c) > 0.25) discard; gl_FragColor = vec4(vec3(0.4, 0.9, 1.0) * vA, 1.0); }",
    }));
    scene.add(dust);
  }
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.75, 0.55, 0.2));
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; }
}

// ---------------------------------------------------------------- harakat rejasi
let action = null, actName = "", busyUntil = 0, nextIdleAct = 0, queue = [];
function play(name, { loop = true, fade = 0.45 } = {}) {
  const clip = CLIPS[name]; if (!clip || !mixer) return null;
  const a = mixer.clipAction(clip);
  a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
  a.enabled = true; a.setEffectiveWeight(1); a.play();
  if (action && action !== a) action.crossFadeTo(a, fade, false);
  action = a; actName = name; return a;
}
const SEQ = {
  dance: [["Dance_Loop", 7]],
  spell: [["Spell_Simple_Enter", 0], ["Spell_Simple_Idle_Loop", 1.4], ["Spell_Simple_Shoot", 0], ["Spell_Simple_Exit", 0]],
  hello: [["Interact", 0]],
};
H.act = name => { if (!SEQ[name] || !H.ready) return; queue = SEQ[name].slice(); busyUntil = 0; nextStep(); };
function nextStep() {
  const s = queue.shift();
  if (!s) { busyUntil = 0; return; }
  const [name, secs] = s, loop = secs > 0, a = play(name, { loop });
  busyUntil = performance.now() + (loop ? secs * 1000 : (CLIPS[name] ? CLIPS[name].duration * 1000 - 150 : 500));
  void a;
}

// ---------------------------------------------------------------- kadr
const clock = new THREE.Clock();
let t = 0, vis = true, yaw = 0, pitch = 0, appear = 0, talk = 0;
function resize() {
  const r = canvas.getBoundingClientRect(); if (!r.width) return;
  renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  if (composer) composer.setSize(r.width, r.height);
}
function frame() {
  requestAnimationFrame(frame);
  if (!vis || document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(clock.getDelta(), 0.05); t += dt;
  const now = performance.now();
  // navbat / bo'sh turish / gapirish
  if (busyUntil && now > busyUntil) nextStep();
  if (!busyUntil) {
    const want = H.talk ? "Idle_Talking_Loop" : "Idle_Loop";
    if (actName !== want) play(want, { fade: 0.6 });
    if (!H.talk && now > nextIdleAct) { nextIdleAct = now + 16000 + Math.random() * 8000; if (t > 4) H.act(["dance", "spell", "hello"][Math.floor(Math.random() * 3)]); }
  }
  mixer.update(dt);
  // paydo bo'lish (zarrachalar yig'iladi), skaner, gapirish
  appear = Math.min(1, appear + dt * 0.45);
  U.uScatter.value = 1 - (1 - Math.pow(1 - appear, 3));
  U.uTime.value = t;
  U.uScan.value = ((t * 0.45) % 1.4) * 1.9 - 0.2;
  talk += ((H.talk ? 1 : 0) * (0.5 + 0.5 * Math.abs(Math.sin(t * 13))) - talk) * Math.min(1, dt * 12);
  U.uTalk.value = talk;
  // sichqonchaga qarash
  yaw += (H.mouse[0] * 0.55 - yaw) * Math.min(1, dt * 3);
  pitch += (H.mouse[1] * 0.12 - pitch) * Math.min(1, dt * 3);
  group.rotation.y = yaw + Math.sin(t * 0.3) * 0.06;
  group.rotation.x = pitch;
  ring.rotation.y = t * 0.4; ring.children.forEach((m, i) => { m.rotation.z = t * (0.3 + i * 0.25) * (i % 2 ? -1 : 1); });
  camera.position.set(0, 1.0, 4.9); camera.lookAt(0, 0.9, 0);
  composer ? composer.render() : renderer.render(scene, camera);
}

(async () => {
  try {
    await init();
    resize(); new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(canvas);
    addEventListener("pointermove", e => { H.mouse = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
    play("Idle_Loop", { fade: 0 });
    nextIdleAct = performance.now() + 9000;
    H.ready = true;
    frame();
    document.dispatchEvent(new CustomEvent("holo-ready"));
  } catch (e) {
    console.warn("Gologramma yuklanmadi:", e);
    document.dispatchEvent(new CustomEvent("holo-fail"));
  }
})();
