// Drawing only: the world's state and the current screen in, pixels out.
import { VIEW, WORLD } from './config.js';
import { PHASE_COUNTDOWN, PHASE_RACING, PHASE_RESULTS, PHASE_TITLE, fmtTime } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cam = { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 0.42 };
  let W = VIEW.width;
  let H = VIEW.height;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    W = Math.round(window.innerWidth * ratio);
    H = Math.round(window.innerHeight * ratio);
    canvas.width = W;
    canvas.height = H;
  }
  window.addEventListener('resize', resize);
  resize();

  const toScreen = (x, y) => ({
    x: (x - cam.x) * cam.zoom + W / 2,
    y: (y - cam.y) * cam.zoom + H / 2,
  });

  function drawGrass(track) {
    // Mown stripes across the infield, then the texture tufts.
    ctx.fillStyle = '#4a8a3f';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    const stripe = 130 * cam.zoom;
    for (let i = -20; i < 40; i += 1) {
      if (i % 2 === 0) continue;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.5);
      ctx.fillRect(i * stripe - stripe / 2, -H, stripe, H * 2);
      ctx.restore();
    }
    ctx.restore();
    for (const t of track.tufts) {
      const p = toScreen(t.x, t.y);
      if (p.x < -10 || p.y < -10 || p.x > W + 10 || p.y > H + 10) continue;
      ctx.fillStyle = t.shade > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, t.r * cam.zoom), 0, Math.PI * 2);
      ctx.fill();
    }
    // Faded circuit name painted on the infield grass.
    const c = toScreen(track.bounds.x + track.bounds.w / 2, track.bounds.y + track.bounds.h / 2 + 260);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(-0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.font = `900 ${Math.round(92 * cam.zoom)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER CIRCUIT', 0, 0);
    ctx.restore();
  }

  function drawTrackPolyline(width, style, dash) {
    const { samples, count } = stateTrack;
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    const first = toScreen(samples[0].x, samples[0].y);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i <= count; i += 1) {
      const p = toScreen(samples[i % count].x, samples[i % count].y);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  let stateTrack = null;

  function drawTrack(track) {
    stateTrack = track;
    const hw = track.halfWidth;
    // White edge, then asphalt, then a lighter crown: the white rim reads as the track edge.
    drawTrackPolyline((hw * 2 + 10) * cam.zoom, '#e8e6df');
    drawTrackPolyline(hw * 2 * cam.zoom, '#3c4048');
    drawTrackPolyline((hw * 2 - 14) * cam.zoom, '#464b55');
    drawTrackPolyline(3 * cam.zoom, 'rgba(255,255,255,0.55)', [26 * cam.zoom, 34 * cam.zoom]);
    // Kerbs on the outside of corners: alternating red / white blocks.
    for (const run of track.kerbs) {
      const len = ((run.end - run.start + track.count) % track.count) + 1;
      for (let k = 0; k < len; k += 3) {
        const idx = (run.start + k) % track.count;
        const p = track.pointAt((idx / track.count) * track.length);
        const off = (hw + 2) * run.side;
        const cx = p.x + p.nx * off;
        const cy = p.y + p.ny * off;
        const s = toScreen(cx, cy);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = Math.floor(k / 3) % 2 === 0 ? '#d9382b' : '#f2f0e8';
        ctx.fillRect(-7 * cam.zoom, -8 * cam.zoom, 14 * cam.zoom, 16 * cam.zoom);
        ctx.restore();
      }
    }
    // Start / finish line: a checkered band across the asphalt.
    const sp = track.startPose;
    const cols = 8;
    const rows = 2;
    const cw = (hw * 2) / cols;
    const ch = 9;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = (r - 0.5) * ch;
        const across = -hw + c * cw;
        const x = sp.x + sp.tx * along + sp.nx * across;
        const y = sp.y + sp.ty * along + sp.ny * across;
        const s = toScreen(x, y);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(sp.angle);
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.fillRect(0, 0, ch * cam.zoom + 1, cw * cam.zoom + 1);
        ctx.restore();
      }
    }
    // Grandstand.
    const st = track.stand;
    const sc = toScreen(st.x, st.y);
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.rotate(st.angle);
    ctx.fillStyle = '#20242c';
    ctx.fillRect((-st.w / 2) * cam.zoom, (-st.h / 2) * cam.zoom, st.w * cam.zoom, st.h * cam.zoom);
    ctx.fillStyle = '#39404d';
    ctx.fillRect((-st.w / 2) * cam.zoom, (-st.h / 2) * cam.zoom, st.w * cam.zoom, 14 * cam.zoom);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = ['#ff5a4e', '#ffcf3d', '#3fa9ff', '#f2f0e8'][i % 4];
      ctx.beginPath();
      ctx.arc(((-st.w / 2 + 18 + i * 20) * cam.zoom), (st.h / 2 - 22) * cam.zoom, 5 * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Trees.
    for (const t of track.trees) {
      const p = toScreen(t.x, t.y);
      if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 4 * cam.zoom, p.y + 6 * cam.zoom, t.r * cam.zoom, t.r * 0.8 * cam.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.shade > 0.5 ? '#2c6b2a' : '#357f31';
      ctx.beginPath();
      ctx.arc(p.x, p.y, t.r * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(p.x - t.r * 0.3 * cam.zoom, p.y - t.r * 0.3 * cam.zoom, t.r * 0.45 * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSkids(skids) {
    ctx.strokeStyle = 'rgba(20,20,24,0.5)';
    ctx.lineWidth = 4 * cam.zoom;
    ctx.lineCap = 'round';
    for (const s of skids) {
      const p = toScreen(s.x, s.y);
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(s.angle) * 10 * cam.zoom, p.y - Math.sin(s.angle) * 10 * cam.zoom);
      ctx.lineTo(p.x + Math.cos(s.angle) * 10 * cam.zoom, p.y + Math.sin(s.angle) * 10 * cam.zoom);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car) {
    const p = toScreen(car.x, car.y);
    const z = cam.zoom;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3 * z, p.y + 5 * z, 24 * z, 13 * z, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(car.angle);
    // Wheels.
    ctx.fillStyle = '#15171b';
    const wL = 24 * z; const wW = 9 * z;
    ctx.fillRect(-15 * z, -13 * z, wL, wW);
    ctx.fillRect(-15 * z, 4 * z, wL, wW);
    ctx.fillRect(9 * z, -13 * z, 15 * z, wW);
    ctx.fillRect(9 * z, 4 * z, 15 * z, wW);
    // Body.
    ctx.fillStyle = car.color;
    roundRect(-22 * z, -11 * z, 44 * z, 22 * z, 7 * z);
    ctx.fill();
    ctx.fillStyle = car.dark;
    roundRect(-22 * z, -11 * z, 10 * z, 22 * z, 5 * z);
    ctx.fill();
    // Cockpit + driver helmet.
    ctx.fillStyle = '#1d2733';
    roundRect(-4 * z, -8 * z, 14 * z, 16 * z, 5 * z);
    ctx.fill();
    ctx.fillStyle = '#f2f0e8';
    ctx.beginPath();
    ctx.arc(1 * z, 0, 4.5 * z, 0, Math.PI * 2);
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-24 * z, -12 * z, 4 * z, 24 * z);
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(14 * z, -2 * z, 8 * z, 4 * z);
    ctx.restore();
    // Number + player marker.
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(9 * z)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), p.x, p.y + 0.5 * z);
    if (car.human) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17 * z, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30 * z);
      ctx.lineTo(p.x - 6 * z, p.y - 20 * z);
      ctx.lineTo(p.x + 6 * z, p.y - 20 * z);
      ctx.closePath();
      ctx.fill();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h, alpha) {
    ctx.fillStyle = `rgba(12,16,22,${alpha ?? 0.72})`;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(state) {
    const player = state.player;
    const scale = W / VIEW.width;
    // Top-left: lap + position.
    panel(16 * scale, 16 * scale, 250 * scale, 92 * scale);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8b93a3';
    ctx.font = `700 ${Math.round(13 * scale)}px ${FONT}`;
    ctx.fillText('LAP', 32 * scale, 40 * scale);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(34 * scale)}px ${FONT}`;
    ctx.fillText(`${Math.min(player.lapsCompleted + 1, 3)} / 3`, 32 * scale, 74 * scale);
    ctx.fillStyle = player.position === 1 ? '#ffcf3d' : '#fff';
    ctx.font = `900 ${Math.round(30 * scale)}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`P${player.position}`, 250 * scale, 74 * scale);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b93a3';
    ctx.font = `700 ${Math.round(12 * scale)}px ${FONT}`;
    ctx.fillText(`OF ${state.cars.length}`, 32 * scale, 96 * scale);
    // Top-centre: race time, last + best lap.
    panel(W / 2 - 190 * scale, 16 * scale, 380 * scale, 92 * scale);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(30 * scale)}px ${FONT}`;
    ctx.fillText(fmtTime(state.raceTime), W / 2, 52 * scale);
    ctx.fillStyle = '#8b93a3';
    ctx.font = `700 ${Math.round(13 * scale)}px ${FONT}`;
    const last = player.lapTimes.length ? fmtTime(player.lapTimes[player.lapTimes.length - 1]) : '--:--.---';
    ctx.fillText(`LAST ${last}    BEST ${fmtTime(player.bestLap)}`, W / 2, 82 * scale);
    // Top-right: speed.
    panel(W - 216 * scale, 16 * scale, 200 * scale, 92 * scale);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(40 * scale)}px ${FONT}`;
    ctx.fillText(String(Math.round(Math.abs(player.speed) * 0.36)), W - 66 * scale, 62 * scale);
    ctx.fillStyle = '#8b93a3';
    ctx.font = `700 ${Math.round(13 * scale)}px ${FONT}`;
    ctx.fillText('km/h', W - 32 * scale, 62 * scale);
    const frac = Math.min(1, Math.abs(player.speed) / 565);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(W - 184 * scale, 82 * scale, 152 * scale, 8 * scale, 4);
    ctx.fill();
    ctx.fillStyle = player.offTrack ? '#ff5a4e' : '#ffcf3d';
    roundRect(W - 184 * scale, 82 * scale, 152 * scale * frac, 8 * scale, 4);
    ctx.fill();
    ctx.textAlign = 'left';
    // Warnings.
    if (player.offTrack && state.phase === PHASE_RACING) {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = `900 ${Math.round(20 * scale)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOWING', W / 2, 140 * scale);
    } else if (player.wrongWay > 0.5 && state.phase === PHASE_RACING) {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = `900 ${Math.round(20 * scale)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WRONG WAY!', W / 2, 140 * scale);
    }
    // Countdown / messages.
    if (state.phase === PHASE_COUNTDOWN) {
      const n = Math.ceil(state.countdown);
      ctx.fillStyle = 'rgba(12,16,22,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffcf3d';
      ctx.font = `900 ${Math.round(150 * scale)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), W / 2, H / 2);
      ctx.textBaseline = 'alphabetic';
    } else if (state.messageT > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = state.message === 'GO!' ? '#37c978' : '#ffcf3d';
      ctx.font = `900 ${Math.round(64 * scale)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.message, W / 2, H / 2 - 120 * scale);
      ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha = 1;
    }
    drawMinimap(state, scale);
    // Bottom-left: controls hint.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `600 ${Math.round(13 * scale)}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD / ARROWS drive · hold mouse to steer · P pause · R restart', 18 * scale, H - 18 * scale);
  }

  function drawMinimap(state, scale) {
    const track = state.track;
    const mw = 240 * scale;
    const mh = 150 * scale;
    const mx = W - mw - 16 * scale;
    const my = H - mh - 16 * scale;
    panel(mx, my, mw, mh, 0.6);
    const b = track.bounds;
    const zx = (mw - 24 * scale) / b.w;
    const zy = (mh - 24 * scale) / b.h;
    const z = Math.min(zx, zy);
    const ox = mx + (mw - b.w * z) / 2;
    const oy = my + (mh - b.h * z) / 2;
    const map = (x, y) => ({ x: ox + (x - b.x) * z, y: oy + (y - b.y) * z });
    ctx.strokeStyle = '#d7dae0';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((p, i) => {
      const q = map(p.x, p.y);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.stroke();
    // Start tick.
    const sp = map(track.startPose.x, track.startPose.y);
    ctx.strokeStyle = '#ffcf3d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sp.x - 6, sp.y);
    ctx.lineTo(sp.x + 6, sp.y);
    ctx.stroke();
    for (const car of state.cars) {
      const q = map(car.x, car.y);
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, car.human ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.human) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawTitle(state, bestTotal) {
    ctx.fillStyle = 'rgba(8,12,18,0.45)';
    ctx.fillRect(0, 0, W, H);
    const scale = W / VIEW.width;
    const pw = 640 * scale;
    const ph = 430 * scale;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 - 20 * scale;
    panel(px, py, pw, ph, 0.82);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3d';
    ctx.font = `900 ${Math.round(15 * scale)}px ${FONT}`;
    ctx.fillText('3 LAPS · 4 DRIVERS · ONE FLAG', W / 2, py + 52 * scale);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(64 * scale)}px ${FONT}`;
    ctx.fillText('EMBER CIRCUIT', W / 2, py + 122 * scale);
    ctx.fillStyle = '#c6ccd6';
    ctx.font = `400 ${Math.round(17 * scale)}px ${FONT}`;
    ctx.fillText('A top-down sprint around the old harbour loop.', W / 2, py + 158 * scale);
    ctx.fillText('Out-drive Ember, Moss and Azure. Mind the kerbs.', W / 2, py + 184 * scale);
    ctx.fillStyle = '#8b93a3';
    ctx.font = `600 ${Math.round(15 * scale)}px ${FONT}`;
    ctx.fillText('↑ / W accelerate    ↓ / S brake & reverse    ← → / A D steer', W / 2, py + 232 * scale);
    ctx.fillText('Hold the mouse to steer toward it · P pause · R restart', W / 2, py + 258 * scale);
    if (bestTotal) {
      ctx.fillStyle = '#ffcf3d';
      ctx.font = `700 ${Math.round(15 * scale)}px ${FONT}`;
      ctx.fillText(`YOUR BEST RACE  ${fmtTime(bestTotal)}`, W / 2, py + 292 * scale);
    }
    // Start button.
    const bw = 260 * scale;
    const bh = 56 * scale;
    const bx = (W - bw) / 2;
    const by = py + ph - 92 * scale;
    ctx.fillStyle = '#ffcf3d';
    roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1405';
    ctx.font = `900 ${Math.round(22 * scale)}px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('START RACE', W / 2, by + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `600 ${Math.round(13 * scale)}px ${FONT}`;
    ctx.fillText('or press ENTER', W / 2, by + bh + 26 * scale);
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(8,12,18,0.5)';
    ctx.fillRect(0, 0, W, H);
    const scale = W / VIEW.width;
    const rows = state.results || [];
    const pw = 620 * scale;
    const ph = (150 + rows.length * 52) * scale;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;
    panel(px, py, pw, ph, 0.85);
    ctx.textAlign = 'center';
    const playerRow = rows.find((r) => r.human);
    ctx.fillStyle = playerRow && playerRow.position === 1 ? '#ffcf3d' : '#fff';
    ctx.font = `900 ${Math.round(40 * scale)}px ${FONT}`;
    ctx.fillText(
      playerRow && playerRow.position === 1 ? 'YOU WIN THE EMBER CIRCUIT!' : `YOU FINISH P${playerRow ? playerRow.position : '?'}`,
      W / 2, py + 62 * scale,
    );
    ctx.fillStyle = '#8b93a3';
    ctx.font = `700 ${Math.round(14 * scale)}px ${FONT}`;
    ctx.fillText('RACE RESULTS — 3 LAPS', W / 2, py + 92 * scale);
    rows.forEach((row, i) => {
      const y = py + 122 * scale + i * 52 * scale;
      if (row.human) {
        ctx.fillStyle = 'rgba(255,207,61,0.14)';
        roundRect(px + 16 * scale, y - 30 * scale, pw - 32 * scale, 44 * scale, 8);
        ctx.fill();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = row.position === 1 ? '#ffcf3d' : '#fff';
      ctx.font = `900 ${Math.round(22 * scale)}px ${FONT}`;
      ctx.fillText(`P${row.position}`, px + 36 * scale, y);
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(px + 108 * scale, y - 8 * scale, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${Math.round(20 * scale)}px ${FONT}`;
      ctx.fillText(`${row.name}  #${row.number}`, px + 130 * scale, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c6ccd6';
      ctx.font = `700 ${Math.round(17 * scale)}px ${FONT}`;
      const total = row.total === null ? `${row.laps}/3 laps` : fmtTime(row.total);
      const gap = row.total !== null && row.gap > 0.001 ? `  +${row.gap.toFixed(3)}` : '';
      ctx.fillText(`${total}${gap}`, px + pw - 36 * scale, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b93a3';
      ctx.font = `600 ${Math.round(13 * scale)}px ${FONT}`;
      ctx.fillText(`BEST LAP ${fmtTime(row.bestLap)}`, px + 130 * scale, y + 20 * scale);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(17 * scale)}px ${FONT}`;
    ctx.fillText('Press R or click to race again', W / 2, py + ph - 24 * scale);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,18,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(54 * (W / VIEW.width))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = `600 ${Math.round(17 * (W / VIEW.width))}px ${FONT}`;
    ctx.fillStyle = '#c6ccd6';
    ctx.fillText('P or click to resume', W / 2, H / 2 + 44);
    ctx.textBaseline = 'alphabetic';
  }

  function updateCamera(state, screen) {
    const track = state.track;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      const b = track.bounds;
      const z = Math.min(W / (b.w + 260), H / (b.h + 260));
      cam.zoom += (z - cam.zoom) * 0.08;
      cam.x += (b.x + b.w / 2 - cam.x) * 0.08;
      cam.y += (b.y + b.h / 2 - cam.y) * 0.08;
    } else {
      const player = state.player;
      const targetZoom = 0.62;
      const lookX = player.x + Math.cos(player.angle) * Math.abs(player.speed) * 0.28;
      const lookY = player.y + Math.sin(player.angle) * Math.abs(player.speed) * 0.28;
      cam.zoom += (targetZoom - cam.zoom) * 0.06;
      cam.x += (lookX - cam.x) * 0.12;
      cam.y += (lookY - cam.y) * 0.12;
    }
  }

  function draw(state, screen, bestTotal) {
    updateCamera(state, screen);
    const track = state.track;
    drawGrass(track);
    drawTrack(track);
    drawSkids(state.skids);
    for (const p of state.particles) {
      const q = toScreen(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
      ctx.fillStyle = '#cbb98f';
      ctx.beginPath();
      ctx.arc(q.x, q.y, p.size * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Draw rivals first, player last so the player sits on top.
    const order = [...state.cars].sort((a, b) => (a.human ? 1 : 0) - (b.human ? 1 : 0));
    for (const car of order) drawCar(car);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, bestTotal);
    if (screen === SCREEN_OVER) drawResults(state);
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, resize, toScreen, cam };
}
