// CC0 samurai bodies for armored guards.
// Model: Samurai Warrior Character by Mint, motions from Mesh2Motion. Both CC0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const TINT = {
  elite: 0xffffff,
  boss: 0xffd0c8,
  spear: 0xb7c7e6,
  archer: 0xb7d0b0,
};

let pack = null;
let loading = null;

export function loadSamurai() {
  if (pack) return Promise.resolve(pack);
  if (loading) return loading;
  loading = new GLTFLoader().loadAsync('./assets/chars/samurai.glb').then((gltf) => {
    pack = gltf;
    return pack;
  }).catch((err) => {
    console.warn('Samurai model failed to load', err);
    loading = null;
    return null;
  });
  return loading;
}

function clip(gltf, name) {
  return gltf.animations.find((a) => a.name === name) || gltf.animations[0];
}

export function mountSamurai(g, kind) {
  if (!pack || !g || !g.g) return false;
  if (g.rig && g.rig.kind === kind) {
    g.body.visible = false;
    g.rig.root.visible = true;
    return true;
  }
  if (g.rig) {
    g.g.remove(g.rig.root);
    g.rig = null;
  }
  const root = cloneSkinned(pack.scene);
  root.scale.setScalar(1.02);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    if (o.material) {
      o.material = o.material.clone();
      if (o.material.color) o.material.color.multiply(new THREE.Color(TINT[kind] || 0xffffff));
      o.material.roughness = Math.min(1, (o.material.roughness ?? 0.7) + 0.05);
      if (o.material.emissive) o.material.emissive.setHex(kind === 'elite' || kind === 'boss' ? 0x4a1814 : 0x243044);
      o.material.emissiveIntensity = 0.55;
    }
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = {
    idle: mixer.clipAction(clip(pack, 'idle-a')),
    walk: mixer.clipAction(clip(pack, 'walk')),
    run: mixer.clipAction(clip(pack, 'jog')),
  };
  Object.values(actions).forEach((a) => { a.enabled = true; a.setEffectiveWeight(0); a.play(); });
  actions.idle.setEffectiveWeight(1);
  g.g.add(root);
  g.rig = { root, mixer, actions, kind, current: 'idle' };
  g.body.visible = false;
  dressSamuraiGear(g, kind);
  return true;
}

export function unmountSamurai(g) {
  if (!g || !g.rig) return;
  g.rig.root.visible = false;
  g.body.visible = g.kind !== 'dog';
}

export function updateSamurai(g, dt, speed) {
  if (!g.rig || !g.rig.root.visible) return;
  const rig = g.rig;
  if (g.ko) {
    rig.root.rotation.z = Math.min(Math.PI / 2, (rig.root.rotation.z || 0) + dt * 5);
    rig.root.position.y = 0.28;
    rig.mixer.update(0);
    return;
  }
  rig.root.rotation.z = 0;
  rig.root.position.y = 0;
  const want = speed > 2.4 ? 'run' : speed > 0.25 ? 'walk' : 'idle';
  if (want !== rig.current) {
    rig.actions[rig.current].fadeOut(0.18);
    rig.actions[want].reset().fadeIn(0.18).play();
    rig.current = want;
  }
  const rate = want === 'walk' ? THREE.MathUtils.clamp(speed / 1.4, 0.7, 1.5) : want === 'run' ? THREE.MathUtils.clamp(speed / 3.2, 0.8, 1.6) : 1;
  rig.actions[want].setEffectiveTimeScale(rate);
  rig.mixer.update(dt);
}

export function samuraiReady() { return !!pack; }

let ninjaPack = null;
let ninjaLoading = null;

export function loadNinjaModel() {
  if (ninjaPack) return Promise.resolve(ninjaPack);
  if (ninjaLoading) return ninjaLoading;
  ninjaLoading = new GLTFLoader().loadAsync('./assets/chars/ninja.glb').then((gltf) => {
    ninjaPack = gltf;
    return ninjaPack;
  }).catch((err) => {
    console.warn('Ninja model failed to load', err);
    ninjaLoading = null;
    return null;
  });
  return ninjaLoading;
}

export function ninjaModelReady() { return !!ninjaPack; }

export function playerRightHand(ninja, out) {
  const hero = ninja && ninja.userData.hero;
  if (!hero) return null;
  const hand = bone(hero.root, 'RightHand');
  if (!hand) return null;
  hero.root.updateWorldMatrix(true, true);
  return hand.getWorldPosition(out || new THREE.Vector3());
}

export function playerHip(ninja, out) {
  const hero = ninja && ninja.userData.hero;
  if (!hero) return null;
  const hips = bone(hero.root, 'Hips');
  if (!hips) return null;
  hero.root.updateWorldMatrix(true, true);
  const p = hips.getWorldPosition(out || new THREE.Vector3());
  p.y += 0.04;
  p.x -= Math.sin(ninja.rotation.y) * 0.08;
  p.z -= Math.cos(ninja.rotation.y) * 0.08;
  return p;
}

function paintBody(root, lift) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    o.userData.rigged = true;
    if (!o.material) return;
    o.material = o.material.clone();
    o.material.metalness = 0.04;
    o.material.roughness = Math.max(o.material.roughness ?? 0.7, 0.7);
    if (o.material.emissive) {
      o.material.emissive.setHex(lift);
      o.material.emissiveIntensity = 0.72;
    }
    o.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat rimF=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.4);totalEmissiveRadiance+=vec3(0.10,0.14,0.26)*rimF;'
      );
    };
    o.material.customProgramCacheKey = () => 'ninjaRim';
  });
}

function bone(root, name) {
  let found = null;
  root.traverse((o) => { if (!found && o.name === name) found = o; });
  return found;
}

function makeActions(mixer, gltf, names) {
  const actions = {};
  names.forEach((name) => {
    const clip = gltf.animations.find((a) => a.name === name);
    if (!clip) return;
    const action = mixer.clipAction(clip);
    action.enabled = true;
    action.setEffectiveWeight(0);
    action.play();
    actions[name] = action;
  });
  return actions;
}

export function mountPlayerNinja(ninja) {
  if (!ninjaPack || !ninja || ninja.userData.hero) return !!ninja.userData.hero;
  const root = cloneSkinned(ninjaPack.scene);
  root.scale.setScalar(0.98);
  paintBody(root, 0x2c3448);
  const mixer = new THREE.AnimationMixer(root);
  const actions = makeActions(mixer, ninjaPack, ['idle-a', 'walk', 'jog', 'jump-2', 'backflip', 'punch-cross']);
  if (actions['idle-a']) actions['idle-a'].setEffectiveWeight(1);
  const coil = new THREE.Group();
  const rope = new THREE.MeshStandardMaterial({ color: 0xc9b48a, roughness: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.4, metalness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 12), rope);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = i * 0.012;
    coil.add(ring);
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 5, 8, Math.PI * 1.35), steel);
  hook.position.set(0.04, 0.05, 0.02);
  coil.add(hook);
  const hips = bone(root, 'Hips');
  if (hips) {
    coil.position.set(-0.16, 0.02, -0.12);
    hips.add(coil);
  }
  ninja.add(root);
  ninja.traverse((o) => {
    if (o.isMesh && !o.userData.rigged) o.visible = false;
  });
  ninja.userData.hero = { root, mixer, actions, current: 'idle-a', coil };
  return true;
}

function fadeTo(hero, name, dur = 0.16) {
  if (!hero.actions[name] || hero.current === name) return;
  const prev = hero.actions[hero.current];
  if (prev) prev.fadeOut(dur);
  hero.actions[name].reset().fadeIn(dur).play();
  hero.current = name;
}

export function updatePlayerNinja(ninja, dt, env) {
  const hero = ninja && ninja.userData.hero;
  if (!hero) return false;
  const P = env.P;
  const speed = Math.hypot(P.vx || 0, P.vz || 0);
  const act = ninja.userData.act;
  let want = 'idle-a';
  if (ninja.userData.flipT != null && hero.actions.backflip) want = 'backflip';
  else if ((act === 'slash' || act === 'strike') && hero.actions['punch-cross']) want = 'punch-cross';
  else if ((P.hook || P.ledge || P.mantle || P.roll > 0) && hero.actions['idle-a']) want = 'idle-a';
  else if (!P.ground && hero.actions['jump-2']) want = 'jump-2';
  else if (speed > 4.2) want = 'jog';
  else if (speed > 0.28) want = 'walk';
  fadeTo(hero, want, want === 'punch-cross' || want === 'backflip' ? 0.08 : 0.16);
  const action = hero.actions[hero.current];
  if (action) {
    const rate = hero.current === 'walk' ? THREE.MathUtils.clamp(speed / 1.5, 0.75, 1.55)
      : hero.current === 'jog' ? THREE.MathUtils.clamp(speed / 5.2, 0.85, 1.45)
      : hero.current === 'punch-cross' ? 1.35 : 1;
    action.setEffectiveTimeScale(rate);
    if (hero.current === 'punch-cross' || hero.current === 'backflip' || hero.current === 'jump-2') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = hero.current !== 'jump-2';
    } else action.setLoop(THREE.LoopRepeat, Infinity);
  }
  hero.mixer.update(dt);

  const crouch = P.crouch ? 1 : 0;
  const bow = env.bow || { aim: 0, draw: 0 };
  const hips = bone(hero.root, 'Hips');
  const lleg = bone(hero.root, 'LeftUpperLeg');
  const rleg = bone(hero.root, 'RightUpperLeg');
  const lknee = bone(hero.root, 'LeftLowerLeg');
  const rknee = bone(hero.root, 'RightLowerLeg');
  const larm = bone(hero.root, 'LeftUpperArm');
  const rarm = bone(hero.root, 'RightUpperArm');
  const lfore = bone(hero.root, 'LeftLowerArm');
  const rfore = bone(hero.root, 'RightLowerArm');
  const chest = bone(hero.root, 'Chest');
  if (hero.coil) hero.coil.visible = !(P.hook || P.ledge || P.mantle);
  if (hips && crouch) hips.position.y -= 0.28 * crouch;
  if (lleg && crouch) lleg.rotation.x += 0.85 * crouch;
  if (rleg && crouch) rleg.rotation.x += 0.85 * crouch;
  if (lknee && crouch) lknee.rotation.x -= 1.25 * crouch;
  if (rknee && crouch) rknee.rotation.x -= 1.25 * crouch;
  if (chest && P.hug) chest.rotation.y += 0.35;
  if (bow.aim > 0.05 && larm && rarm) {
    larm.rotation.x -= 1.15 * bow.aim;
    rarm.rotation.x -= (0.7 + bow.draw * 0.7) * bow.aim;
    if (lfore) lfore.rotation.x -= 0.2 * bow.aim;
    if (rfore) rfore.rotation.x -= (0.4 + bow.draw * 0.5) * bow.aim;
  }
  const phase = P.hook && P.hook.phase;
  if (phase === 'reach' && rarm) {
    const u = Math.min(1, (P.hook.t || 0) / 0.34);
    rarm.rotation.x += 1.15 - u * 0.35;
    rarm.rotation.z -= 0.72;
    if (rfore) rfore.rotation.x -= 1.45 - u * 0.25;
    if (chest) chest.rotation.x += 0.28;
    if (chest) chest.rotation.y -= 0.22;
    if (hips) hips.rotation.y -= 0.12;
  } else if (phase === 'twirl' && rarm) {
    const spin = P.hook.spin || 0;
    rarm.rotation.x -= 2.55;
    rarm.rotation.z -= 0.35 + Math.sin(spin) * 0.42;
    rarm.rotation.y += Math.cos(spin) * 0.38;
    if (rfore) rfore.rotation.x -= 0.28 + Math.sin(spin) * 0.18;
    if (chest) chest.rotation.y += Math.sin(spin) * 0.22;
    if (hips) hips.rotation.y += Math.sin(spin) * 0.1;
  } else if ((phase === 'throw' || phase === 'catch' || phase === 'pull') && rarm) {
    rarm.rotation.x -= 2.45;
    rarm.rotation.z -= 0.18;
    if (rfore) rfore.rotation.x -= 0.22;
    if (chest) chest.rotation.x -= 0.28;
    if (larm) larm.rotation.x -= 0.55;
  } else if ((phase === 'swing' || P.ledge) && larm && rarm) {
    larm.rotation.x -= 2.95;
    rarm.rotation.x -= 2.95;
    if (lfore) lfore.rotation.x -= 0.55;
    if (rfore) rfore.rotation.x -= 0.55;
    if (chest) chest.rotation.x -= 0.28;
    if (hips) hips.rotation.x += 0.18;
    if (lleg) lleg.rotation.x += 0.85;
    if (rleg) rleg.rotation.x += 0.7;
    if (lknee) lknee.rotation.x -= 1.2;
    if (rknee) rknee.rotation.x -= 1.05;
  } else if ((phase === 'mantle' || P.mantle) && larm && rarm) {
    const rise = P.mantle ? Math.min(1, P.mantle.t / (P.mantle.dur || 0.52)) : Math.min(1, (P.hook && P.hook.t || 0) / 0.52);
    const pull = 1 - rise;
    larm.rotation.x -= 2.35 + pull * 0.55;
    rarm.rotation.x -= 2.45 + pull * 0.45;
    larm.rotation.z += 0.18;
    rarm.rotation.z -= 0.18;
    if (lfore) lfore.rotation.x -= 0.95 * pull + 0.28;
    if (rfore) rfore.rotation.x -= 1.0 * pull + 0.24;
    if (chest) chest.rotation.x += 0.42 * pull - 0.04;
    if (hips) hips.position.y -= 0.22 * pull;
    if (lleg) lleg.rotation.x += 1.35 * pull + 0.2;
    if (rleg) rleg.rotation.x += 0.55 + 0.7 * pull;
    if (lknee) lknee.rotation.x -= 1.55 * pull + 0.25;
    if (rknee) rknee.rotation.x -= 0.85 * pull + 0.15;
  } else if (P.grap && rarm) {
    rarm.rotation.x -= 1.6;
    if (rfore) rfore.rotation.x -= 0.3;
  }
  if (P.roll > 0 && hero.root) {
    const k = 1 - P.roll / 0.56;
    const tuck = Math.sin(Math.min(1, k) * Math.PI);
    hero.root.rotation.x = tuck * 0.85;
    if (hips) hips.position.y -= tuck * 0.38;
    if (lleg) lleg.rotation.x += tuck * 1.05;
    if (rleg) rleg.rotation.x += tuck * 0.85;
    if (lknee) lknee.rotation.x -= tuck * 1.45;
    if (rknee) rknee.rotation.x -= tuck * 1.35;
    if (larm) larm.rotation.x -= tuck * 0.55;
    if (rarm) rarm.rotation.x -= tuck * 0.7;
    if (chest) chest.rotation.x += tuck * 0.28;
  } else if (hero.root) hero.root.rotation.x = 0;
  return true;
}

export function dressSamuraiGear(g, kind) {
  if (!g.rig) return;
  if (g.rig.gear) {
    g.rig.root.remove(g.rig.gear);
    g.rig.gear = null;
  }
  const gear = new THREE.Group();
  const handR = bone(g.rig.root, 'RightHand');
  const handL = bone(g.rig.root, 'LeftHand');
  if (kind !== 'archer' && handR) {
    const spear = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.35, 7), new THREE.MeshStandardMaterial({ color: 0x5a3a1c, roughness: 0.8 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 7), new THREE.MeshStandardMaterial({ color: 0xd5dde6, roughness: 0.35, metalness: 0.7 }));
    tip.position.y = 1.28;
    spear.add(shaft, tip);
    spear.position.set(0.02, 0.05, 0.04);
    spear.rotation.z = 0.15;
    handR.add(spear);
    gear.userData.spear = spear;
  }
  if (kind === 'archer' && handL) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x6a4424, roughness: 0.7 }));
    bow.rotation.y = Math.PI / 2;
    handL.add(bow);
    gear.userData.bow = bow;
  }
  if (handL && kind !== 'archer') {
    const lamp = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.45) }));
    bulb.scale.y = 1.25;
    lamp.add(bulb);
    lamp.position.set(0, -0.12, 0.06);
    handL.add(lamp);
    gear.userData.lamp = lamp;
  }
  g.rig.gear = gear;
  g.rig.root.add(gear);
}
