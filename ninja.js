// Moonlit Shadow — original procedural ninja rig, cloth, and blended motion.
// No third-party character assets. Built for the existing capsule-scale gameplay.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const smooth = (t) => t * t * (3 - 2 * t);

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

function chain(parent, mat, segs, w, h, z) {
  const bones = [];
  let p = parent;
  for (let i = 0; i < segs; i++) {
    const b = new THREE.Group();
    b.position.set(0, i ? -h : 0, i ? 0 : z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * (1 - i * 0.12), h, 0.016), mat);
    m.position.y = -h * 0.5; b.add(m); p.add(b); bones.push(b); p = b;
  }
  return bones;
}

export function createNinja(ctx) {
  const { T, rimify, inkHull, RAMP, RAMP2, skinM } = ctx;
  const NRIM = new THREE.Color(0.26, 0.38, 0.92);
  const dark = rimify(T(0x2c3c5c), NRIM, 2.18);
  const dark2 = rimify(T(0x1c2944), NRIM, 2.26);
  const cloth = rimify(T(0x3d5278), NRIM, 2.08);
  const wrap = rimify(T(0x5c6e92), NRIM, 2.02);
  const wrap2 = rimify(T(0x7082a6), NRIM, 1.96);
  const tabi = rimify(T(0x080b12), NRIM, 3.2);
  const glove = rimify(T(0x0b0e16), NRIM, 3.2);
  const red = rimify(T(0xe0283a, { emissive: 0x5a0a14 }), new THREE.Color(1.05, 0.32, 0.3), 2.1);
  const gold = T(0xc9a24a);
  const steel = T(0x2a2c38);
  const eyeW = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.86, 0.84, 0.76) });
  const irisM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.28, 0.72) });
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x03040a });
  const glintM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.16, 1.04) });
  const socketM = new THREE.MeshBasicMaterial({ color: 0x1a1420 });
  const lidM = rimify(T(0x161a30), NRIM, 2.8);
  const lashM = new THREE.MeshBasicMaterial({ color: 0x0a0c16 });

  const g = new THREE.Group();
  const hip = new THREE.Group(); hip.position.y = 0.9; g.add(hip);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), dark2);
  pelvis.scale.set(1.18, 0.7, 0.9); pelvis.position.y = 0.02; hip.add(pelvis);

  const spine = new THREE.Group(); spine.position.y = 0.08; hip.add(spine);
  const torso = new THREE.Group(); torso.position.y = 0.16; spine.add(torso);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.198, 0.34, 8, 16), cloth);
  chest.position.y = 0.21; chest.scale.set(1.08, 1.02, 0.7); torso.add(chest);
  const giFold = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.028), dark);
  giFold.position.set(-0.04, 0.16, 0.162); giFold.rotation.z = -0.18; torso.add(giFold);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.176, 14, 10), dark);
  belly.scale.set(1.02, 0.68, 0.72); belly.position.y = 0.02; spine.add(belly);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.48, 0.024), dark2);
  strap.position.set(0.028, 0.2, 0.168); strap.rotation.z = 0.62; torso.add(strap);

  const hems = [];
  [-1, 1].forEach(s => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.34, 0.02), cloth);
    panel.position.set(s * 0.078, 0.16, 0.152); panel.rotation.y = s * 0.38; panel.rotation.z = s * 0.1; torso.add(panel);
    const hem = new THREE.Group(); hem.position.set(s * 0.12, -0.02, 0.14);
    const hm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.04), dark);
    hm.position.y = -0.1; hem.add(hm); spine.add(hem); hems.push(hem);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.034), dark2);
    back.position.set(s * 0.09, 0.12, -0.15); back.rotation.y = s * -0.16; torso.add(back);
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.028, 6, 16, Math.PI), dark2);
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.4, 0.03); torso.add(collar);
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0.9, 1.15), dark2);
  cowl.scale.set(1.12, 0.7, 1.02); cowl.position.set(0, 0.4, -0.02); torso.add(cowl);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.026, 8, 24), red);
  belt.rotation.x = Math.PI / 2; belt.position.y = 0.1; belt.scale.set(1.06, 0.8, 1); spine.add(belt);
  const beltFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.046, 0.03), red);
  beltFront.position.set(0.01, 0.1, 0.205); spine.add(beltFront);
  const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), red);
  sashKnot.position.set(0.02, 0.1, -0.22); spine.add(sashKnot);

  const sashTails = [];
  for (let i = 0; i < 3; i++) {
    const root = new THREE.Group(); root.position.set((i - 1) * 0.055, 0.08, -0.23);
    spine.add(root); sashTails.push(chain(root, red, 2, 0.046, 0.15, 0));
  }

  function makeArm(side) {
    const root = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 6, 12), cloth);
    upper.position.y = -0.12; root.add(upper);
    const wrapU = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.078, 10), wrap);
    wrapU.position.y = -0.2; root.add(wrapU);
    const elbow = new THREE.Group(); elbow.position.y = -0.26; root.add(elbow);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.18, 6, 12), cloth);
    lower.position.y = -0.12; elbow.add(lower);
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.032, 10), wrap);
      w.position.y = -0.07 - i * 0.07; elbow.add(w); w.userData.noHull = true;
    }
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.046, 0.04, 10), wrap2);
    cuff.position.y = -0.22; elbow.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -0.28; elbow.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), glove);
    palm.scale.set(1.12, 0.92, 0.86); palm.position.set(0, -0.02, 0.006); hand.add(palm);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), glove);
    fist.scale.set(1.22, 0.68, 0.96); fist.position.set(0, -0.046, 0.012); hand.add(fist);
    const knuckleBar = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), wrap2);
    knuckleBar.scale.set(1.36, 0.38, 0.64); knuckleBar.position.set(0, -0.066, 0.018); hand.add(knuckleBar);
    for (let i = 0; i < 4; i++) {
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), wrap2);
      kn.scale.set(1.08, 0.78, 0.92);
      kn.position.set((i - 1.5) * 0.02, -0.078, 0.022);
      hand.add(kn); kn.userData.noHull = true;
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 4, 6), glove);
    thumb.position.set(side * 0.036, -0.028, 0.03); thumb.rotation.z = side * 0.95; thumb.rotation.x = 1.12; hand.add(thumb);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group();
      f.position.set((i - 1.5) * 0.018, -0.068, 0.01);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.018, 3, 6), glove);
      m.position.y = -0.011; f.add(m);
      const tip = new THREE.Group(); tip.position.y = -0.026; f.add(tip);
      const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.014, 3, 6), glove);
      tm.position.y = -0.009; tip.add(tm);
      f.rotation.x = 1.42; f.rotation.z = (i - 1.5) * 0.03; hand.add(f); fingers.push({ f, tip });
    }
    root.userData = { j: elbow, hand, up: upper, lo: lower, fingers, thumb };
    return root;
  }
  const shL = new THREE.Group(); shL.position.set(-0.29, 0.35, 0.01); torso.add(shL);
  const shR = new THREE.Group(); shR.position.set(0.29, 0.35, 0.01); torso.add(shR);
  [[shL, -1], [shR, 1]].forEach(([sh, s]) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), dark2);
    cap.scale.set(1.18, 0.58, 0.98); cap.position.set(s * -0.04, 0.016, 0); sh.add(cap);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.036, 0.1), wrap);
    pad.position.set(s * -0.04, 0.05, 0.01); pad.rotation.z = s * -0.18; sh.add(pad);
  });
  const armL = makeArm(-1), armR = makeArm(1); shL.add(armL); shR.add(armR);

  function makeLeg(side) {
    const root = new THREE.Group(); root.position.set(side * 0.125, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.3, 6, 12), dark2);
    thigh.position.y = -0.18; thigh.scale.set(1.08, 1, 1.02); root.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.4; root.add(knee);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 6, 12), dark);
    shin.position.y = -0.17; knee.add(shin);
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.038, 12), wrap);
      w.position.y = -0.07 - i * 0.09; knee.add(w); w.userData.noHull = true;
    }
    const ankle = new THREE.Group(); ankle.position.y = -0.38; knee.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.058, 0.24), tabi);
    foot.position.set(0, -0.016, 0.048); ankle.add(foot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.046, 0.078), tabi);
    toe.position.set(side * 0.024, -0.016, 0.178); ankle.add(toe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.016, 0.258), dark2);
    sole.position.set(0, -0.046, 0.048); ankle.add(sole);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.03), wrap);
    strap.position.set(0, 0.012, 0.02); ankle.add(strap); strap.userData.noHull = true;
    const tabiSplit = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.08), dark2);
    tabiSplit.position.set(side * 0.012, -0.01, 0.16); ankle.add(tabiSplit); tabiSplit.userData.noHull = true;
    root.userData = { j: knee, ankle, up: thigh, lo: shin, foot };
    return root;
  }
  const legL = makeLeg(-1), legR = makeLeg(1); hip.add(legL, legR);
  const hakama = [];
  const hakamaM = rimify(T(0x2a3c5c), NRIM, 2.16); hakamaM.side = THREE.DoubleSide;
  const hakamaPleat = rimify(T(0x1a2740), NRIM, 2.28); hakamaPleat.side = THREE.DoubleSide;
  const hakamaIn = rimify(T(0x121a2c), NRIM, 2.4); hakamaIn.side = THREE.BackSide;
  function pleatedTube(rTop, rBot, h, pleats, amp, segs = 36, rings = 12) {
    const geo = new THREE.CylinderGeometry(1, 1, h, segs, rings, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = clamp((h * 0.5 - y) / h, 0, 1);
      const ang = Math.atan2(x, z);
      const r = lerp(rTop, rBot, smooth(t));
      const fold = 1 + amp * Math.cos(ang * pleats) * (0.22 + 0.78 * t);
      pos.setXYZ(i, Math.sin(ang) * r * fold * 1.1, y - Math.cos(ang * pleats) * 0.012 * t, Math.cos(ang) * r * fold * 0.92);
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    return geo;
  }
  function curvedApron(rTop, rBot, h, arc, pleats, amp) {
    const segs = Math.max(14, pleats * 4);
    const geo = new THREE.CylinderGeometry(1, 1, h, segs, 8, true, -arc * 0.5, arc);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = clamp((h * 0.5 - y) / h, 0, 1);
      const ang = Math.atan2(x, z);
      const r = lerp(rTop, rBot, smooth(t));
      const fold = 1 + amp * Math.cos(ang * pleats) * (0.28 + 0.72 * t);
      pos.setXYZ(i, Math.sin(ang) * r * fold, y, Math.cos(ang) * r * fold * 0.94);
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    return geo;
  }
  [-1, 1].forEach(s => {
    const h = new THREE.Group(); h.position.set(s * 0.09, 0.05, 0.006);
    const clothH = new THREE.Mesh(pleatedTube(0.09, 0.116, 0.54, 7, 0.14), hakamaM);
    clothH.position.y = -0.25; h.add(clothH);
    const inner = new THREE.Mesh(pleatedTube(0.074, 0.1, 0.52, 7, 0.08), hakamaIn);
    inner.position.y = -0.25; inner.userData.noHull = true; h.add(inner);
    hip.add(h); hakama.push(h);
  });
  const hakamaFront = new THREE.Mesh(curvedApron(0.188, 0.236, 0.3, 1.42, 5, 0.07), hakamaM);
  hakamaFront.position.set(0, -0.12, 0.012); hip.add(hakamaFront);
  const hakamaBack = new THREE.Mesh(curvedApron(0.176, 0.22, 0.26, 1.28, 5, 0.06), hakamaPleat);
  hakamaBack.position.set(0, -0.1, -0.008); hakamaBack.rotation.y = Math.PI; hip.add(hakamaBack);
  const koshi = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.218, 0.084, 24, 1, true), hakamaPleat);
  koshi.position.y = 0.044; hip.add(koshi);
  const koshiita = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.064, 0.024), hakamaPleat);
  koshiita.position.set(0, 0.018, -0.168); hip.add(koshiita);

  const neck = new THREE.Group(); neck.position.y = 0.45; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.16; neck.add(head);
  head.scale.setScalar(0.86);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.208, 22, 16), dark2);
  skull.scale.set(0.96, 1.06, 1.02); head.add(skull);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.224, 18, 12, 0, Math.PI * 2, 0, 0.92), dark2);
  hood.scale.set(0.98, 1.04, 1.04); hood.position.set(0, 0.02, -0.016); head.add(hood);
  const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.13, 8), dark2);
  hoodPeak.position.set(0, 0.2, -0.05); hoodPeak.rotation.x = -0.55; head.add(hoodPeak);
  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12, Math.PI * 1.12, Math.PI * 0.76, 0.62, 1.28), dark2);
  hoodBack.position.set(0, 0.008, -0.012); head.add(hoodBack);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), dark);
  jaw.scale.set(0.92, 0.7, 0.9); jaw.position.set(0, -0.082, 0.036); head.add(jaw);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.216, 20, 12, Math.PI * 0.5 - 1.22, 2.44, 1.52, 0.72), dark);
  mask.scale.set(0.98, 1.04, 1.04); head.add(mask);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.212, 20, 12, Math.PI * 0.5 - 1.02, 2.04, 1.22, 0.38), skinM);
  face.scale.set(0.96, 1.04, 1.02); head.add(face); face.userData.noHull = true;
  const maskFold = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.011, 5, 16, Math.PI * 0.78), dark2);
  maskFold.rotation.set(Math.PI / 2 + 0.22, 0, Math.PI * 0.11); maskFold.position.set(0, -0.062, 0.048); head.add(maskFold); maskFold.userData.noHull = true;
  const maskFold2 = maskFold.clone(); maskFold2.position.y = -0.098; maskFold2.scale.setScalar(0.9); head.add(maskFold2);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skinM);
  nose.scale.set(0.62, 0.8, 1.05); nose.position.set(0, -0.012, 0.2); head.add(nose); nose.userData.noHull = true;
  [-1, 1].forEach(s => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), skinM);
    ear.scale.set(0.42, 0.78, 0.5); ear.position.set(s * 0.19, -0.01, 0.01); head.add(ear); ear.userData.noHull = true;
  });
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 18, Math.PI * 1.15), dark);
  hoodRim.rotation.set(1.15, 0, Math.PI * 0.42); hoodRim.position.set(0, 0.02, 0.02); head.add(hoodRim);

  const eyes = [];
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.set(s * 0.058, 0.006, 0.202);
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), socketM);
    socket.scale.set(1.38, 0.7, 0.24); socket.position.z = -0.004; eg.add(socket); socket.userData.noHull = true;
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), eyeW);
    white.scale.set(1.58, 0.48, 0.3); eg.add(white); white.userData.noHull = true;
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), irisM);
    iris.position.z = 0.015; iris.scale.set(1.12, 1.18, 0.44); eg.add(iris); iris.userData.noHull = true;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0084, 8, 6), pupilM);
    pupil.position.z = 0.021; eg.add(pupil); pupil.userData.noHull = true;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 5), glintM);
    glint.position.set(0.006, 0.005, 0.025); eg.add(glint); glint.userData.noHull = true;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8, 0, Math.PI * 2, 0, 1.18), lidM);
    lid.scale.set(1.46, 0.42, 0.36); lid.position.y = 0.008; eg.add(lid);
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.01), lashM);
    lash.position.set(0, 0.014, 0.016); lash.rotation.z = s * -0.32; eg.add(lash); lash.userData.noHull = true;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.014), dark2);
    brow.position.set(s * 0.002, 0.032, 0.014); brow.rotation.z = s * -0.58; eg.add(brow);
    head.add(eg); eyes.push({ g: eg, iris, pupil, lid, brow, glint, lash });
  });

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.012, 7, 28), red);
  band.position.y = 0.07; band.rotation.x = Math.PI / 2 + 0.1; head.add(band); band.userData.noHull = true;
  const bandFront = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.034, 0.028), red);
  bandFront.position.set(0, 0.068, 0.188); bandFront.rotation.x = -0.18; head.add(bandFront); bandFront.userData.noHull = true;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), red);
  knot.position.set(0, 0.042, -0.214); head.add(knot);
  const bandTails = [];
  for (let i = 0; i < 2; i++) {
    const root = new THREE.Group(); root.position.set(i ? 0.038 : -0.038, 0.036, -0.228);
    head.add(root); bandTails.push(chain(root, red, 2, 0.04, 0.1, 0));
  }

  const sword = new THREE.Group();
  const saya = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.9, 0.052), steel);
  const kojiri = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.05, 0.058), gold); kojiri.position.y = -0.46;
  const wrapS = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.28, 10), red); wrapS.position.y = 0.56;
  const tsukaCap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.04, 10), gold); tsukaCap.position.y = 0.71;
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 14), gold); tsuba.position.y = 0.41;
  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.038), gold); habaki.position.y = 0.36;
  const sageo = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 5, 12), red); sageo.position.y = 0.18; sageo.rotation.x = Math.PI / 2;
  sword.add(saya, kojiri, wrapS, tsukaCap, tsuba, habaki, sageo); sword.position.set(0.07, 0.26, -0.28); sword.rotation.z = 0.58; torso.add(sword);
  saya.userData.noHull = true; kojiri.userData.noHull = true; tsuba.userData.noHull = true; habaki.userData.noHull = true;

  inkHull(g);

  const SEG = 16, SCARF_L = 0.82, SCARF_W = 0.22;
  const sg = new THREE.PlaneGeometry(SCARF_W, SCARF_L, 5, SEG);
  {
    const pos = sg.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = clamp((SCARF_L * 0.5 - pos.getY(i)) / SCARF_L, 0, 1);
      pos.setX(i, pos.getX(i) * (1 - k * 0.42));
      pos.setZ(i, pos.getZ(i) + Math.sin(k * Math.PI) * 0.022);
    }
    pos.needsUpdate = true; sg.computeVertexNormals();
  }
  const scarf = new THREE.Mesh(sg, new THREE.MeshToonMaterial({ color: 0xe02438, emissive: 0x3a0810, gradientMap: RAMP2, side: THREE.DoubleSide }));
  scarf.castShadow = true; scarf.frustumCulled = false;
  scarf.userData.base = sg.attributes.position.array.slice();
  scarf.userData.len = SCARF_L;
  torso.add(scarf); scarf.position.set(0, 0.46, -0.24);
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 16), red);
  scarfWrap.rotation.x = Math.PI / 2 + 0.18; scarfWrap.position.set(0, 0.42, -0.02); torso.add(scarfWrap);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });

  const L1 = 0.4, L2 = 0.38;
  const u = {
    dyn: 1, hip, spine, torso, body: chest, scarf, armL, armR, shL, shR, legL, legR, head, neck,
    elL: armL.userData.j, elR: armR.userData.j, knL: legL.userData.j, knR: legR.userData.j,
    ankL: legL.userData.ankle, ankR: legR.userData.ankle, handL: armL.userData.hand, handR: armR.userData.hand,
    finL: armL.userData.fingers, finR: armR.userData.fingers, thL: armL.userData.thumb, thR: armR.userData.thumb,
    sashTails, bandTails, hems, hakama, hakamaFront, hakamaBack, sword, eyes, L1, L2,
    springs: {}, phase: 0, idleT: 0, fidget: 0, fidgetT: 1.6, lookYaw: 0, lookPitch: 0, takeT: 0,
    plantL: new THREE.Vector3(), plantR: new THREE.Vector3(), swingL: 0, swingR: 0,
    planted: false, landT: 0, wasGround: true, airT: 0, lastStep: -1, blink: 0, blinkT: 1.8,
    scarfVel: new Float32Array(sg.attributes.position.count * 3),
    prevPos: new THREE.Vector3(), speed: 0, prevSpd: 0, turn: 0, squash: 1, stopT: 0, startT: 0, chestS: 1, accel: 0,
    scarfSpd: 0, lookSaccade: 0, saccadeT: 0.8, flipRecover: 0, flipFrom: 0, crouchW: 0, airW: 0, takeT: 0,
  };
  g.userData = u;
  return { group: g, animate: (dt, env) => animate(g, dt, env), reset: () => resetPose(g) };
}

function resetPose(g) {
  const u = g.userData;
  u.hip.rotation.set(0, 0, 0); u.hip.position.set(0, 0.9, 0); u.torso.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
  u.spine.rotation.set(0, 0, 0); u.shL.rotation.set(0, 0, 0); u.shR.rotation.set(0, 0, 0);
  u.flipT = null; u.act = null; u.planted = false; u.landT = 0; u.takeT = 0; u.flipRecover = 0; u.flipFrom = 0; u.crouchW = 0; u.airW = 0;
  u.springs = {}; u.phase = 0; u.speed = 0; u.prevSpd = 0; u.stopT = 0; u.startT = 0; u.accel = 0; u.scarfSpd = 0;
}

function animate(g, dt, env) {
  const u = g.userData, P = env.P, t = env.t;
  dt = Math.min(dt, 0.05);
  const dx = P.pos.x - u.prevPos.x, dz = P.pos.z - u.prevPos.z;
  const dist = Math.hypot(dx, dz);
  const posSpd = dist / Math.max(dt, 1e-3);
  const velSpd = Math.hypot(P.vx || 0, P.vz || 0);
  const inst = P.ground && !P.grap && !P.hook && !P.ledge && !P.mantle ? velSpd : Math.min(posSpd, 9);
  u.prevPos.copy(P.pos);
  u.speed = damp(u.speed, Math.min(inst, 9), 14, dt);
  u.scarfSpd = damp(u.scarfSpd, u.speed, 5.4, dt);
  const spd = u.speed;
  u.accel = damp(u.accel, (spd - u.prevSpd) / Math.max(dt, 1e-3), 8, dt);
  if (u.prevSpd < 0.7 && spd > 1.6 && P.ground) u.startT = 0.28;
  if (u.prevSpd > 2.2 && spd < 1.1 && P.ground) u.stopT = 0.38;
  u.prevSpd = spd;
  if (u.startT > 0) u.startT -= dt;
  if (u.stopT > 0) u.stopT -= dt;
  const crouch = !!P.crouch, air = !P.ground && !P.grap && !P.hook && !P.ledge && !P.mantle, grap = !!(P.grap || P.hook || P.ledge || P.mantle);
  u.crouchW = damp(u.crouchW, crouch && P.ground && !grap ? 1 : 0, crouch ? 13.5 : 11.2, dt);
  const crouchW = u.crouchW;
  const runW = clamp((spd - 3.2) / 2.8, 0, 1);
  const walkW = clamp(spd / 3.0, 0, 1) * (1 - runW);
  const moveW = clamp(spd / 0.9, 0, 1);
  const idleW = (crouchW < 0.22 && P.ground && !grap && !air && !u.act) ? (1 - smooth(clamp(spd / 0.78, 0, 1))) * (1 - crouchW) : 0;

  const stride = lerp(lerp(0.72, 0.94, walkW), 1.42, runW) * lerp(1, 0.7, crouchW);
  const duty = lerp(lerp(0.96, 0.74, walkW), 0.55, runW);
  const dutyC = clamp(lerp(duty, 0.84, crouchW), 0.5, 0.98);
  const gaitDist = P.ground && !grap ? Math.max(dist, spd * dt) : dist;
  if (P.ground && !grap && spd > 0.16) u.phase += gaitDist / stride * Math.PI;
  else if (!P.ground) u.phase += dt * 7;
  const ph = u.phase;
  const s = Math.sin(ph);

  if (P.ground && !u.wasGround && u.airT > 0.1) { u.landT = 0.46; env.stepFx?.(P.pos.x, P.pos.y, P.pos.z, 18); }
  if (!P.ground && u.wasGround) u.takeT = 0.14;
  if (u.takeT > 0) u.takeT -= dt;
  u.airT = P.ground ? 0 : u.airT + dt; u.wasGround = P.ground;
  if (u.landT > 0) u.landT -= dt;
  const landK = u.landT > 0 ? Math.sin((1 - u.landT / 0.46) * Math.PI) : 0;
  const takeK = u.takeT > 0 ? Math.sin((u.takeT / 0.14) * Math.PI) : 0;
  const stopK = u.stopT > 0 ? Math.sin((u.stopT / 0.38) * Math.PI) : 0;
  const startK = u.startT > 0 ? Math.sin((u.startT / 0.28) * Math.PI) : 0;
  let flipping = u.flipT != null;
  let flipK = 0, flipTuck = 0, flipSpin = 0;
  if (flipping) {
    u.flipT += dt;
    flipK = Math.min(1, u.flipT / 0.58);
    const tuckIn = smooth(clamp(flipK / 0.07, 0, 1));
    const tuckOut = 1 - smooth(clamp((flipK - 0.78) / 0.2, 0, 1));
    flipTuck = tuckIn * tuckOut;
    flipSpin = flipK < 0.08 ? (flipK / 0.08) * 0.04 : 0.04 + (1 - Math.pow(1 - (flipK - 0.08) / 0.92, 1.42)) * 0.96;
    if (flipK >= 1 || (P.ground && u.flipT > 0.12)) {
      u.flipFrom = u.hip.rotation.x;
      u.flipRecover = 0.16;
      u.flipT = null; flipping = false; flipTuck = 0; flipSpin = 0;
    }
  }
  if (u.flipRecover > 0) u.flipRecover = Math.max(0, u.flipRecover - dt);
  u.airW = damp(u.airW, air && !flipping && u.flipRecover <= 0 ? 1 : 0, air ? 15.5 : 11.4, dt);
  const airW = u.airW;
  const rise = clamp((P.vy ?? 0) / 6.2, -1, 1);

  u.idleT += dt; u.blinkT -= dt;
  if (u.blinkT <= 0) { u.blink = 0.11; u.blinkT = 1.8 + Math.random() * 2.8; }
  if (u.blink > 0) u.blink -= dt;
  if (spd < 0.18 && P.ground && !u.act && crouchW < 0.28) {
    u.fidgetT -= dt;
    if (u.fidgetT <= 0) { u.fidget = 1 + ((Math.random() * 7) | 0); u.fidgetT = 2.0 + Math.random() * 2.6; u.fidgetAge = 0; }
  } else u.fidget = 0;
  if (u.fidget) u.fidgetAge = (u.fidgetAge || 0) + dt;
  u.saccadeT -= dt;
  if (u.saccadeT <= 0) { u.lookSaccade = (Math.random() - 0.5) * (spd < 0.2 ? 0.22 : 0.08); u.saccadeT = 0.45 + Math.random() * 1.1; }

  const bodyYaw = g.rotation.y;
  let wantLookY = clamp(angDiff(env.yaw ?? bodyYaw, bodyYaw), -0.95, 0.95) + u.lookSaccade;
  let wantLookX = clamp(-(env.pitch ?? 0.2) * 0.18, -0.16, 0.28);
  if (spd < 0.22 && u.fidget === 2) wantLookY += Math.sin(u.fidgetAge * 2.4) * 0.7;
  if (spd < 0.22 && u.fidget === 5) wantLookY += Math.sin(clamp(u.fidgetAge / 1.1, 0, 1) * Math.PI) * 0.85;
  if (spd < 0.22 && u.fidget === 6) { wantLookY += 0.55; wantLookX += 0.12; }
  if (crouchW > 0.04) { wantLookX -= 0.08 * crouchW; wantLookY *= lerp(1, 0.62, crouchW); wantLookY += Math.sin(t * 0.62) * 0.38 * crouchW; }
  if (spd < 0.18 && P.ground && !u.act && crouchW < 0.3) { wantLookX -= 0.04; wantLookY += Math.sin(t * 0.38) * 0.08; }
  if (runW > 0.25) wantLookX = lerp(wantLookX, 0.05, runW);
  if (walkW > 0.2) wantLookX = lerp(wantLookX, 0.02, walkW * 0.7);
  if (airW > 0.2) { wantLookX += rise > 0 ? -0.12 * airW : 0.16 * airW; }
  u.lookYaw = damp(u.lookYaw, wantLookY, 7, dt);
  u.lookPitch = damp(u.lookPitch, wantLookX, 7, dt);

  const turn = env.turn ?? 0;
  u.turn = damp(u.turn, turn, 9, dt);

  const breathAmt = lerp(spd < 0.28 ? 0.018 : 0.007, 0.022, crouchW);
  const breath = Math.sin(t * lerp(2.15, 1.55, crouchW)) * breathAmt;
  u.chestS = damp(u.chestS, 1 + breath * 1.6, 8, dt);
  u.body.scale.set(1.08 * u.chestS, 1.02, 0.7 * (2 - u.chestS));

  let hipY = lerp(lerp(0.782, 0.758, runW), 0.528, crouchW);
  hipY = lerp(hipY, 0.804, idleW);
  hipY += breath;
  hipY -= landK * 0.26;
  if (crouchW > 0.2 && P.ground) hipY += Math.sin(t * 1.35) * 0.008 * crouchW * (1 - moveW);
  hipY -= stopK * 0.08;
  hipY -= startK * 0.07;
  hipY -= takeK * 0.08;
  const contact = Math.pow(Math.abs(Math.cos(ph)), 1.35);
  hipY -= contact * lerp(lerp(0.012, 0.018, walkW), 0.032, runW) * moveW * (1 - idleW) * lerp(1, 0.55, crouchW);
  hipY += (1 - contact) * lerp(lerp(0.006, 0.01, walkW), 0.028, runW) * moveW * (1 - idleW) * lerp(1, 0.45, crouchW);
  if (idleW > 0.2 && P.ground) hipY += (Math.sin(t * 1.15) * 0.01 + Math.sin(t * 0.47) * 0.006) * idleW;
  if (airW > 0.001) hipY += (0.02 + Math.max(0, rise) * 0.06 - Math.max(0, -rise) * 0.04) * airW;
  if (flipping) hipY += 0.05;
  const squash = 1 - landK * 0.28 + (air && P.vy > 1 ? 0.06 : 0) - stopK * 0.05 - startK * 0.05;
  u.squash = damp(u.squash, squash, 14, dt);
  g.scale.set(1 / Math.sqrt(u.squash), u.squash, 1 / Math.sqrt(u.squash));

  let torX = lerp(lerp(0.04, 0.08, walkW) + runW * 0.16, 0.46, crouchW);
  torX = lerp(torX, 0.015, idleW);
  torX += stopK * 0.22;
  torX += startK * 0.2;
  torX += landK * 0.22;
  torX += takeK * 0.14;
  torX += clamp(u.accel * 0.016, -0.12, 0.16);
  let torY = -s * lerp(lerp(0.18, 0.46, runW), 0.1, crouchW) * moveW;
  let torZ = clamp(-u.turn * 0.96, -0.5, 0.5) * Math.max(moveW, 0.15);
  if (idleW > 0.2 && P.ground) {
    torZ += (0.14 + Math.sin(t * 0.55) * 0.1) * idleW;
    torY += Math.sin(t * 0.41) * 0.1 * idleW;
  }
  if (airW > 0.001) {
    torX = lerp(torX, rise > 0 ? 0.46 : 0.52, airW);
    torY = lerp(torY, rise * 0.1, airW);
    torZ = lerp(torZ, rise > 0 ? -0.12 : 0.08, airW);
  }
  if (grap) { torX = P.ledge || (P.hook && (P.hook.phase === 'swing' || P.hook.phase === 'mantle')) ? 0.22 : -0.18; torY = 0; }
  if (P.roll > 0) { const rk = 1 - P.roll / 0.56; torX = 0.35 + Math.sin(Math.min(1, rk) * Math.PI) * 0.55; }
  if (flipping) { torX = 0.42 + flipTuck * 0.38; torY = 0; }
  if (u.fidget === 1) torZ += Math.sin(u.fidgetAge * 2.6) * 0.14;
  if (u.fidget === 4) torY += 0.32 * Math.sin(clamp(u.fidgetAge / 0.85, 0, 1) * Math.PI);
  if (u.fidget === 6) torY += 0.18;

  let hdY = u.lookYaw, hdX = u.lookPitch + lerp(-torX * 0.28, -0.06, crouchW);
  hdX -= torX * 0.22 * runW * moveW;
  hdX -= Math.abs(Math.sin(ph)) * 0.012 * runW * moveW;
  hdX += startK * 0.12;
  hdX -= landK * 0.1;
  if (idleW > 0.35 && P.ground) { hdX += 0.04 * idleW; hdY += 0.06 * idleW; }
  if (u.fidget === 3) { hdX += 0.22; hdY += 0.42; }
  if (u.fidget === 2) hdY += Math.sin(u.fidgetAge * 2.4) * 0.14;
  if (u.fidget === 6) { hdY += 0.48; hdX += 0.1; }
  if (u.fidget === 7) { hdY -= 0.62; hdX += 0.08; }
  u.head.rotation.y = spr(u.springs, 'hdY', hdY, dt, 7.4, 0.68);
  u.head.rotation.x = spr(u.springs, 'hdX', hdX, dt, 7.4, 0.68);
  u.head.rotation.z = spr(u.springs, 'hdZ', -torZ * 0.62 + (idleW > 0.35 && P.ground ? -0.06 * idleW : 0), dt, 6.8, 0.7);
  u.neck.rotation.y = spr(u.springs, 'nkY', u.head.rotation.y * 0.46, dt, 8.5, 0.75);
  u.neck.rotation.x = spr(u.springs, 'nkX', u.head.rotation.x * 0.28, dt, 8.5, 0.75);

  const blink = u.blink > 0 ? 1 : 0;
  u.eyes.forEach((e, i) => {
    e.lid.scale.y = damp(e.lid.scale.y, blink ? 0.08 : lerp(runW > 0.4 ? 0.52 : 0.6, 0.4, crouchW), 30, dt);
    e.iris.position.x = u.lookYaw * 0.024;
    e.iris.position.y = -u.lookPitch * 0.016;
    e.pupil.position.x = e.iris.position.x; e.pupil.position.y = e.iris.position.y;
    e.glint.position.x = 0.012 + e.iris.position.x; e.glint.position.y = 0.012 + e.iris.position.y;
    e.brow.rotation.z = (i ? -1 : 1) * (0.3 + crouchW * 0.22 + runW * 0.14 + (u.act ? 0.12 : 0) + landK * 0.08);
    e.lash.position.y = blink ? 0.01 : 0.044;
  });

  let aLx, aRx, eL, eR, azL, azR, hLy = 0, hRy = 0, hLz = 0.08, hRz = -0.08, hyL = 0.18, hyR = -0.18;
  if (grap) {
    const phs = P.hook && P.hook.phase;
    if (phs === 'reach') { aLx = -0.35; aRx = 0.85; eL = -0.7; eR = -1.25; azL = -0.12; azR = 0.28; }
    else if (phs === 'twirl') { aLx = -0.4; aRx = -2.85; eL = -0.8; eR = -0.35; azL = -0.16; azR = 0.55 + Math.sin((P.hook.spin || 0)) * 0.35; }
    else if (phs === 'throw' || phs === 'catch' || phs === 'pull') { aLx = -0.55; aRx = -2.25; eL = -0.75; eR = -0.28; azL = -0.14; azR = 0.18; }
    else if (phs === 'mantle' || P.mantle) { aLx = -1.85; aRx = -2.05; eL = -0.7; eR = -0.62; azL = -0.18; azR = 0.16; hLy = 0.95; hRy = 0.42; }
    else { aLx = -2.7; aRx = -3.05; eL = -0.18; eR = -0.06; azL = -0.2; azR = 0.14; hLy = 0.55; hRy = 0.48; }
  } else if (P.roll > 0) {
    const tuck = Math.sin((1 - P.roll / 0.56) * Math.PI);
    aLx = -1.35 - tuck * 0.7; aRx = -1.3 - tuck * 0.7; eL = -1.2 - tuck * 0.5; eR = -1.16 - tuck * 0.5;
    azL = 0.2; azR = -0.2; hLy = 0.4 + tuck * 0.4; hRy = 0.38 + tuck * 0.4;
  } else {
    const swing = lerp(lerp(0.28, 0.48, walkW), 0.7, runW) * moveW;
    const sArm = Math.sin(ph - 0.38);
    aLx = -0.16 - sArm * swing - runW * 0.08; aRx = -0.14 + sArm * swing - runW * 0.06;
    eL = lerp(-0.92, -1.12, walkW) - Math.max(0, -sArm) * lerp(0.14, 0.36, runW) * moveW - runW * 0.22 + Math.max(0, sArm) * runW * 0.26;
    eR = lerp(-0.92, -1.12, walkW) - Math.max(0, sArm) * lerp(0.14, 0.36, runW) * moveW - runW * 0.22 + Math.max(0, -sArm) * runW * 0.26;
    azL = -0.12 - runW * 0.05; azR = 0.12 + runW * 0.05;
    hyL = 0.16; hyR = -0.16; hLy = 0.14 - sArm * 0.18 * moveW; hRy = 0.12 + sArm * 0.18 * moveW;
    if (idleW > 0.001) {
      let iLx = -0.46 + Math.sin(t * 1.15) * 0.035, iRx = -0.16 + Math.sin(t * 1.15 + 0.6) * 0.028;
      let ieL = -1.08, ieR = -0.78, iazL = 0.06, iazR = -0.2;
      let ihLy = 0.1, ihRy = 0.24, ihyL = 0.04, ihyR = -0.3, ihLz = 0.03, ihRz = -0.1;
      if (idleW > 0.7) {
        if (u.fidget === 3) { iRx = -0.58; ieR = -1.18; ihRy = 0.62; ihyR = -0.34; }
        if (u.fidget === 1) { iLx += 0.1; iRx -= 0.05; }
        if (u.fidget === 4) { iLx = -0.52; ieL = -1.08; iazL = 0.26; }
        if (u.fidget === 6) { iRx = -0.62; ieR = -1.22; ihRy = 0.52; }
        if (u.fidget === 7) { iRx = -0.7; ieR = -1.28; ihRy = 0.56; iazR = -0.22; }
      }
      aLx = lerp(aLx, iLx, idleW); aRx = lerp(aRx, iRx, idleW);
      eL = lerp(eL, ieL, idleW); eR = lerp(eR, ieR, idleW);
      azL = lerp(azL, iazL, idleW); azR = lerp(azR, iazR, idleW);
      hLy = lerp(hLy, ihLy, idleW); hRy = lerp(hRy, ihRy, idleW);
      hyL = lerp(hyL, ihyL, idleW); hyR = lerp(hyR, ihyR, idleW);
      hLz = lerp(hLz, ihLz, idleW); hRz = lerp(hRz, ihRz, idleW);
    }
    if (crouchW > 0.001) {
      const cLx = -0.42 - s * 0.05 * moveW, cRx = -0.5 + s * 0.04 * moveW;
      aLx = lerp(aLx, cLx, crouchW); aRx = lerp(aRx, cRx, crouchW);
      eL = lerp(eL, -1.58, crouchW); eR = lerp(eR, -1.66, crouchW);
      azL = lerp(azL, 0.22, crouchW); azR = lerp(azR, -0.26, crouchW);
      hLy = lerp(hLy, 0.12, crouchW); hRy = lerp(hRy, 0.16, crouchW);
      hyL = lerp(hyL, 0.1, crouchW); hyR = lerp(hyR, -0.14, crouchW);
    }
    if (airW > 0.001) {
      const up = Math.max(0, rise), dn = Math.max(0, -rise);
      aLx = lerp(aLx, lerp(-0.42, -0.18, up) - dn * 0.42, airW);
      aRx = lerp(aRx, lerp(-0.85, -1.92, up) - dn * 0.08, airW);
      eL = lerp(eL, lerp(-0.92, -0.62, up) - dn * 0.12, airW); eR = lerp(eR, lerp(-0.78, -0.32, up) - dn * 0.08, airW);
      azL = lerp(azL, lerp(-0.16, -0.38, up) - dn * 0.12, airW); azR = lerp(azR, lerp(0.18, 0.42, up) + dn * 0.1, airW);
      hLy = lerp(hLy, lerp(0.18, 0.1, up), airW); hRy = lerp(hRy, lerp(0.22, 0.08, up), airW);
    }
  }
  if (flipping) {
    aLx = -1.42 - flipTuck * 0.92; aRx = -1.38 - flipTuck * 0.92;
    eL = -1.18 - flipTuck * 0.78; eR = -1.14 - flipTuck * 0.78;
    azL = 0.22 + flipTuck * 0.12; azR = -0.22 - flipTuck * 0.12;
    hLy = 0.36 + flipTuck * 0.34; hRy = 0.34 + flipTuck * 0.34; hyL = 0.18; hyR = -0.16;
  }
  aLx -= startK * 0.28; aRx -= startK * 0.22;
  aLx += stopK * 0.18; aRx += stopK * 0.14;
  aLx -= landK * 0.1; aRx -= landK * 0.08;
  eL -= landK * 0.22; eR -= landK * 0.2;
  azL -= landK * 0.22; azR += landK * 0.22;

  let tw = torY;
  const bow = env.bow;
  if (bow && bow.aim > 0.05) {
    const draw = bow.draw || 0;
    aLx = -1.35 - draw * 0.15; eL = -0.15; azL = 0.55;
    aRx = -1.55 - draw * 0.85; eR = -0.35 - draw * 0.4; azR = -0.25;
    tw = -0.35 - draw * 0.2; torX = 0.08;
  }
  if (u.act) {
    u.actT += dt; const k = u.actT / u.actDur;
    if (k >= 1) u.act = null;
    else if (u.act === 'strike') {
      const wind = k < 0.26, hit = k >= 0.26 && k < 0.52;
      aRx = wind ? -3.25 : hit ? 0.95 : 0.15;
      eR = wind ? -0.75 : -0.1; azR = wind ? 0.45 : 0.12;
      aLx = wind ? -0.55 : -1.15; eL = -1.35;
      tw = wind ? -0.62 : hit ? 0.78 : 0.12;
      torX = 0.42; hipY = 0.58;
    } else if (u.act === 'throw') {
      const wind = k < 0.3;
      aRx = wind ? -3.05 : -0.55; eR = wind ? -1.55 : -0.08;
      tw = wind ? -0.6 : 0.5;
    } else if (u.act === 'slash') {
      const wind = k < 0.28;
      aRx = wind ? -2.6 : 0.62; eR = -0.22; azR = wind ? 1.0 : 0.12;
      tw = wind ? -0.75 : 0.82;
    }
  }

  u.hip.position.y = spr(u.springs, 'hipY', hipY, dt, 16, 0.7);
  u.hip.position.x = spr(u.springs, 'hipX', s * lerp(0.018, 0.042, runW) * moveW * (1 - idleW) * lerp(1, 0.4, crouchW), dt, 14, 0.74);
  u.spine.rotation.x = spr(u.springs, 'spX', torX * 0.38, dt, 10.5, 0.78);
  u.spine.rotation.y = spr(u.springs, 'spY', torY * 0.42, dt, 8.4, 0.72);
  u.torso.rotation.x = spr(u.springs, 'toX', torX * 0.62, dt, 11.2, 0.72);
  u.torso.rotation.y = spr(u.springs, 'toY', tw, dt, u.act ? 18 : 9.4, 0.7);
  u.torso.rotation.z = spr(u.springs, 'toZ', torZ, dt, 10.4, 0.78);
  u.hip.rotation.y = spr(u.springs, 'hpY', s * lerp(0.28, 0.4, runW) * moveW * lerp(1, 0.55, crouchW), dt, 13, 0.8);
  u.hip.rotation.z = spr(u.springs, 'hpZ', -torZ * 0.5 + s * 0.07 * moveW * (1 - idleW) + (idleW > 0.35 && P.ground ? Math.sin(t * 0.55) * 0.045 * idleW : 0), dt, 9.5, 0.74);

  const shDrive = s * lerp(0.05, 0.2, runW) * moveW * (1 - idleW) * (1 - crouchW * 0.6);
  u.shL.rotation.x = spr(u.springs, 'shLx', aLx * 0.18 + torX * 0.1 - shDrive, dt, 9.2, 0.68);
  u.shR.rotation.x = spr(u.springs, 'shRx', aRx * 0.18 + torX * 0.1 + shDrive, dt, 9.2, 0.68);
  u.shL.rotation.z = spr(u.springs, 'shLz', azL * 0.32 - torZ * 0.2 - shDrive * 0.35, dt, 8.6, 0.7);
  u.shR.rotation.z = spr(u.springs, 'shRz', azR * 0.32 - torZ * 0.2 + shDrive * 0.35, dt, 8.6, 0.7);
  u.armL.rotation.x = spr(u.springs, 'aLx', aLx, dt, 14.2, 0.72);
  u.armR.rotation.x = spr(u.springs, 'aRx', aRx, dt, 14.2, 0.72);
  u.elL.rotation.x = spr(u.springs, 'eL', eL, dt, 11.2, 0.62);
  u.elR.rotation.x = spr(u.springs, 'eR', eR, dt, 11.2, 0.62);
  u.armL.rotation.z = spr(u.springs, 'azL', azL, dt, 11.2, 0.78);
  u.armR.rotation.z = spr(u.springs, 'azR', azR, dt, 11.2, 0.78);
  u.handL.rotation.x = spr(u.springs, 'hL', hLy, dt, 9.2, 0.68);
  u.handR.rotation.x = spr(u.springs, 'hR', hRy, dt, 9.2, 0.68);
  const curlL = flipping || grap ? 1.46 : lerp(lerp(runW > 0.35 ? 1.42 : u.act ? 1.4 : lerp(1.18, 1.44, idleW), 1.38, crouchW), 1.18, airW);
  const curlR = flipping || grap ? 1.48 : lerp(lerp(runW > 0.35 ? 1.44 : u.act ? 1.42 : lerp(1.2, 1.46, idleW), 1.4, crouchW), 1.16, airW);
  u.finL.forEach((fg, i) => {
    const c = 0.22 + curlL + i * 0.025;
    fg.f.rotation.x = damp(fg.f.rotation.x, c, 16, dt);
    fg.tip.rotation.x = damp(fg.tip.rotation.x, 0.72 + c * 0.88, 14, dt);
    fg.f.rotation.z = damp(fg.f.rotation.z, (i - 1.5) * 0.012, 12, dt);
  });
  u.finR.forEach((fg, i) => {
    const c = 0.22 + curlR + i * 0.025;
    fg.f.rotation.x = damp(fg.f.rotation.x, c, 16, dt);
    fg.tip.rotation.x = damp(fg.tip.rotation.x, 0.72 + c * 0.88, 14, dt);
    fg.f.rotation.z = damp(fg.f.rotation.z, (i - 1.5) * -0.012, 12, dt);
  });
  u.thL.rotation.z = damp(u.thL.rotation.z, -0.42 - curlL * 0.1, 13, dt);
  u.thR.rotation.z = damp(u.thR.rotation.z, 0.42 + curlR * 0.1, 13, dt);
  u.thL.rotation.x = damp(u.thL.rotation.x, 1.05 + curlL * 0.22, 13, dt);
  u.thR.rotation.x = damp(u.thR.rotation.x, 1.05 + curlR * 0.22, 13, dt);
  u.handL.rotation.z = spr(u.springs, 'hzL', lerp(lerp(hLz, -0.12, crouchW), -0.22, airW), dt, 9.4, 0.7);
  u.handR.rotation.z = spr(u.springs, 'hzR', lerp(lerp(hRz, 0.12, crouchW), 0.22, airW), dt, 9.4, 0.7);
  u.handL.rotation.y = spr(u.springs, 'hyL', hyL, dt, 9.2, 0.7);
  u.handR.rotation.y = spr(u.springs, 'hyR', hyR, dt, 9.2, 0.7);

  g.updateMatrixWorld(true);
  const hipW = new THREE.Vector3(); u.hip.getWorldPosition(hipW);
  const fwd = new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
  const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const groundY = P.pos.y;

  function footTarget(side, phaseOff) {
    const plant = side < 0 ? u.plantL : u.plantR;
    const localPh = ((ph / Math.PI) + phaseOff) % 2;
    const stance = localPh < dutyC;
    const rest = hipW.clone().addScaledVector(right, side * lerp(0.15, 0.175, crouchW)).addScaledVector(fwd, lerp(0.02, 0.05, crouchW));
    rest.y = groundY + 0.05;
    if (idleW > 0.45 && P.ground) rest.addScaledVector(fwd, (side < 0 ? 0.09 : -0.07) * idleW);
    if (crouchW > 0.4 && P.ground && spd < 0.18) rest.addScaledVector(fwd, (side < 0 ? 0.14 : -0.1) * crouchW);
    if (!P.ground || grap || idleW > 0.55 || flipping) {
      plant.lerp(rest, 1 - Math.exp(-dt * 12));
      if (flipping) {
        rest.copy(hipW);
        rest.addScaledVector(fwd, 0.16);
        rest.addScaledVector(right, side * 0.09);
        rest.y -= 0.18;
      } else if (air) {
        const rise = clamp(P.vy / 6.2, -1, 1);
        const up = Math.max(0, rise), dn = Math.max(0, -rise);
        const hang = 1 - Math.max(up, dn);
        rest.copy(hipW);
        rest.addScaledVector(right, side * lerp(0.11, 0.135, dn));
        if (side < 0) {
          rest.addScaledVector(fwd, lerp(lerp(-0.02, -0.08, up), 0.06, dn) - hang * 0.01);
          rest.y -= lerp(lerp(0.28, 0.16, up), 0.58, dn) + hang * 0.02;
        } else {
          rest.addScaledVector(fwd, lerp(lerp(0.12, 0.16, up), 0.18, dn) + hang * 0.02);
          rest.y -= lerp(lerp(0.24, 0.14, up), 0.54, dn) + hang * 0.03;
        }
      }
      return rest;
    }
    if (stance) {
      if ((side < 0 ? u.swingL : u.swingR) > 0.5) {
        plant.copy(rest).addScaledVector(fwd, stride * lerp(lerp(0.4, 0.46, runW), 0.28, crouchW));
        plant.y = groundY + 0.05;
      }
      if (side < 0) u.swingL = 0; else u.swingR = 0;
      if (spd < 0.18) plant.lerp(rest, 1 - Math.exp(-dt * 10));
      const locked = plant.clone(); locked.y = groundY + 0.05;
      return locked;
    }
    if (side < 0) u.swingL = 1; else u.swingR = 1;
    const uSw = (localPh - dutyC) / Math.max(0.001, 2 - dutyC);
    const start = plant.clone();
    const end = rest.clone().addScaledVector(fwd, stride * lerp(lerp(0.46, 0.6, runW), 0.3, crouchW));
    const p = start.lerp(end, smooth(uSw));
    const lift = Math.sin(uSw * Math.PI);
    const liftH = lerp(lerp(0.045, 0.07, walkW), 0.18, runW);
    p.y = groundY + 0.05 + lift * lerp(liftH, 0.026, crouchW);
    p.addScaledVector(fwd, lift * lerp(lerp(0.02, 0.04, walkW), 0.16, runW) * (1 - crouchW * 0.7));
    return p;
  }

  if (!u.planted) {
    u.plantL.copy(hipW).addScaledVector(right, -0.15).addScaledVector(fwd, 0.09); u.plantL.y = groundY + 0.05;
    u.plantR.copy(hipW).addScaledVector(right, 0.15).addScaledVector(fwd, -0.07); u.plantR.y = groundY + 0.05;
    u.planted = true;
  }

  if (flipping) {
    u.hip.rotation.x = flipSpin * Math.PI * 2;
    u.torso.rotation.x = 0.16 + flipTuck * 0.74;
    u.head.rotation.x = 0.18 + flipTuck * 0.42;
    u.armL.rotation.x = -1.55 - flipTuck * 0.92; u.armR.rotation.x = -1.5 - flipTuck * 0.92;
    u.elL.rotation.x = -1.28 - flipTuck * 0.78; u.elR.rotation.x = -1.24 - flipTuck * 0.78;
    u.armL.rotation.z = 0.26; u.armR.rotation.z = -0.26;
    g.updateMatrixWorld(true);
    u.hip.getWorldPosition(hipW);
    const hipPt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(u.hip.matrixWorld);
    const openL = hipPt(-0.12, -0.56, 0.08), openR = hipPt(0.12, -0.54, 0.1);
    const tuckL = hipPt(-0.07, 0.3, 0.28), tuckR = hipPt(0.07, 0.32, 0.3);
    const tL = openL.lerp(tuckL, flipTuck), tR = openR.lerp(tuckR, flipTuck);
    const poleL = hipPt(-0.1, 0.08, 0.56), poleR = hipPt(0.1, 0.08, 0.56);
    twoBoneIK(u.legL, u.knL, tL, u.L1, u.L2, poleL);
    twoBoneIK(u.legR, u.knR, tR, u.L1, u.L2, poleR);
    u.ankL.rotation.x = -0.5 - flipTuck * 0.32; u.ankR.rotation.x = -0.48 - flipTuck * 0.32;
    if (flipTuck > 0.18) {
      g.updateMatrixWorld(true);
      const knLW = new THREE.Vector3(), knRW = new THREE.Vector3();
      u.knL.getWorldPosition(knLW); u.knR.getWorldPosition(knRW);
      const handL = knLW.clone().addScaledVector(fwd, 0.05).addScaledVector(right, -0.035);
      const handR = knRW.clone().addScaledVector(fwd, 0.05).addScaledVector(right, 0.035);
      const shLW = new THREE.Vector3(), shRW = new THREE.Vector3();
      u.shL.getWorldPosition(shLW); u.shR.getWorldPosition(shRW);
      const poleAL = shLW.clone().addScaledVector(fwd, 0.32).addScaledVector(right, -0.2); poleAL.y -= 0.04;
      const poleAR = shRW.clone().addScaledVector(fwd, 0.32).addScaledVector(right, 0.2); poleAR.y -= 0.04;
      twoBoneIK(u.armL, u.elL, handL, 0.26, 0.28, poleAL);
      twoBoneIK(u.armR, u.elR, handR, 0.26, 0.28, poleAR);
    }
  } else {
    const tL = footTarget(-1, 0), tR = footTarget(1, 1);
    const maxReach = u.L1 + u.L2 - 0.03;
    const holdReach = (foot) => {
      const dy = hipW.y - foot.y;
      const maxH = Math.sqrt(Math.max(0.0025, maxReach * maxReach - dy * dy));
      const dx = foot.x - hipW.x, dz = foot.z - hipW.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > maxH) {
        const s = maxH / horiz;
        foot.x = hipW.x + dx * s;
        foot.z = hipW.z + dz * s;
      }
      if (dy > maxReach) foot.y = hipW.y - maxReach;
    };
    holdReach(tL); holdReach(tR);
    const poleFwd = lerp(lerp(0.7, 0.78, walkW), 0.92, runW);
    const poleL = hipW.clone().addScaledVector(fwd, lerp(poleFwd, 0.62, crouchW)).addScaledVector(right, lerp(-0.22, -0.28, crouchW)); poleL.y += lerp(lerp(0.02, 0.1, runW), -0.04, crouchW);
    const poleR = hipW.clone().addScaledVector(fwd, lerp(poleFwd, 0.62, crouchW)).addScaledVector(right, lerp(0.22, 0.28, crouchW)); poleR.y += lerp(lerp(0.02, 0.1, runW), -0.04, crouchW);
    if (airW > 0.001) {
      poleL.y += 0.28 * airW; poleR.y += 0.28 * airW;
      poleL.addScaledVector(fwd, 0.2 * airW); poleR.addScaledVector(fwd, 0.2 * airW);
    }
    twoBoneIK(u.legL, u.knL, tL, u.L1, u.L2, poleL);
    twoBoneIK(u.legR, u.knR, tR, u.L1, u.L2, poleR);
    const ankleWant = (side, phaseOff, swingFlag) => {
      if (!P.ground) return rise > 0 ? (side < 0 ? -0.42 : -0.5) : (side < 0 ? -0.18 : -0.22);
      if (crouchW > 0.45) return 0.03;
      const localPh = ((ph / Math.PI) + phaseOff) % 2;
      if (localPh < dutyC) {
        const uSt = localPh / Math.max(0.001, dutyC);
        const heel = (1 - smooth(clamp(uSt / 0.26, 0, 1))) * lerp(0.1, 0.24, runW);
        const toe = smooth(clamp((uSt - 0.58) / 0.42, 0, 1)) * lerp(0.14, 0.4, runW);
        return 0.03 + heel * moveW - toe * moveW;
      }
      const uSw = (localPh - dutyC) / Math.max(0.001, 2 - dutyC);
      const swingToe = lerp(-0.16, 0.1, smooth(uSw)) * lerp(0.75, 1.15, runW);
      return swingFlag > 0.5 ? swingToe : 0.04;
    };
    const plantAnkle = (ankle, pitch, yawOff) => {
      ankle.parent.updateMatrixWorld(true);
      const parentQ = new THREE.Quaternion();
      ankle.parent.getWorldQuaternion(parentQ);
      const worldQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, g.rotation.y + yawOff, 0, 'YXZ'));
      ankle.quaternion.copy(parentQ.invert().multiply(worldQ));
    };
    const pitchL = lerp(ankleWant(-1, 0, u.swingL), rise > 0 ? -0.42 : -0.18, airW);
    const pitchR = lerp(ankleWant(1, 1, u.swingR), rise > 0 ? -0.5 : -0.22, airW);
    if (P.ground && airW < 0.35) {
      plantAnkle(u.ankL, pitchL, lerp(-0.1, -0.05, crouchW));
      plantAnkle(u.ankR, pitchR, lerp(0.1, 0.05, crouchW));
    } else {
      u.ankL.rotation.x = spr(u.springs, 'ankL', pitchL, dt, 14);
      u.ankR.rotation.x = spr(u.springs, 'ankR', pitchR, dt, 14);
      u.ankL.rotation.y = spr(u.springs, 'ankLy', lerp(-0.12, -0.06, crouchW), dt, 10);
      u.ankR.rotation.y = spr(u.springs, 'ankRy', lerp(0.12, 0.06, crouchW), dt, 10);
    }
  }

  const st = Math.floor(ph / Math.PI);
  if (st !== u.lastStep && P.ground && !grap && spd > 0.35) {
    u.lastStep = st; env.stepFx?.(P.pos.x, P.pos.y, P.pos.z, crouch ? 2 : 5);
  }

  if (!flipping) {
    const hipWant = landK * 0.28 + stopK * 0.12 - startK * 0.08;
    if (u.flipRecover > 0) {
      const k = smooth(1 - u.flipRecover / 0.16);
      u.hip.rotation.x = lerp(u.flipFrom, hipWant, k);
    } else u.hip.rotation.x = spr(u.springs, 'hpX', hipWant, dt, 14);
  }

  const swordLag = flipping ? 0.08 : -u.scarfSpd * 0.05 - u.turn * 0.22 + Math.sin(t * 3.2) * 0.03;
  u.sword.rotation.x = spr(u.springs, 'swX', swordLag, dt, flipping ? 16 : 7.2, 0.62);
  u.sword.rotation.z = spr(u.springs, 'swZ', flipping ? 0.52 : 0.62 + u.turn * 0.12, dt, flipping ? 16 : 7.2, 0.62);

  const wind = 0.22 + Math.min(u.scarfSpd, 6.4) * 0.08 + (air ? 0.18 : 0) + runW * 0.12 + (flipping ? 0.16 : 0);
  u.sashTails.forEach((bones, i) => {
    bones.forEach((tail, j) => {
      tail.rotation.x = spr(u.springs, 'saX' + i + j, 0.1 + wind * (0.1 + j * 0.06) + Math.sin(t * 5.4 + i + j) * 0.08, dt, 8.4 - j, 0.68);
      tail.rotation.z = spr(u.springs, 'saZ' + i + j, (i - 1) * 0.08 + u.turn * (0.18 + j * 0.08) + Math.sin(t * 4.6 + i * 1.7 + j) * 0.08, dt, 8.4 - j, 0.68);
    });
  });
  u.bandTails.forEach((bones, i) => {
    bones.forEach((tail, j) => {
      tail.rotation.x = spr(u.springs, 'btX' + i + j, 0.16 + wind * (0.07 + j * 0.04) + Math.sin(t * 6.4 + i + j) * 0.07, dt, 9.4 - j * 0.4, 0.74);
      tail.rotation.z = spr(u.springs, 'btZ' + i + j, (i ? 0.1 : -0.1) + u.turn * (0.14 + j * 0.06) + Math.cos(t * 5.8 + i + j) * 0.06, dt, 9.4 - j * 0.4, 0.74);
    });
  });
  u.hems.forEach((hem, i) => {
    hem.rotation.x = spr(u.springs, 'hmX' + i, 0.12 + spd * 0.04 + Math.sin(t * 5 + i) * 0.06 + s * 0.08 * moveW, dt, 9, 0.7);
    hem.rotation.z = spr(u.springs, 'hmZ' + i, (i ? 0.08 : -0.08) + u.turn * 0.2, dt, 9, 0.7);
  });
  u.hakama.forEach((h, i) => {
    const leg = i ? u.legR : u.legL;
    const eul = new THREE.Euler().setFromQuaternion(leg.quaternion, 'XYZ');
    const follow = flipping ? 0.55 : lerp(0.16, 0.28, airW);
    const wantX = clamp(eul.x * follow + 0.04 + spd * 0.01 + Math.sin(t * 4.4 + i) * 0.024, -0.22, 0.34);
    const wantZ = clamp(eul.z * 0.24 + (i ? 0.03 : -0.03) + u.turn * 0.12, -0.18, 0.18);
    h.rotation.x = spr(u.springs, 'hkX' + i, wantX, dt, 7.8, 0.7);
    h.rotation.z = spr(u.springs, 'hkZ' + i, wantZ, dt, 7.6, 0.7);
  });
  u.hakamaFront.rotation.x = spr(u.springs, 'hkF', 0.05 + spd * 0.028 + airW * 0.12 + crouchW * 0.1, dt, 8.2, 0.7);
  u.hakamaBack.rotation.x = spr(u.springs, 'hkB', -0.03 - spd * 0.028 - airW * 0.08, dt, 8.2, 0.7);

  const arr = u.scarf.geometry.attributes.position.array, b = u.scarf.userData.base;
  const sv = u.scarfVel, SL = u.scarf.userData.len || 0.74;
  const lagSpd = u.scarfSpd;
  const lagRun = clamp((lagSpd - 3.2) / 2.8, 0, 1);
  const lagWalk = clamp(lagSpd / 3.0, 0, 1) * (1 - lagRun);
  const hang = 0.06 + lagWalk * 0.16 + lagRun * 0.58 + airW * 0.22 + (flipping ? 0.18 : 0);
  for (let i = 0; i < arr.length; i += 3) {
    const k = clamp((SL * 0.5 - b[i + 1]) / SL, 0, 1);
    const wave = Math.sin(t * 6.2 - k * 7.8);
    const curl = Math.sin(k * Math.PI) * (0.05 + lagRun * 0.07 + (air ? 0.04 : 0));
    const lift = hang + Math.sin(t * 2.2 - k * 3.1) * 0.035;
    const L = k * SL, ang = lift * (0.7 + 0.3 * k);
    const twist = Math.sin(k * 4.1 + t * 1.7) * 0.09 * k + wave * 0.08 * k * (0.42 + lagRun);
    const tx = b[i] + L * 0.14 * Math.sin(k * 2.2) + twist + u.turn * 0.2 * k;
    const ty = -L * Math.cos(ang) + wave * 0.04 * k * (0.5 + lagRun) - curl * 0.05;
    const tz = -L * Math.sin(ang) - lagSpd * 0.028 * k - lagRun * 0.08 * k - curl * 0.08;
    sv[i] += (tx - arr[i]) * 22 * dt; sv[i + 1] += (ty - arr[i + 1]) * 22 * dt; sv[i + 2] += (tz - arr[i + 2]) * 22 * dt;
    sv[i] *= 0.78; sv[i + 1] *= 0.78; sv[i + 2] *= 0.78;
    arr[i] = clamp(arr[i] + sv[i], b[i] - 0.38, b[i] + 0.38);
    arr[i + 1] = clamp(arr[i + 1] + sv[i + 1], -SL - 0.08, 0.12);
    arr[i + 2] = clamp(arr[i + 2] + sv[i + 2], -SL - 0.1, 0.12);
  }
  u.scarf.geometry.attributes.position.needsUpdate = true;
  u.scarf.geometry.computeVertexNormals();
}
