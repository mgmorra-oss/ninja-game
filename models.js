// Moonlit Shadow — layered costume, faces, and armor used when a rigged body is still loading.
// The playable ninja and armored guards swap to credited CC0 glTF bodies once those files arrive.
import * as THREE from 'three';

function mesh(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}

function addFace(parent, mats, y, z, scale = 1) {
  const face = new THREE.Group();
  face.position.set(0, y, 0);
  parent.add(face);
  const s = scale;
  const nose = mesh(new THREE.SphereGeometry(0.038 * s, 8, 6), mats.skin, 0, 0.1 * s, z + 0.02 * s);
  nose.scale.set(0.7, 0.95, 1.25);
  face.add(nose);
  face.add(mesh(new THREE.BoxGeometry(0.078 * s, 0.014 * s, 0.02 * s), mats.lip, 0, 0.02 * s, z + 0.02 * s));
  [-1, 1].forEach((side) => {
    const ear = mesh(new THREE.SphereGeometry(0.046 * s, 8, 6), mats.skin, side * 0.24 * s, 0.12 * s, 0.02 * s);
    ear.scale.set(0.42, 0.82, 0.55);
    face.add(ear);
    const brow = mesh(new THREE.BoxGeometry(0.08 * s, 0.014 * s, 0.016 * s), mats.hair, side * 0.078 * s, 0.19 * s, z);
    brow.rotation.z = side * -0.28;
    face.add(brow);
    const white = mesh(new THREE.SphereGeometry(0.034 * s, 8, 6), mats.white, side * 0.074 * s, 0.132 * s, z + 0.01 * s);
    white.scale.set(1.25, 0.78, 0.4);
    white.userData.noHull = true;
    face.add(white);
    const pupil = mesh(new THREE.SphereGeometry(0.015 * s, 6, 5), mats.eye, side * 0.074 * s, 0.132 * s, z + 0.026 * s);
    pupil.userData.noHull = true;
    face.add(pupil);
    const glint = mesh(new THREE.SphereGeometry(0.006 * s, 5, 4), mats.glint, side * 0.08 * s, 0.14 * s, z + 0.034 * s);
    glint.userData.noHull = true;
    face.add(glint);
  });
  return face;
}

function hideSimpleEyes(headG) {
  headG.children.forEach((o) => {
    if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius < 0.05) o.visible = false;
  });
}

function sleeve(arm, mat, wide) {
  const s = mesh(new THREE.CylinderGeometry(wide ? 0.16 : 0.12, wide ? 0.2 : 0.13, wide ? 0.34 : 0.22, 10, 1, true), mat, 0, -0.2, 0);
  s.userData.noHull = true;
  arm.add(s);
  const cuff = mesh(new THREE.TorusGeometry(wide ? 0.18 : 0.12, 0.016, 6, 12), mat, 0, wide ? -0.36 : -0.3, 0, Math.PI / 2);
  arm.add(cuff);
}

function hand(arm, mats, y) {
  const h = new THREE.Group();
  h.position.set(0, y, 0.02);
  arm.add(h);
  const palm = mesh(new THREE.SphereGeometry(0.055, 8, 6), mats.skin, 0, -0.02, 0.01);
  palm.scale.set(1.05, 0.7, 0.85);
  h.add(palm);
  for (let i = 0; i < 4; i++) {
    const f = mesh(new THREE.CapsuleGeometry(0.012, 0.04, 3, 6), mats.skin, (i - 1.5) * 0.022, -0.07, 0.02);
    f.userData.noHull = true;
    h.add(f);
  }
  const thumb = mesh(new THREE.CapsuleGeometry(0.013, 0.03, 3, 6), mats.skin, 0.05, -0.03, 0.03, 0.4, 0, 0.8);
  thumb.userData.noHull = true;
  h.add(thumb);
  return h;
}

function sandal(leg, mats) {
  const shoe = mesh(new THREE.BoxGeometry(0.13, 0.04, 0.26), mats.dark, 0, -0.58, 0.04);
  leg.add(shoe);
  const strap = mesh(new THREE.BoxGeometry(0.12, 0.02, 0.03), mats.wrap, 0, -0.54, 0.02);
  strap.userData.noHull = true;
  leg.add(strap);
  const thong = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.1), mats.wrap, 0, -0.55, 0.1);
  thong.userData.noHull = true;
  leg.add(thong);
}

function hakama(parent, mats, y = 0.42) {
  const skirt = mesh(new THREE.CylinderGeometry(0.28, 0.46, 0.62, 16, 1, true), mats.hakama, 0, y, 0);
  parent.add(skirt);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pleat = mesh(new THREE.BoxGeometry(0.04, 0.58, 0.02), mats.pleat, Math.sin(a) * 0.36, y, Math.cos(a) * 0.36, 0, a, 0);
    pleat.userData.noHull = true;
    parent.add(pleat);
  }
}

export function dressGuard(g, kind, mats, inkHull) {
  const body = g.body;
  if (!body) return;
  if (body.userData.dress) {
    body.remove(body.userData.dress);
    if (body.userData.face) g.headG.remove(body.userData.face);
    ['armL', 'armR', 'legL', 'legR'].forEach((k) => {
      const limb = g.limbs[k];
      if (limb && limb.userData.kit) { limb.remove(limb.userData.kit); limb.userData.kit = null; }
    });
  }
  hideSimpleEyes(g.headG);
  if (g.robe) g.robe.visible = false;
  const dress = new THREE.Group();
  body.userData.dress = dress;
  body.add(dress);

  const elite = kind === 'elite' || kind === 'boss';
  const archer = kind === 'archer';
  const robeCol = elite ? mats.elite : archer ? mats.archer : mats.robe;
  hakama(dress, { hakama: elite ? mats.eliteDark : mats.hakama, pleat: mats.pleat });

  const kimono = mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.42, 14), robeCol, 0, 1.22, 0);
  dress.add(kimono);
  const lapelL = mesh(new THREE.BoxGeometry(0.12, 0.38, 0.03), mats.collar, -0.07, 1.28, 0.28, 0, 0.2, 0.18);
  const lapelR = mesh(new THREE.BoxGeometry(0.12, 0.38, 0.03), mats.collar, 0.08, 1.26, 0.29, 0, -0.15, -0.12);
  dress.add(lapelL, lapelR);
  const collar = mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 14, Math.PI), mats.collar, 0, 1.48, 0.04, Math.PI / 2);
  dress.add(collar);
  const obi = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), elite ? mats.gold : mats.sash, 0, 1.06, 0);
  dress.add(obi);
  const knot = mesh(new THREE.SphereGeometry(0.07, 8, 6), elite ? mats.gold : mats.sash, 0.02, 1.06, -0.32);
  dress.add(knot);

  const face = addFace(g.headG, mats, 0, 0.23, 1);
  body.userData.face = face;
  const bun = mesh(new THREE.SphereGeometry(0.07, 8, 6), mats.hair, 0, 0.28, -0.1);
  face.add(bun);

  if (g.hat) {
    if (elite) {
      g.hat.visible = false;
      const kabuto = mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, 1.15), mats.plate, 0, 0.28, 0);
      face.add(kabuto);
      const brim = mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 14), mats.plate, 0, 0.18, 0);
      face.add(brim);
      const crest = mesh(new THREE.ConeGeometry(0.05, 0.16, 6), mats.gold, 0, 0.46, 0.02);
      face.add(crest);
      for (let i = 0; i < 4; i++) {
        const shikoro = mesh(new THREE.TorusGeometry(0.24 + i * 0.018, 0.016, 5, 12, Math.PI), mats.plate, 0, 0.14 - i * 0.035, -0.06, Math.PI / 2, Math.PI, 0);
        face.add(shikoro);
      }
    } else if (archer) {
      g.hat.visible = true;
      g.hat.scale.set(1.08, 0.62, 1.08);
    } else {
      g.hat.visible = true;
      g.hat.scale.set(1.12, 0.7, 1.12);
    }
  }

  if (elite) {
    for (let i = 0; i < 5; i++) {
      const lam = mesh(new THREE.BoxGeometry(0.58 - i * 0.02, 0.07, 0.07), mats.plate, 0, 1.42 - i * 0.08, 0.3);
      dress.add(lam);
      const back = mesh(new THREE.BoxGeometry(0.54 - i * 0.02, 0.07, 0.06), mats.plate, 0, 1.42 - i * 0.08, -0.28);
      dress.add(back);
    }
    [-1, 1].forEach((s) => {
      const sode = mesh(new THREE.BoxGeometry(0.2, 0.28, 0.26), mats.plate, s * 0.42, 1.42, 0.02, 0, 0, s * -0.28);
      dress.add(sode);
      for (let i = 0; i < 3; i++) {
        const plate = mesh(new THREE.BoxGeometry(0.18, 0.05, 0.24), mats.gold, s * 0.44, 1.5 - i * 0.07, 0.02);
        plate.userData.noHull = true;
        dress.add(plate);
      }
    });
  } else if (archer) {
    const quiver = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.46, 8), mats.dark, -0.22, 1.18, -0.3, 0.2, 0, 0.32);
    dress.add(quiver);
    for (let i = 0; i < 4; i++) {
      const shaft = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.4, 5), mats.wood, -0.26 + i * 0.028, 1.46, -0.32);
      shaft.userData.noHull = true;
      dress.add(shaft);
      const fletch = mesh(new THREE.BoxGeometry(0.03, 0.06, 0.008), mats.sash, -0.26 + i * 0.028, 1.64, -0.32);
      fletch.userData.noHull = true;
      dress.add(fletch);
    }
    const guard = mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), mats.wrap, 0.3, 1.22, 0.16);
    dress.add(guard);
  } else {
    const wrap = mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.18, 8), mats.wrap, 0.38, 1.28, 0);
    dress.add(wrap);
    if (kind === 'spear' || !kind) {
      const saya = mesh(new THREE.BoxGeometry(0.05, 0.62, 0.04), mats.dark, -0.28, 0.92, -0.16, 0.2, 0, 0.4);
      dress.add(saya);
    }
  }

  const kitArm = (arm, wide) => {
    const kit = new THREE.Group();
    arm.add(kit);
    arm.userData.kit = kit;
    sleeve(kit, robeCol, wide);
    hand(kit, mats, -0.52);
  };
  const kitLeg = (leg) => {
    const kit = new THREE.Group();
    leg.add(kit);
    leg.userData.kit = kit;
    const wrap = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 8), mats.wrap, 0, -0.42, 0);
    kit.add(wrap);
    sandal(kit, mats);
  };
  kitArm(g.limbs.armL, true);
  kitArm(g.limbs.armR, kind !== 'archer');
  kitLeg(g.limbs.legL);
  kitLeg(g.limbs.legR);

  dress.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  if (inkHull) { inkHull(dress); inkHull(face); }
}

export function dressNinja(ninja, mats, inkHull) {
  const u = ninja.userData;
  if (!u || ninja.userData.geared) return;
  ninja.userData.geared = true;
  const spine = u.spine, torso = u.torso;
  const coil = new THREE.Group();
  coil.position.set(-0.2, 0.1, -0.16);
  spine.add(coil);
  for (let i = 0; i < 5; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), mats.rope, 0, i * 0.012, 0, Math.PI / 2);
    ring.userData.noHull = true;
    coil.add(ring);
  }
  const hook = mesh(new THREE.TorusGeometry(0.04, 0.01, 5, 8, Math.PI * 1.4), mats.steel, 0.04, 0.08, 0.02, 0.4, 0.6, 0);
  coil.add(hook);
  ninja.userData.kaginawa = coil;

  [-1, 1].forEach((s) => {
    const pouch = mesh(new THREE.BoxGeometry(0.08, 0.09, 0.05), mats.pouch, s * 0.2, 0.08, 0.12);
    spine.add(pouch);
    const flap = mesh(new THREE.BoxGeometry(0.082, 0.03, 0.052), mats.pouchDark, s * 0.2, 0.12, 0.125);
    flap.userData.noHull = true;
    spine.add(flap);
  });

  const tanto = mesh(new THREE.BoxGeometry(0.03, 0.28, 0.02), mats.steel, -0.16, 0.02, 0.16, 0.2, 0, 0.5);
  spine.add(tanto);

  [u.armL, u.armR].forEach((arm) => {
    for (let i = 0; i < 3; i++) {
      const band = mesh(new THREE.CylinderGeometry(0.06, 0.058, 0.028, 8), mats.wrap, 0, -0.08 - i * 0.05, 0);
      band.userData.noHull = true;
      arm.add(band);
    }
  });

  const fold = mesh(new THREE.BoxGeometry(0.2, 0.22, 0.02), mats.cloth, 0.05, 0.18, 0.17, 0, 0, 0.22);
  torso.add(fold);
  if (inkHull) inkHull(coil);
}

export function clothMaps() {
  const make = (draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return t;
  };
  const weave = make((x) => {
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 4) {
      x.fillStyle = i % 8 ? '#9a9a9a' : '#666';
      x.fillRect(i, 0, 2, 128);
      x.fillRect(0, i, 128, 2);
    }
  });
  const rough = make((x) => {
    x.fillStyle = '#b0b0b0';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 400; i++) {
      x.fillStyle = i % 2 ? '#888' : '#ccc';
      x.fillRect((i * 17) % 128, (i * 29) % 128, 3, 3);
    }
  });
  return { weave, rough };
}
