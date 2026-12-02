// The race: car physics, AI rivals, checkpoints, laps, timing and positions.
// No drawing and no browser in here — step() advances one fixed step.
import { CAR, DRIVERS, RACE } from './config.js';
import { buildTrack } from './track.js';
import { clamp, wrapAngle } from './random.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_GO = 4;

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_RESULTS = 'results';

export function fmtTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function createWorld(random, seed) {
  const track = buildTrack(seed);
  const cars = DRIVERS.map((d, i) => ({
    index: i, name: d.name, color: d.color, dark: d.dark, number: d.number,
    skill: d.skill, human: !!d.human,
    x: 0, y: 0, angle: 0, speed: 0, s: 0, dist: 0, offTrack: false,
    lapsCompleted: 0, nextGate: 0, position: i + 1, finished: false,
    finishTime: null, lapTimes: [], lapStart: 0, bestLap: null,
    lane: [-26, 22, -14, 26][i] || 0, wrongWay: 0, steerVis: 0,
  }));
  const particles = [];
  const skids = [];
  const state = {
    track, cars, particles, skids,
    phase: PHASE_TITLE, countdown: 0, raceTime: 0,
    message: '', messageT: 0, results: null, resultsAt: 0,
    player: cars[0],
  };

  function placeOnGrid() {
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      const spot = track.grid[i];
      car.x = spot.x; car.y = spot.y; car.angle = spot.angle; car.s = spot.s;
      car.speed = 0; car.dist = 0; car.offTrack = false;
      car.lapsCompleted = 0; car.nextGate = 0; car.position = i + 1;
      car.finished = false; car.finishTime = null; car.lapTimes = [];
      car.lapStart = 0; car.bestLap = null; car.wrongWay = 0;
    }
    particles.length = 0;
    skids.length = 0;
    state.raceTime = 0;
    state.results = null;
    state.message = '';
    state.messageT = 0;
  }

  function reset() {
    placeOnGrid();
    state.phase = PHASE_TITLE;
    state.countdown = 0;
  }

  function startRace() {
    placeOnGrid();
    state.phase = PHASE_COUNTDOWN;
    state.countdown = RACE.countdown;
    state.message = '';
  }

  function skipCountdown() {
    state.phase = PHASE_RACING;
    state.countdown = 0;
    state.raceTime = 0;
    for (const car of cars) car.lapStart = 0;
  }

  function spawnDust(car) {
    if (particles.length > 220) return;
    particles.push({
      x: car.x - Math.cos(car.angle) * 20 + (random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 20 + (random() - 0.5) * 14,
      vx: (random() - 0.5) * 40, vy: (random() - 0.5) * 40,
      life: 0.7 + random() * 0.4, maxLife: 1.1, size: 7 + random() * 9, kind: 'dust',
    });
  }

  function spawnSkid(car) {
    if (skids.length > 300) skids.shift();
    const bx = car.x - Math.cos(car.angle) * 16;
    const by = car.y - Math.sin(car.angle) * 16;
    skids.push({ x: bx, y: by, angle: car.angle, life: 1.6, maxLife: 1.6 });
  }

  // One car's physics for one step. input: {up, down, left, right} booleans.
  function carStep(car, input, dt) {
    const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    car.steerVis = steerIn;
    const surface = car.offTrack ? CAR.offTrackGrip : 1;
    if (input.up) car.speed += CAR.accel * surface * dt;
    if (input.down) {
      if (car.speed > 10) car.speed -= CAR.brake * dt;
      else car.speed -= CAR.reverseAccel * dt;
    }
    car.speed -= car.speed * CAR.drag * dt;
    if (car.offTrack) car.speed -= car.speed * CAR.offTrackDrag * dt;
    const top = CAR.maxSpeed * (car.offTrack ? 0.55 : 1) * (car.human ? 1 : car.skill);
    if (car.speed > top) car.speed = top;
    if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
    const authority = Math.min(Math.abs(car.speed) / 200, 1) * CAR.grip;
    car.angle += steerIn * authority * dt * (car.speed < 0 ? -1 : 1);
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;

    // Where am I relative to the racing line?
    const near = track.nearest(car.x, car.y, car.s);
    const prevS = car.s;
    let delta = near.s - prevS;
    const half = track.length / 2;
    if (delta > half) delta -= track.length;
    if (delta < -half) delta += track.length;
    if (Math.abs(delta) < track.length / 4) car.s = track.wrapS(prevS + delta);
    car.dist = near.dist;
    car.offTrack = near.dist > track.halfWidth;
    if (near.dist > track.halfWidth + 26) {
      // Hit the barrier: slide back onto the verge and scrub speed.
      const side = Math.sign((car.x - near.x) * near.nx + (car.y - near.y) * near.ny) || 1;
      const push = near.dist - (track.halfWidth + 26);
      car.x -= near.nx * side * push;
      car.y -= near.ny * side * push;
      car.speed *= 0.55;
      spawnDust(car);
    }
    if (car.offTrack && Math.abs(car.speed) > 120) spawnDust(car);
    if (Math.abs(steerIn) > 0.6 && Math.abs(car.speed) > 320 && !car.offTrack) spawnSkid(car);

    // Wrong-way detection (only while racing forward).
    if (state.phase === PHASE_RACING && !car.finished) {
      if (delta < -0.5 && Math.abs(car.speed) > 60) car.wrongWay += dt;
      else car.wrongWay = Math.max(0, car.wrongWay - dt * 2);
    }

    // Gates and laps.
    if (state.phase === PHASE_RACING && !car.finished && delta > 0) {
      let next = car.nextGate;
      while (next < track.gates.length && track.gates[next] > prevS && track.gates[next] <= car.s) next += 1;
      // Wrapped past the start line.
      if (car.s < prevS) {
        while (next < track.gates.length && track.gates[next] > prevS) next += 1;
        if (next >= track.gates.length) {
          car.lapsCompleted += 1;
          const lapTime = state.raceTime - car.lapStart;
          car.lapTimes.push(lapTime);
          if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
          car.lapStart = state.raceTime;
          next = 0;
          while (next < track.gates.length && track.gates[next] <= car.s) next += 1;
          if (car.lapsCompleted >= RACE.laps) {
            car.finished = true;
            car.finishTime = state.raceTime;
            return EVENT_FINISH;
          }
          if (car.human) return EVENT_LAP;
        } else {
          next = 0;
          while (next < track.gates.length && track.gates[next] <= car.s) next += 1;
        }
      }
      car.nextGate = next;
    }
    return 0;
  }

  // Racing-line autopilot: used by the AI rivals and by the screenshot scenes.
  function autopilot(car, aggression) {
    const look = 130 + Math.abs(car.speed) * 0.35;
    const aim = track.pointAt(car.s + look);
    const wobble = Math.sin(state.raceTime * 0.4 + car.index * 2.1) * 6;
    let lat = car.lane + wobble;
    // Drifted wide or off the asphalt: aim back to the middle of the road.
    if (car.dist > 40) lat = 0;
    const tx = aim.x + aim.nx * lat;
    const ty = aim.y + aim.ny * lat;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = wrapAngle(want - car.angle);
    // Slow for the corner ahead: curvature a little further up the road.
    const ahead = track.pointAt(car.s + 260);
    const corner = Math.min(0.4, Math.abs(ahead.curvature) * 40);
    // Rubber-banding keeps the pack honest without deciding the race.
    const player = cars[0];
    const gap = (player.lapsCompleted * track.length + player.s) - (car.lapsCompleted * track.length + car.s);
    const rubber = car.human ? 1 : clamp(1 + gap * 0.00004, 0.95, 1.07);
    const targetSpeed = CAR.maxSpeed * car.skill * (1 - corner) * rubber * aggression;
    // Lift off if a rival is right in front.
    let blocked = false;
    for (const other of cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const d = Math.hypot(dx, dy);
      if (d < 70 && dx * Math.cos(car.angle) + dy * Math.sin(car.angle) > 0) { blocked = d < 46; break; }
    }
    const up = !blocked && car.speed < targetSpeed;
    const down = (!up && Math.abs(diff) > 1.0 && car.speed > 300) || (blocked && car.speed > 200);
    return { up, down, left: diff < -0.1, right: diff > 0.1 };
  }

  function collide() {
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = avg * 0.94; b.speed = avg * 0.94;
        }
      }
    }
  }

  function rankCars() {
    const key = (car) => (car.finished ? 1e12 - car.finishTime * 1000 : car.lapsCompleted * track.length + car.s);
    const order = [...cars].sort((a, b) => key(b) - key(a));
    order.forEach((car, i) => { car.position = i + 1; });
  }

  function buildResults() {
    const rows = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return (b.lapsCompleted * track.length + b.s) - (a.lapsCompleted * track.length + a.s);
    });
    const winner = rows[0];
    state.results = rows.map((car, i) => ({
      position: i + 1, name: car.name, color: car.color, number: car.number,
      human: car.human, total: car.finishTime,
      gap: car.finishTime === null ? null : car.finishTime - winner.finishTime,
      bestLap: car.bestLap, laps: car.lapsCompleted,
    }));
  }

  function step(dt, playerInput) {
    let events = 0;
    if (state.phase === PHASE_TITLE) return 0;
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.phase = PHASE_RACING;
        state.raceTime = 0;
        for (const car of cars) car.lapStart = 0;
        state.message = 'GO!';
        state.messageT = 1;
        return EVENT_GO;
      }
      return 0;
    }
    if (state.phase === PHASE_RACING) state.raceTime += dt;
    const racing = state.phase === PHASE_RACING;
    const cruising = state.phase === PHASE_RESULTS;
    for (const car of cars) {
      let input = playerInput;
      if (!car.human || cruising) input = autopilot(car, cruising ? 0.55 : 1);
      if (car.finished && racing) input = autopilot(car, 0.7);
      const ev = carStep(car, input, dt);
      events |= ev;
      if (ev & EVENT_LAP) {
        state.message = car.lapsCompleted === RACE.laps - 1 ? 'FINAL LAP!' : `LAP ${car.lapsCompleted + 1}`;
        state.messageT = 1.6;
      }
      if ((ev & EVENT_FINISH) && car.human) {
        state.message = car.position === 1 ? 'YOU WIN!' : `FINISH — P${car.position}`;
        state.messageT = 2.5;
      }
    }
    collide();
    rankCars();
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = skids.length - 1; i >= 0; i -= 1) {
      skids[i].life -= dt;
      if (skids[i].life <= 0) skids.splice(i, 1);
    }
    if (state.messageT > 0) state.messageT -= dt;
    if (racing) {
      const player = cars[0];
      const allDone = cars.every((c) => c.finished);
      if (player.finished && (allDone || state.raceTime - player.finishTime > 15)) {
        buildResults();
        state.phase = PHASE_RESULTS;
        state.resultsAt = state.raceTime;
      }
    }
    return events;
  }

  reset();
  return { state, reset, startRace, skipCountdown, step, autopilot, fmtTime };
}
