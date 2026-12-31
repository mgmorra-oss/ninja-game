// DualSense / DualShock 4 via the browser Gamepad API. Standard mapping.
// USB or Bluetooth, Chrome/Edge. Mouse and keyboard stay independent.

const DEAD = 0.18;
const SNEAK_MAG = 0.52;

export const PS = {
  jump: 'Cross', crouch: 'Circle', attack: 'Square', tool: 'Triangle',
  cycleL: 'L1', cycleR: 'R1', lock: 'L2', use: 'R2',
  pause: 'Options', map: 'Touchpad', move: 'L-stick', look: 'R-stick',
  up: 'D-pad Up', down: 'D-pad Down', left: 'D-pad Left', right: 'D-pad Right'
};

function dz(v) {
  const a = Math.abs(v);
  if (a < DEAD) return 0;
  return Math.sign(v) * ((a - DEAD) / (1 - DEAD));
}

function btn(gp, i) {
  const b = gp.buttons[i];
  if (!b) return 0;
  return typeof b === 'object' ? (b.value ?? (b.pressed ? 1 : 0)) : +b;
}

export function createPad() {
  const st = {
    connected: false, using: false, id: '', index: -1,
    lx: 0, ly: 0, rx: 0, ry: 0, mag: 0,
    sneak: false, crouchHold: false,
    down: Object.create(null), edge: Object.create(null),
    prev: Object.create(null),
    lastRumble: 0,
    menuY: 0, menuX: 0, menuEdgeY: 0, menuEdgeX: 0
  };

  function pick() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    let best = null;
    for (const gp of list) {
      if (!gp) continue;
      const id = (gp.id || '').toLowerCase();
      const ps = /dualsense|dualshock|playstation|sony|054c|wireless controller/.test(id);
      if (!best || ps) best = gp;
      if (ps) break;
    }
    return best;
  }

  function poll() {
    const gp = pick();
    st.edge = Object.create(null);
    st.menuEdgeX = 0;
    st.menuEdgeY = 0;
    if (!gp) {
      st.connected = false; st.id = ''; st.index = -1;
      st.lx = st.ly = st.rx = st.ry = st.mag = 0;
      st.sneak = false;
      st.menuX = st.menuY = 0;
      return st;
    }
    st.connected = true; st.id = gp.id || 'Gamepad'; st.index = gp.index;
    st.lx = dz(gp.axes[0] || 0);
    st.ly = dz(gp.axes[1] || 0);
    st.rx = dz(gp.axes[2] || 0);
    st.ry = dz(gp.axes[3] || 0);
    st.mag = Math.min(1, Math.hypot(st.lx, st.ly));
    st.sneak = st.mag > 0 && st.mag < SNEAK_MAG;
    const names = {
      jump: 0, crouch: 1, attack: 2, tool: 3,
      cycleL: 4, cycleR: 5, lock: 6, use: 7,
      map: 8, pause: 9, l3: 10, r3: 11,
      up: 12, down: 13, left: 14, right: 15,
      ps: 16, touch: 17
    };
    let any = st.mag > 0 || Math.hypot(st.rx, st.ry) > 0;
    for (const [name, i] of Object.entries(names)) {
      const v = btn(gp, i);
      const on = v > 0.45;
      st.down[name] = on;
      st.edge[name] = on && !st.prev[name];
      st.prev[name] = on;
      if (on) any = true;
    }
    if (st.edge.touch) st.edge.map = true;
    if (st.down.touch) st.down.map = true;

    const my = st.down.down || st.ly > 0.55 ? 1 : st.down.up || st.ly < -0.55 ? -1 : 0;
    const mx = st.down.right || st.lx > 0.55 ? 1 : st.down.left || st.lx < -0.55 ? -1 : 0;
    if (my && my !== st.menuY) st.menuEdgeY = my;
    if (mx && mx !== st.menuX) st.menuEdgeX = mx;
    st.menuY = my;
    st.menuX = mx;

    if (any) st.using = true;
    return st;
  }

  function rumble(strong = 0.6, weak = 0.35, ms = 180) {
    const gp = pick();
    const act = gp && (gp.vibrationActuator || (gp.hapticActuators && gp.hapticActuators[0]));
    if (!act) return false;
    const now = performance.now();
    if (now - st.lastRumble < 40) return false;
    st.lastRumble = now;
    try {
      if (act.playEffect) {
        act.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak });
        return true;
      }
      if (act.pulse) { act.pulse(Math.max(strong, weak), ms); return true; }
    } catch (e) {}
    return false;
  }

  function markKeyboard() { st.using = false; }

  addEventListener('gamepadconnected', (e) => {
    st.connected = true; st.id = e.gamepad.id; st.index = e.gamepad.index; st.using = true;
  });
  addEventListener('gamepaddisconnected', () => { st.connected = false; st.using = false; });

  return { state: st, poll, rumble, markKeyboard, PS };
}
