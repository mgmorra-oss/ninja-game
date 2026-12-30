// Moonlit Shadow — original procedural ninja rig, cloth, and blended motion.
// No third-party character assets. Built for the existing capsule-scale gameplay.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

function spr(state, key, target, dt, freq = 14, zeta = 0.92) {
  const k = key + 'V';
  let x = state[key] ?? target, v = state[k] ?? 0;
  const w = freq, acc = -w * w * (x - target) - 2 * zeta * w * v;
  v += acc * dt; x += v * dt;
  if (!isFinite(x) || !isFinite(v)) { x = target; v = 0; }
  state[key] = x; state[k] = v; return x;
}

function twoBoneIK(root, mid, target, l1, l2, pole) {
  const hip = new THREE.Vector3(); root.getWorldPosition(hip);
  const to = target.clone().sub(hip);
  let d = clamp(to.length(), 0.04, l1 + l2 - 0.002);
  to.normalize();
  const n = to.clone();
  const poleDir = pole.clone().sub(hip);
  poleDir.addScaledVector(n, -poleDir.dot(n));
  if (poleDir.lengthSq() < 1e-6) poleDir.set(0, 0, 1);
  poleDir.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = Math.acos(cosA);
  const axis = new THREE.Vector3().crossVectors(n, poleDir).normalize();
  const thighDir = n.clone().applyAxisAngle(axis, ang);
  const kneePos = hip.clone().addScaledVector(thighDir, l1);
  const shinDir = target.clone().sub(kneePos).normalize();
  const qRoot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), thighDir);
  const parentQ = new THREE.Quaternion(); root.parent.getWorldQuaternion(parentQ);
  root.quaternion.copy(parentQ.invert().multiply(qRoot));
  const qMid = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), shinDir);
  const rootW = new THREE.Quaternion(); root.getWorldQuaternion(rootW);
  mid.quaternion.copy(rootW.invert().multiply(qMid));
}

export function createNinja(ctx) {
  const { T, rimify, inkHull, RAMP, RAMP2, skinM } = ctx;
  const NRIM = new THREE.Color(0.22, 0.36, 0.82);
  const dark = rimify(T(0x2a335c), NRIM, 2.8);
  const dark2 = rimify(T(0x171c34), NRIM, 2.8);
  const cloth = rimify(T(0x343e6c), NRIM, 2.6);
  const wrap = rimify(T(0x6a759e), NRIM, 2.7);
  const wrap2 = rimify(T(0x8b93b4), NRIM, 2.5);
  const tabi = rimify(T(0x101322), NRIM, 3.0);
  const glove = rimify(T(0x1a1e32), NRIM, 3.0);
  const red = rimify(T(0xe0283a, { emissive: 0x4a0810 }), new THREE.Color(0.95, 0.28, 0.28), 2.4);
  const gold = T(0xc9a24a);
  const steel = T(0x2a2c38);
  const eyeW = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.65, 1.45) });
  const irisM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.55, 0.85) });
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x0a0c14 });
  const lidM = rimify(T(0x1a2038), NRIM, 3);

  const g = new THREE.Group();
  const hip = new THREE.Group(); hip.position.y = 0.84; g.add(hip);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), dark2);
  pelvis.scale.set(1.22, 0.72, 0.92); pelvis.position.y = 0.02; hip.add(pelvis);

  const spine = new THREE.Group(); spine.position.y = 0.08; hip.add(spine);
  const torso = new THREE.Group(); torso.position.y = 0.16; spine.add(torso);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.26, 8, 18), cloth);
  chest.position.y = 0.2; chest.scale.set(1.12, 1, 0.78); torso.add(chest);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), dark);
  belly.scale.set(1.05, 0.7, 0.78); belly.position.y = 0.02; spine.add(belly);

  // layered jacket: open front panels + hem
  [-1, 1].forEach(s => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.04), cloth);
    panel.position.set(s * 0.12, 0.12, 0.16); panel.rotation.y = s * 0.18; torso.add(panel);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.05), dark);
    hem.position.set(s * 0.13, -0.08, 0.14); hem.rotation.x = 0.15; spine.add(hem);
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 16, Math.PI), dark2);
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.4, 0.02); torso.add(collar);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20), red);
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.1; belt.scale.set(1.08, 0.82, 1); spine.add(belt);
  const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), red);
  sashKnot.position.set(0.02, 0.1, -0.22); spine.add(sashKnot);

  const sashTails = [];
  for (let i = 0; i < 3; i++) {
    const tail = new THREE.Group(); tail.position.set((i - 1) * 0.05, 0.08, -0.22);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.018), red);
    m.position.y = -0.17; tail.add(m); spine.add(tail); sashTails.push(tail);
  }

  [-1, 1].forEach(s => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), dark2);
    sh.scale.set(1.35, 0.78, 1.15); sh.position.set(s * 0.3, 0.36, 0); torso.add(sh);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), wrap);
    pad.scale.set(1.2, 0.55, 1); pad.position.set(s * 0.3, 0.4, 0.02); torso.add(pad);
  });

  function makeArm(side) {
    const root = new THREE.Group(); root.position.set(side * 0.33, 0.34, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 6, 12), cloth);
    upper.position.y = -0.12; root.add(upper);
    const wrapU = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.1, 10), wrap);
    wrapU.position.y = -0.2; root.add(wrapU);
    const elbow = new THREE.Group(); elbow.position.y = -0.26; root.add(elbow);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.18, 6, 12), wrap);
    lower.position.y = -0.12; elbow.add(lower);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.066, 0.06, 10), wrap2);
    cuff.position.y = -0.22; elbow.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -0.28; elbow.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glove);
    palm.scale.set(0.85, 1.15, 0.7); hand.add(palm);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.04, 4, 6), glove);
    thumb.position.set(side * 0.04, -0.01, 0.03); thumb.rotation.z = side * 0.8; hand.add(thumb);
    root.userData = { j: elbow, hand, up: upper, lo: lower };
    return root;
  }
  const armL = makeArm(-1), armR = makeArm(1); torso.add(armL, armR);

  function makeLeg(side) {
    const root = new THREE.Group(); root.position.set(side * 0.12, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 6, 12), dark2);
    thigh.position.y = -0.16; thigh.scale.set(1.15, 1, 1.1); root.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.36; root.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 12), dark);
    shin.position.y = -0.15; knee.add(shin);
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 5, 12), wrap);
      w.rotation.x = Math.PI / 2; w.position.y = -0.06 - i * 0.07; knee.add(w); w.userData.noHull = true;
    }
    const ankle = new THREE.Group(); ankle.position.y = -0.34; knee.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), tabi);
    foot.position.set(0, -0.02, 0.05); ankle.add(foot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.08), tabi);
    toe.position.set(side * 0.028, -0.02, 0.18); ankle.add(toe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.26), dark2);
    sole.position.set(0, -0.055, 0.05); ankle.add(sole);
    root.userData = { j: knee, ankle, up: thigh, lo: shin, foot };
    return root;
  }
  const legL = makeLeg(-1), legR = makeLeg(1); hip.add(legL, legR);

  const neck = new THREE.Group(); neck.position.y = 0.44; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.16; neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 22, 16), dark2); head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), dark);
  jaw.scale.set(0.95, 0.7, 0.9); jaw.position.set(0, -0.08, 0.04); head.add(jaw);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.232, 20, 12, -1.05, 2.1, 1.15, 0.7), dark);
  mask.scale.setScalar(1.03); head.add(mask);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.228, 18, 10, -0.85, 1.7, 0.95, 0.38), skinM);
  face.scale.setScalar(1.02); head.add(face); face.userData.noHull = true;

  const eyes = [];
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.set(s * 0.085, 0.03, 0.2);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), eyeW);
    white.scale.set(1.25, 0.72, 0.45); eg.add(white); white.userData.noHull = true;
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), irisM);
    iris.position.z = 0.02; eg.add(iris); iris.userData.noHull = true;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), pupilM);
    pupil.position.z = 0.03; eg.add(pupil); pupil.userData.noHull = true;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, 1.1), lidM);
    lid.scale.set(1.28, 0.7, 0.5); lid.position.y = 0.012; eg.add(lid);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.02), dark2);
    brow.position.set(0, 0.05, 0.03); brow.rotation.z = s * -0.18; eg.add(brow);
    head.add(eg); eyes.push({ g: eg, iris, pupil, lid, brow });
  });

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.032, 8, 24), red);
  band.position.y = 0.1; band.rotation.x = Math.PI / 2 + 0.12; head.add(band); band.userData.noHull = true;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), red);
  knot.position.set(0, 0.05, -0.23); head.add(knot);
  const bandTails = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group(); t.position.set((i ? 0.04 : -0.04), 0.04, -0.24);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.016), red);
    m.position.y = -0.2; t.add(m); head.add(t); bandTails.push(t);
  }

  const sword = new THREE.Group();
  const saya = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.92, 0.04), steel);
  const wrapS = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8), red); wrapS.position.y = 0.58;
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 12), gold); tsuba.position.y = 0.44;
  const sageo = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 5, 10), red); sageo.position.y = 0.2; sageo.rotation.x = Math.PI / 2;
  sword.add(saya, wrapS, tsuba, sageo); sword.position.set(0.06, 0.28, -0.26); sword.rotation.z = 0.62; torso.add(sword);
  saya.userData.noHull = true;

  inkHull(g);

  const SEG = 16;
  const sg = new THREE.PlaneGeometry(0.18, 1.65, 2, SEG);
  const scarf = new THREE.Mesh(sg, new THREE.MeshToonMaterial({ color: 0xff3344, emissive: 0x5a0810, gradientMap: RAMP2, side: THREE.DoubleSide }));
  scarf.castShadow = true; scarf.frustumCulled = false;
  scarf.userData.base = sg.attributes.position.array.slice();
  torso.add(scarf); scarf.position.set(0, 0.5, -0.24);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });

  const L1 = 0.36, L2 = 0.34;
  const u = {
    dyn: 1, hip, spine, torso, body: chest, scarf, armL, armR, legL, legR, head, neck,
    elL: armL.userData.j, elR: armR.userData.j, knL: legL.userData.j, knR: legR.userData.j,
    ankL: legL.userData.ankle, ankR: legR.userData.ankle, handL: armL.userData.hand, handR: armR.userData.hand,
    sashTails, bandTails, sword, eyes, L1, L2,
    springs: {}, phase: 0, idleT: 0, fidget: 0, fidgetT: 0, lookYaw: 0, lookPitch: 0,
    plantL: new THREE.Vector3(), plantR: new THREE.Vector3(), swingL: 0, swingR: 0,
    planted: false, landT: 0, wasGround: true, airT: 0, lastStep: -1, blink: 0, blinkT: 2,
    scarfVel: new Float32Array(sg.attributes.position.count * 3),
    prevPos: new THREE.Vector3(), speed: 0, turn: 0, squash: 1,
  };
  g.userData = u;
  return { group: g, animate: (dt, env) => animate(g, dt, env), reset: () => resetPose(g) };
}

function resetPose(g) {
  const u = g.userData;
  u.hip.rotation.set(0, 0, 0); u.torso.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
  u.spine.rotation.set(0, 0, 0); u.flipT = null; u.act = null; u.planted = false; u.landT = 0;
  u.springs = {}; u.phase = 0; u.speed = 0;
}

function animate(g, dt, env) {
  const u = g.userData, P = env.P, t = env.t;
  dt = Math.min(dt, 0.05);
  const dx = P.pos.x - u.prevPos.x, dz = P.pos.z - u.prevPos.z;
  const dist = Math.hypot(dx, dz);
  const inst = dist / Math.max(dt, 1e-3);
  u.prevPos.copy(P.pos);
  u.speed = damp(u.speed, Math.min(inst, 9), 10, dt);
  const spd = u.speed;
  const crouch = !!P.crouch, air = !P.ground && !P.grap, grap = !!P.grap;
  const runW = clamp((spd - 3.4) / 3.0, 0, 1);
  const walkW = clamp(spd / 3.2, 0, 1) * (1 - runW);
  const moveW = clamp(spd / 1.1, 0, 1);
  const sneakW = crouch ? 1 : 0;

  // gait phase locked to distance so feet don't skate
  const stride = lerp(0.62, 1.18, runW) * (crouch ? 0.72 : 1);
  if (P.ground && !grap && spd > 0.15) u.phase += dist / stride * Math.PI;
  else if (!P.ground) u.phase += dt * 6;
  const ph = u.phase;
  const s = Math.sin(ph), cyc = Math.cos(ph);

  // landing squash
  if (P.ground && !u.wasGround && u.airT > 0.12) { u.landT = 0.28; env.stepFx?.(P.pos.x, P.pos.y, P.pos.z, 16); }
  u.airT = P.ground ? 0 : u.airT + dt; u.wasGround = P.ground;
  if (u.landT > 0) u.landT -= dt;
  const landK = u.landT > 0 ? Math.sin((1 - u.landT / 0.28) * Math.PI) : 0;

  // idle fidgets
  u.idleT += dt; u.blinkT -= dt;
  if (u.blinkT <= 0) { u.blink = 0.12; u.blinkT = 2.2 + Math.random() * 3.2; }
  if (u.blink > 0) u.blink -= dt;
  if (spd < 0.2 && P.ground && !u.act) {
    u.fidgetT -= dt;
    if (u.fidgetT <= 0) { u.fidget = 1 + ((Math.random() * 4) | 0); u.fidgetT = 2.8 + Math.random() * 3.5; u.fidgetAge = 0; }
  } else u.fidget = 0;
  if (u.fidget) u.fidgetAge = (u.fidgetAge || 0) + dt;

  // look: follow camera with limits, plus idle glance
  const bodyYaw = g.rotation.y;
  let wantLookY = clamp(angDiff(env.yaw ?? bodyYaw, bodyYaw), -0.85, 0.85);
  let wantLookX = clamp(-(env.pitch ?? 0.2) * 0.45, -0.35, 0.4);
  if (spd < 0.25 && u.fidget === 2) wantLookY += Math.sin(u.fidgetAge * 2.2) * 0.55;
  if (crouch) { wantLookX -= 0.12; wantLookY *= 0.7; }
  u.lookYaw = damp(u.lookYaw, wantLookY, 6, dt);
  u.lookPitch = damp(u.lookPitch, wantLookX, 6, dt);

  // turn lean
  const turn = env.turn ?? 0;
  u.turn = damp(u.turn, turn, 8, dt);

  const breath = Math.sin(t * (crouch ? 1.6 : 2.05)) * (spd < 0.3 ? 0.012 : 0.006);
  let hipY = crouch ? 0.5 : 0.84;
  hipY += breath;
  hipY -= landK * 0.16;
  hipY += Math.abs(Math.sin(ph)) * (crouch ? 0.025 : lerp(0.02, 0.055, runW)) * moveW;
  if (air) hipY += 0.02;
  u.hip.position.y = spr(u.springs, 'hipY', hipY, dt, 16, 0.78);
  const squash = 1 - landK * 0.12 + (air && P.vy > 1 ? 0.04 : 0);
  u.squash = damp(u.squash, squash, 14, dt);
  g.scale.set(1 / Math.sqrt(u.squash), u.squash, 1 / Math.sqrt(u.squash));

  // torso / spine attitude
  let torX = crouch ? 0.48 : lerp(0.04, 0.18, walkW) + runW * 0.28;
  let torY = -s * (crouch ? 0.08 : lerp(0.1, 0.18, runW)) * moveW;
  let torZ = clamp(-u.turn * 0.55, -0.28, 0.28) * moveW;
  if (air) { torX = P.vy > 0 ? 0.18 : -0.06; torY = 0; }
  if (grap) { torX = -0.12; torY = 0; }
  if (u.fidget === 1) torZ += Math.sin(u.fidgetAge * 3) * 0.06; // weight shift
  if (u.fidget === 4) torY += 0.18 * Math.sin(clamp(u.fidgetAge / 0.9, 0, 1) * Math.PI); // glance back
  u.spine.rotation.x = spr(u.springs, 'spX', torX * 0.45, dt, 12);
  u.torso.rotation.x = spr(u.springs, 'toX', torX * 0.55, dt, 12);
  u.torso.rotation.y = spr(u.springs, 'toY', torY, dt, 11);
  u.torso.rotation.z = spr(u.springs, 'toZ', torZ, dt, 10);
  u.hip.rotation.y = spr(u.springs, 'hpY', s * 0.12 * moveW * (crouch ? 0.5 : 1), dt, 12);
  u.hip.rotation.z = spr(u.springs, 'hpZ', -torZ * 0.35, dt, 10);

  // head
  let hdY = u.lookYaw, hdX = u.lookPitch + (crouch ? -0.18 : -torX * 0.25);
  if (u.fidget === 3) { hdX += 0.15; hdY += 0.25; } // check sword
  u.head.rotation.y = spr(u.springs, 'hdY', hdY, dt, 9, 0.85);
  u.head.rotation.x = spr(u.springs, 'hdX', hdX, dt, 9, 0.85);
  u.head.rotation.z = spr(u.springs, 'hdZ', -torZ * 0.4, dt, 8);
  u.neck.rotation.y = u.head.rotation.y * 0.35;

  // eyes + blink
  const blink = u.blink > 0 ? 1 : 0;
  u.eyes.forEach((e, i) => {
    e.lid.scale.y = damp(e.lid.scale.y, blink ? 0.12 : 0.7, 28, dt);
    e.iris.position.x = u.lookYaw * 0.018;
    e.iris.position.y = -u.lookPitch * 0.012;
    e.pupil.position.x = e.iris.position.x; e.pupil.position.y = e.iris.position.y;
    e.brow.rotation.z = (i ? -1 : 1) * (0.18 + (crouch ? 0.12 : 0) + runW * 0.08);
  });

  // arms — blended walk/run/sneak/air/grapple
  let aLx, aRx, eL, eR, azL, azR, hLy = 0, hRy = 0;
  if (grap) {
    aLx = -2.55; aRx = -2.95; eL = -0.25; eR = -0.08; azL = -0.18; azR = 0.12;
  } else if (air) {
    const up = P.vy > 0;
    aLx = up ? -2.1 : -1.15; aRx = up ? -0.7 : -1.45;
    eL = -0.7; eR = -0.85; azL = -0.55; azR = 0.55;
  } else if (crouch) {
    aLx = -0.7 - s * 0.28 * moveW; aRx = -0.95 + s * 0.28 * moveW;
    eL = -1.35; eR = -1.5; azL = -0.22; azR = 0.28;
  } else {
    const swing = lerp(0.55, 0.95, runW) * moveW;
    aLx = -s * swing; aRx = s * swing;
    eL = -0.35 - Math.max(0, s) * 0.45 * moveW - runW * 0.25;
    eR = -0.35 - Math.max(0, -s) * 0.45 * moveW - runW * 0.25;
    azL = -0.12 - runW * 0.18; azR = 0.12 + runW * 0.18;
    if (spd < 0.2) {
      aLx = -0.12; aRx = -0.22; eL = -0.45; eR = -0.7; azL = -0.18; azR = 0.32;
      if (u.fidget === 3) { aRx = -1.1; eR = -1.4; hRy = 0.3; } // adjust sword
      if (u.fidget === 1) { aLx += 0.08; }
    }
  }

  // action overlays with anticipation / follow-through
  let tw = u.torso.rotation.y;
  if (u.act) {
    u.actT += dt; const k = u.actT / u.actDur;
    if (k >= 1) u.act = null;
    else if (u.act === 'strike') {
      const wind = k < 0.28, hit = k >= 0.28 && k < 0.55;
      aRx = wind ? -3.15 : hit ? 0.85 : 0.2;
      eR = wind ? -0.7 : -0.12; azR = wind ? 0.4 : 0.15;
      aLx = wind ? -0.4 : -0.9; eL = -1.1;
      tw = wind ? -0.55 : hit ? 0.7 : 0.15;
      torX = 0.4; hipY = 0.62;
      u.torso.rotation.y = spr(u.springs, 'toY', tw, dt, 18);
    } else if (u.act === 'throw') {
      const wind = k < 0.32;
      aRx = wind ? -2.95 : -0.7; eR = wind ? -1.5 : -0.1;
      tw = wind ? -0.55 : 0.45;
      u.torso.rotation.y = spr(u.springs, 'toY', tw, dt, 16);
    } else if (u.act === 'slash') {
      const wind = k < 0.3;
      aRx = wind ? -2.5 : 0.5; eR = -0.25; azR = wind ? 0.95 : 0.15;
      tw = wind ? -0.7 : 0.75;
      u.torso.rotation.y = spr(u.springs, 'toY', tw, dt, 16);
    }
  }

  u.armL.rotation.x = spr(u.springs, 'aLx', aLx, dt, 13);
  u.armR.rotation.x = spr(u.springs, 'aRx', aRx, dt, 13);
  u.elL.rotation.x = spr(u.springs, 'eL', eL, dt, 14);
  u.elR.rotation.x = spr(u.springs, 'eR', eR, dt, 14);
  u.armL.rotation.z = spr(u.springs, 'azL', azL, dt, 12);
  u.armR.rotation.z = spr(u.springs, 'azR', azR, dt, 12);
  u.handL.rotation.x = spr(u.springs, 'hL', hLy, dt, 10);
  u.handR.rotation.x = spr(u.springs, 'hR', hRy, dt, 10);

  // feet: plant in world during stance, swing with arc
  g.updateMatrixWorld(true);
  const hipW = new THREE.Vector3(); u.hip.getWorldPosition(hipW);
  const fwd = new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
  const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const groundY = P.pos.y;

  function footTarget(side, phaseOff) {
    const plant = side < 0 ? u.plantL : u.plantR;
    const localPh = ((ph / Math.PI) + phaseOff) % 2; // 0..2
    const stance = localPh < 1;
    const rest = hipW.clone().addScaledVector(right, side * 0.13).addScaledVector(fwd, crouch ? 0.04 : 0.02);
    rest.y = groundY + 0.04;
    if (!P.ground || grap || spd < 0.18) {
      plant.lerp(rest, 1 - Math.exp(-dt * 10));
      if (air) {
        const tuck = P.vy > 0 ? 0.22 : 0.08;
        rest.addScaledVector(fwd, side < 0 ? -tuck : tuck * 0.4);
        rest.y += P.vy > 0 ? 0.18 : 0.06;
      }
      return rest;
    }
    if (stance) {
      if ((side < 0 ? u.swingL : u.swingR) > 0.5) {
        plant.copy(rest).addScaledVector(fwd, stride * 0.42);
        plant.y = groundY + 0.04;
      }
      if (side < 0) u.swingL = 0; else u.swingR = 0;
      const locked = plant.clone(); locked.y = groundY + 0.04;
      return locked;
    }
    if (side < 0) u.swingL = 1; else u.swingR = 1;
    const uSw = localPh - 1;
    const start = plant.clone();
    const end = rest.clone().addScaledVector(fwd, stride * 0.5);
    const p = start.lerp(end, uSw * uSw * (3 - 2 * uSw));
    p.y = groundY + 0.04 + Math.sin(uSw * Math.PI) * (crouch ? 0.08 : lerp(0.12, 0.2, runW));
    return p;
  }

  if (!u.planted) {
    u.plantL.copy(hipW).addScaledVector(right, -0.13); u.plantL.y = groundY + 0.04;
    u.plantR.copy(hipW).addScaledVector(right, 0.13); u.plantR.y = groundY + 0.04;
    u.planted = true;
  }

  const tL = footTarget(-1, 0), tR = footTarget(1, 1);
  const poleL = hipW.clone().addScaledVector(fwd, 0.6).addScaledVector(right, -0.2); poleL.y += 0.1;
  const poleR = hipW.clone().addScaledVector(fwd, 0.6).addScaledVector(right, 0.2); poleR.y += 0.1;
  twoBoneIK(u.legL, u.knL, tL, u.L1, u.L2, poleL);
  twoBoneIK(u.legR, u.knR, tR, u.L1, u.L2, poleR);
  u.ankL.rotation.x = spr(u.springs, 'ankL', P.ground ? 0.08 : -0.25, dt, 12);
  u.ankR.rotation.x = spr(u.springs, 'ankR', P.ground ? 0.08 : -0.2, dt, 12);

  // footsteps from phase
  const st = Math.floor(ph / Math.PI);
  if (st !== u.lastStep && P.ground && !grap && spd > 0.4) {
    u.lastStep = st; env.stepFx?.(P.pos.x, P.pos.y, P.pos.z, crouch ? 2 : 4);
  }

  // flip
  if (u.flipT != null) {
    u.flipT += dt; const k = Math.min(1, u.flipT / 0.58);
    const ease = k < 0.15 ? (k / 0.15) * 0.08 : 0.08 + (1 - Math.pow(1 - (k - 0.15) / 0.85, 2.4)) * 0.92;
    u.hip.rotation.x = ease * Math.PI * 2;
    u.torso.rotation.x = Math.sin(k * Math.PI) * 0.45;
    if (k >= 1 || (P.ground && u.flipT > 0.12)) { u.flipT = null; u.hip.rotation.x = 0; }
  } else u.hip.rotation.x = spr(u.springs, 'hpX', landK * 0.18, dt, 14);

  // sword lag
  const swordLag = -u.speed * 0.03 - u.turn * 0.15 + Math.sin(t * 3) * 0.02;
  u.sword.rotation.x = spr(u.springs, 'swX', swordLag, dt, 8, 0.7);
  u.sword.rotation.z = spr(u.springs, 'swZ', 0.62 + u.turn * 0.08, dt, 8, 0.7);

  // sash + headband tails (springy follow)
  const wind = 0.35 + spd * 0.12 + (air ? 0.4 : 0);
  u.sashTails.forEach((tail, i) => {
    tail.rotation.x = spr(u.springs, 'saX' + i, 0.35 + wind * 0.4 + Math.sin(t * 6 + i) * 0.12, dt, 7, 0.55);
    tail.rotation.z = spr(u.springs, 'saZ' + i, (i - 1) * 0.12 + u.turn * 0.4 + Math.sin(t * 5 + i * 1.7) * 0.1, dt, 7, 0.55);
  });
  u.bandTails.forEach((tail, i) => {
    tail.rotation.x = spr(u.springs, 'btX' + i, 0.55 + wind * 0.55 + Math.sin(t * 7 + i) * 0.16, dt, 6.5, 0.5);
    tail.rotation.z = spr(u.springs, 'btZ' + i, (i ? 0.18 : -0.18) + u.turn * 0.5 + Math.cos(t * 6.2 + i) * 0.12, dt, 6.5, 0.5);
  });

  // scarf cloth with inertia
  const arr = u.scarf.geometry.attributes.position.array, b = u.scarf.userData.base;
  const sv = u.scarfVel;
  for (let i = 0; i < arr.length; i += 3) {
    const k = (0.82 - b[i + 1]) / 1.65;
    const lift = 0.7 + runW * 0.7 + walkW * 0.35 + (air ? 0.4 : 0) + Math.sin(t * 3.1 - k * 4) * 0.08;
    const L = k * 1.65, ang = lift * (1 - 0.32 * k);
    const tx = b[i] + L * 0.38 * Math.sin(k * 1.7) + Math.sin(t * 8 - k * 6) * 0.14 * k * (0.45 + spd * 0.08) + u.turn * 0.2 * k;
    const ty = -L * Math.cos(ang) + Math.sin(t * 10 - k * 9) * 0.05 * k * (0.4 + runW);
    const tz = -L * Math.sin(ang) - spd * 0.03 * k;
    sv[i] += (tx - arr[i]) * 22 * dt; sv[i + 1] += (ty - arr[i + 1]) * 22 * dt; sv[i + 2] += (tz - arr[i + 2]) * 22 * dt;
    sv[i] *= 0.82; sv[i + 1] *= 0.82; sv[i + 2] *= 0.82;
    arr[i] = clamp(arr[i] + sv[i], b[i] - 0.55, b[i] + 0.55);
    arr[i + 1] = clamp(arr[i + 1] + sv[i + 1], -1.85, 0.2);
    arr[i + 2] = clamp(arr[i + 2] + sv[i + 2], -1.9, 0.15);
  }
  u.scarf.geometry.attributes.position.needsUpdate = true;
  u.scarf.geometry.computeVertexNormals();
}
