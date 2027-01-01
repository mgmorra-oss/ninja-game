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

// Natural ground speeds measured from the retargeted in-place cycles (two steps).
const STRIDE = {
  walk: 0.66,
  jog: 1.39,
  sprint: 1.53,
  'walk-stealth': 0.72,
  'run-stealth': 4.18,
  'crouch-walk': 0.48,
  'walk-cautious': 0.36,
};

const LOOPING = new Set([
  'idle-a', 'walk', 'jog', 'sprint', 'walk-stealth', 'run-stealth',
  'crouch-idle', 'crouch-walk', 'walk-cautious', 'fight-idle',
  'jump-air', 'freefall', 'ledge-hang', 'rope-hang', 'bow-hold', 'climb-wall',
]);

let pack = null;
let loading = null;

export function loadSamurai() {
  if (pack) return Promise.resolve(pack);
  if (loading) return loading;
  loading = new GLTFLoader().loadAsync('./assets/chars/samurai.glb?v=21').then((gltf) => {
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

function makeActions(mixer, gltf, names) {
  const actions = {};
  names.forEach((name) => {
    const found = gltf.animations.find((a) => a.name === name);
    if (!found) return;
    const action = mixer.clipAction(found);
    action.enabled = true;
    action.setEffectiveWeight(0);
    action.play();
    actions[name] = action;
  });
  return actions;
}

function fadeTo(rig, name, dur = 0.18) {
  if (!rig.actions[name]) name = rig.actions['idle-a'] ? 'idle-a' : Object.keys(rig.actions)[0];
  if (!name || rig.current === name) return;
  const next = rig.actions[name];
  const prev = rig.actions[rig.current];
  next.enabled = true;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  if (LOOPING.has(name)) next.setLoop(THREE.LoopRepeat, Infinity);
  else {
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
  }
  next.play();
  if (prev && prev !== next) prev.crossFadeTo(next, dur, false);
  else next.reset().fadeIn(dur).play();
  rig.current = name;
}

function strideRate(name, speed) {
  const nat = STRIDE[name];
  if (!nat) return 1;
  return THREE.MathUtils.clamp(speed / nat, 0.65, 7);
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
  const actions = makeActions(mixer, pack, ['idle-a', 'walk', 'jog', 'sprint', 'walk-cautious', 'fight-idle']);
  if (actions['idle-a']) actions['idle-a'].setEffectiveWeight(1);
  g.g.add(root);
  g.rig = { root, mixer, actions, kind, current: 'idle-a' };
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
  let want = 'idle-a';
  if (speed > 3.6 && rig.actions.sprint) want = 'sprint';
  else if (speed > 2.2 && rig.actions.jog) want = 'jog';
  else if (speed > 0.22) want = rig.actions['walk-cautious'] && speed < 1.5 ? 'walk-cautious' : 'walk';
  fadeTo(rig, want, 0.2);
  const action = rig.actions[rig.current];
  if (action && STRIDE[rig.current]) action.setEffectiveTimeScale(strideRate(rig.current, speed));
  else if (action) action.setEffectiveTimeScale(1);
  rig.mixer.update(dt);
}

export function samuraiReady() { return !!pack; }

let ninjaPack = null;
let ninjaLoading = null;

export function loadNinjaModel() {
  if (ninjaPack) return Promise.resolve(ninjaPack);
  if (ninjaLoading) return ninjaLoading;
  ninjaLoading = new GLTFLoader().loadAsync('./assets/chars/ninja.glb?v=21').then((gltf) => {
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

function bone(root, name) {
  let found = null;
  root.traverse((o) => { if (!found && o.name === name) found = o; });
  return found;
}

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
  return hips.getWorldPosition(out || new THREE.Vector3());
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

const NINJA_CLIPS = [
  'idle-a', 'walk', 'jog', 'sprint', 'walk-stealth', 'run-stealth',
  'crouch-idle', 'crouch-walk', 'jump-start', 'jump-air', 'jump-land',
  'jump-running', 'ninjajump-land', 'jump-2', 'backflip', 'freefall',
  'punch-cross', 'slash', 'fight-idle', 'bow-pull', 'bow-hold', 'bow-release',
  'ledge-hang', 'ledge-climb-up', 'rope-hang', 'climb-wall',
];

export function mountPlayerNinja(ninja) {
  if (!ninjaPack || !ninja || ninja.userData.hero) return !!ninja.userData.hero;
  const root = cloneSkinned(ninjaPack.scene);
  root.scale.setScalar(0.98);
  paintBody(root, 0x2c3448);
  const mixer = new THREE.AnimationMixer(root);
  const actions = makeActions(mixer, ninjaPack, NINJA_CLIPS);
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
  ninja.userData.hero = { root, mixer, actions, current: 'idle-a', coil, bowHeld: 0 };
  return true;
}

function pickNinjaClip(ninja, env) {
  const hero = ninja.userData.hero;
  const P = env.P;
  const speed = Math.hypot(P.vx || 0, P.vz || 0);
  const act = ninja.userData.act;
  const bow = env.bow || { aim: 0, draw: 0 };
  const phase = P.hook && P.hook.phase;
  const has = (name) => !!hero.actions[name];

  if (P.mantle || phase === 'mantle') return has('ledge-climb-up') ? 'ledge-climb-up' : 'idle-a';
  if (P.ledge || phase === 'swing') return has(phase === 'swing' ? 'rope-hang' : 'ledge-hang') ? (phase === 'swing' ? 'rope-hang' : 'ledge-hang') : 'idle-a';
  if (phase === 'reach' || phase === 'twirl' || phase === 'throw' || phase === 'catch' || phase === 'pull') {
    return has('fight-idle') ? 'fight-idle' : 'idle-a';
  }
  if (ninja.userData.flipT != null && has('backflip')) return 'backflip';
  if ((act === 'slash' || act === 'strike') && has('slash')) return 'slash';
  if ((act === 'slash' || act === 'strike') && has('punch-cross')) return 'punch-cross';
  if (P.roll > 0 && has('ninjajump-land')) return 'ninjajump-land';
  if (bow.aim > 0.2) {
    if (bow.draw > 0.08 && has('bow-hold')) return 'bow-hold';
    if (has('bow-pull')) return 'bow-pull';
  }
  if (!P.ground) {
    if ((P.vy || 0) > 1.2 && has('jump-start')) return 'jump-start';
    if (has('jump-air')) return 'jump-air';
    if (has('freefall')) return 'freefall';
    return has('jump-2') ? 'jump-2' : 'idle-a';
  }
  if ((P.landT || 0) > 0.04 && has('jump-land')) return 'jump-land';
  if (P.crouch) {
    if (speed > 0.28) return has('crouch-walk') ? 'crouch-walk' : 'walk';
    return has('crouch-idle') ? 'crouch-idle' : 'idle-a';
  }
  if (P.hug && speed > 0.2 && has('walk-stealth')) return 'walk-stealth';
  if (speed > 5.1 && has('sprint')) return 'sprint';
  if (speed > 3.3 && has('jog')) return 'jog';
  if (speed > 0.28) return has('walk-stealth') && speed < 2.2 ? 'walk-stealth' : 'walk';
  return 'idle-a';
}

export function updatePlayerNinja(ninja, dt, env) {
  const hero = ninja && ninja.userData.hero;
  if (!hero) return false;
  const P = env.P;
  const speed = Math.hypot(P.vx || 0, P.vz || 0);
  const want = pickNinjaClip(ninja, env);
  const blend = (want === 'slash' || want === 'punch-cross' || want === 'backflip' || want === 'jump-land') ? 0.08 : 0.16;
  fadeTo(hero, want, blend);

  const action = hero.actions[hero.current];
  if (action) {
    if (STRIDE[hero.current]) action.setEffectiveTimeScale(strideRate(hero.current, Math.max(speed, 0.35)));
    else if (hero.current === 'bow-pull') action.setEffectiveTimeScale(1.15);
    else if (hero.current === 'ledge-climb-up') {
      const dur = (P.mantle && P.mantle.dur) || (P.hook && 0.78) || 0.78;
      const clipDur = action.getClip().duration || 1;
      action.setEffectiveTimeScale(clipDur / Math.max(0.35, dur));
    } else if (hero.current === 'jump-land' || hero.current === 'ninjajump-land') {
      action.setEffectiveTimeScale(1.25);
    } else action.setEffectiveTimeScale(1);

    if (hero.current === 'bow-hold' || hero.current === 'bow-pull') {
      const clipDur = action.getClip().duration || 1;
      const draw = THREE.MathUtils.clamp((env.bow && env.bow.draw) || 0, 0, 1);
      action.paused = hero.current === 'bow-hold';
      if (hero.current === 'bow-hold') action.time = draw * clipDur * 0.85;
    } else action.paused = false;

    if (hero.current === 'ledge-climb-up' && (P.mantle || (P.hook && P.hook.phase === 'mantle'))) {
      const u = P.mantle
        ? Math.min(1, P.mantle.t / (P.mantle.dur || 0.72))
        : Math.min(1, (P.hook.t || 0) / 0.78);
      action.paused = true;
      action.time = u * (action.getClip().duration || 1);
    }
  }

  hero.mixer.update(dt);

  if (hero.coil) hero.coil.visible = !(P.hook || P.ledge || P.mantle);
  if (hero.root) hero.root.rotation.x = 0;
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
