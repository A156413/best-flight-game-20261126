// Skyline Courier — Ring Run: the renderer. One canvas, painted every frame:
// a dawn sky over a patchwork valley, mountains on the horizon, the runway
// behind the aircraft, glowing rings and drifting balloons ahead, the courier
// plane in chase view, and a full instrument HUD (altitude, speed, heading,
// attitude, throttle, fuel). No images and no network: every pixel is drawn.
import { HORIZON_Y, RUNWAY_LENGTH } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FIELD_COLOURS = ['#7fae5a', '#a8b95c', '#c2a24d', '#6d9e4f', '#8fae4e', '#b3913f', '#5d9150'];
const RING_GLOW = 'rgba(255, 190, 60, 0.35)';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const scenery = createRandom(20261126);
  // Fixed scenery: clouds, mountain peaks and field tones, drawn from one
  // seed so the valley looks the same every run and only scrolls with flight.
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({
      x: scenery(),
      y: range(scenery, 0.04, 0.36),
      size: range(scenery, 50, 150),
      drift: range(scenery, 0.2, 1),
    });
  }
  const farPeaks = [];
  const nearPeaks = [];
  for (let i = 0; i <= 24; i += 1) {
    farPeaks.push(range(scenery, 0.1, 0.42));
    nearPeaks.push(range(scenery, 0.04, 0.24));
  }
  const fieldTones = [];
  for (let i = 0; i < 64; i += 1) fieldTones.push(Math.floor(scenery() * FIELD_COLOURS.length));

  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    width = w;
    height = h;
  }

  /** Perspective factor: 1 at the aircraft, 0 at the horizon. */
  function factor(z) {
    return 500 / (z + 500);
  }

  /** Screen y of a point `z` metres ahead on the ground. */
  function groundY(z) {
    const horizon = height * HORIZON_Y;
    return horizon + (height - horizon) * factor(z);
  }

  /** Screen x of a valley position `x` (-1..1 across, wider off-screen) at `z`. */
  function groundX(x, z, lane) {
    return width / 2 + (x - lane) * width * 0.62 * factor(z);
  }

  function drawSky(state) {
    const horizon = height * HORIZON_Y;
    const sky = context.createLinearGradient(0, 0, 0, horizon * 1.15);
    sky.addColorStop(0, '#274b7d');
    sky.addColorStop(0.55, '#5d7fb0');
    sky.addColorStop(0.85, '#e8a06a');
    sky.addColorStop(1, '#f7c98a');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, horizon * 1.15);
    // The dawn sun, low over the valley's right shoulder.
    const sunX = width * 0.78;
    const sunY = horizon * 0.62;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 200, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 160, sunY - 160, 320, 320);
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(sunX, sunY, 26, 0, Math.PI * 2);
    context.fill();
    // Clouds drift with heading and distance, slow ones far away.
    context.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (const cloud of clouds) {
      const cx = (((cloud.x - state.heading * 0.0012 - state.distance * 0.00001 * cloud.drift) % 1.25) + 1.25) % 1.25;
      const x = (cx - 0.12) * width;
      const y = cloud.y * height;
      const s = cloud.size;
      context.beginPath();
      context.ellipse(x, y, s, s * 0.32, 0, 0, Math.PI * 2);
      context.ellipse(x + s * 0.55, y + s * 0.08, s * 0.7, s * 0.26, 0, 0, Math.PI * 2);
      context.ellipse(x - s * 0.55, y + s * 0.1, s * 0.6, s * 0.24, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMountains(state) {
    const horizon = height * HORIZON_Y;
    // Two ridges, the far one sliding less with heading than the near one.
    drawRidgeAt(farPeaks, horizon + 2, '#7d8fb5', true, state.heading * 1.4);
    drawRidgeAt(nearPeaks, horizon + 4, '#5b7396', false, state.heading * 3.2);
  }

  function drawRidgeAt(peaks, baseY, colour, snow, shiftPx) {
    const horizon = height * HORIZON_Y;
    context.fillStyle = colour;
    context.beginPath();
    context.moveTo(-20, horizon + 4);
    for (let i = 0; i <= 48; i += 1) {
      const peak = peaks[i % peaks.length];
      const x = (i / 48) * (width + 240) - 120 - ((shiftPx % 240) + 240) % 240 + 120;
      context.lineTo(x, baseY - peak * height * 0.9);
    }
    context.lineTo(width + 20, horizon + 4);
    context.closePath();
    context.fill();
    if (snow) {
      context.fillStyle = 'rgba(255, 250, 240, 0.9)';
      for (let i = 0; i <= 48; i += 4) {
        const peak = peaks[i % peaks.length];
        if (peak < 0.28) continue;
        const x = (i / 48) * (width + 240) - 120 - ((shiftPx % 240) + 240) % 240 + 120;
        const y = baseY - peak * height * 0.9;
        context.beginPath();
        context.moveTo(x - 14, y + 11);
        context.lineTo(x, y);
        context.lineTo(x + 14, y + 11);
        context.lineTo(x + 6, y + 7);
        context.lineTo(x, y + 12);
        context.lineTo(x - 6, y + 7);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawGround(state) {
    const horizon = height * HORIZON_Y;
    // The valley floor: patchwork fields in perspective rows that scroll as
    // the aircraft flies, a river on the right and a road on the left.
    const rows = 16;
    const scroll = Math.floor(state.distance / 130);
    for (let row = 0; row < rows; row += 1) {
      const t0 = row / rows;
      const t1 = (row + 1) / rows;
      const z0 = 60 + (1 - t0) * (1 - t0) * 3200;
      const z1 = 60 + (1 - t1) * (1 - t1) * 3200;
      const y0 = groundY(z0);
      const y1 = groundY(z1);
      const cols = 7;
      for (let col = 0; col < cols; col += 1) {
        const wx0 = -3.5 + col * 1;
        const wx1 = wx0 + 1;
        const tone = fieldTones[(row + scroll + col * 5) % fieldTones.length];
        context.fillStyle = FIELD_COLOURS[tone];
        context.beginPath();
        context.moveTo(groundX(wx0, z0, state.lane), y0);
        context.lineTo(groundX(wx1, z0, state.lane), y0);
        context.lineTo(groundX(wx1, z1, state.lane), y1);
        context.lineTo(groundX(wx0, z1, state.lane), y1);
        context.closePath();
        context.fill();
      }
      // The river winds down the right of the valley.
      const riverCentre = 2.1 + Math.sin((z0 + state.distance) * 0.0009) * 0.7;
      context.fillStyle = '#5fa8c9';
      context.beginPath();
      context.moveTo(groundX(riverCentre - 0.22, z0, state.lane), y0);
      context.lineTo(groundX(riverCentre + 0.22, z0, state.lane), y0);
      context.lineTo(groundX(riverCentre + 0.22, z1, state.lane), y1);
      context.lineTo(groundX(riverCentre - 0.22, z1, state.lane), y1);
      context.closePath();
      context.fill();
      // A country road threads the left fields.
      const roadCentre = -2.2 + Math.sin((z0 + state.distance) * 0.0006) * 0.5;
      context.fillStyle = '#8a7f72';
      context.beginPath();
      context.moveTo(groundX(roadCentre - 0.07, z0, state.lane), y0);
      context.lineTo(groundX(roadCentre + 0.07, z0, state.lane), y0);
      context.lineTo(groundX(roadCentre + 0.07, z1, state.lane), y1);
      context.lineTo(groundX(roadCentre - 0.07, z1, state.lane), y1);
      context.closePath();
      context.fill();
    }
    void horizon;
  }

  function drawRunway(state) {
    const far = RUNWAY_LENGTH - state.distance;
    if (far <= 0) return;
    // The strip the flight starts from, from the aircraft's wheels to its far
    // threshold, drawn in the same perspective as the fields.
    const steps = 14;
    for (let i = 0; i < steps; i += 1) {
      const z0 = (far * i) / steps;
      const z1 = (far * (i + 1)) / steps;
      const y0 = groundY(z0);
      const y1 = groundY(z1);
      context.fillStyle = '#5c6068';
      context.beginPath();
      context.moveTo(groundX(-0.22, z0, state.lane), y0);
      context.lineTo(groundX(0.22, z0, state.lane), y0);
      context.lineTo(groundX(0.22, z1, state.lane), y1);
      context.lineTo(groundX(-0.22, z1, state.lane), y1);
      context.closePath();
      context.fill();
      if (i % 2 === 0) {
        context.fillStyle = '#f5f5f0';
        context.beginPath();
        context.moveTo(groundX(-0.02, z0, state.lane), y0);
        context.lineTo(groundX(0.02, z0, state.lane), y0);
        context.lineTo(groundX(0.02, z1, state.lane), y1);
        context.lineTo(groundX(-0.02, z1, state.lane), y1);
        context.closePath();
        context.fill();
      }
    }
    // Threshold bars and the runway number at the far end.
    const yFar = groundY(far);
    context.fillStyle = '#f5f5f0';
    context.font = `700 ${Math.max(10, 26 * factor(far) + 8)}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('27', width / 2, yFar + 14);
  }

  function ringScreen(ring, state) {
    const f = factor(ring.z);
    const x = width / 2 + (ring.x - state.lane) * width * 0.62 * (0.4 + 0.6 * f);
    const gY = groundY(ring.z);
    const topY = height * HORIZON_Y - height * 0.3 * f;
    const y = gY + (topY - gY) * ring.y;
    const radius = 34 + 150 * f;
    return { x, y, radius, f };
  }

  function drawRings(state) {
    const rings = [...state.ringsAhead].sort((a, b) => b.z - a.z);
    for (const ring of rings) {
      if (ring.z < -50) continue;
      const { x, y, radius, f } = ringScreen(ring, state);
      context.save();
      context.globalAlpha = clamp(0.35 + f, 0.35, 1);
      context.strokeStyle = RING_GLOW;
      context.lineWidth = radius * 0.34;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = ring.hue;
      context.lineWidth = Math.max(3, radius * 0.1);
      context.setLineDash([radius * 0.42, radius * 0.3]);
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = '#ffffff';
      context.lineWidth = Math.max(2, radius * 0.05);
      context.beginPath();
      context.arc(x, y, radius * 0.82, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  function drawBalloons(state) {
    const balloons = [...state.balloons].sort((a, b) => b.z - a.z);
    for (const balloon of balloons) {
      if (balloon.z < -50) continue;
      const f = factor(balloon.z);
      const x = width / 2 + (balloon.x - state.lane) * width * 0.62 * (0.4 + 0.6 * f);
      const gY = groundY(balloon.z);
      const topY = height * HORIZON_Y - height * 0.3 * f;
      const y = gY + (topY - gY) * balloon.y;
      const size = 16 + 74 * f;
      context.save();
      context.globalAlpha = clamp(0.4 + f, 0.4, 1);
      // Envelope: striped panels.
      context.fillStyle = balloon.primary;
      context.beginPath();
      context.ellipse(x, y, size * 0.62, size * 0.72, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = balloon.secondary;
      context.beginPath();
      context.ellipse(x, y, size * 0.2, size * 0.72, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(x, y, size * 0.62, size * 0.72, 0, 0, Math.PI * 2);
      context.stroke();
      // Ropes and basket.
      context.strokeStyle = '#3a2c1e';
      context.lineWidth = Math.max(1, size * 0.03);
      context.beginPath();
      context.moveTo(x - size * 0.4, y + size * 0.5);
      context.lineTo(x - size * 0.16, y + size * 0.95);
      context.moveTo(x + size * 0.4, y + size * 0.5);
      context.lineTo(x + size * 0.16, y + size * 0.95);
      context.stroke();
      context.fillStyle = '#7a5230';
      context.fillRect(x - size * 0.18, y + size * 0.92, size * 0.36, size * 0.26);
      context.restore();
    }
  }

  function drawPlane(state) {
    const px = width / 2;
    const py = height * 0.74 + state.pitch * -14;
    const scale = Math.min(width / 1280, height / 800) * 1.15;
    const blink = state.invulnerable > 0 && Math.floor(state.time * 8) % 2 === 0;
    context.save();
    context.translate(px, py);
    context.rotate(state.roll * 0.5);
    context.scale(scale, scale);
    if (blink) context.globalAlpha = 0.35;
    // Wings: swept, cream with an orange stripe and navigation lights.
    context.fillStyle = '#f4ead8';
    context.beginPath();
    context.moveTo(-14, -6);
    context.lineTo(-128, 18);
    context.lineTo(-122, 34);
    context.lineTo(-10, 22);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(14, -6);
    context.lineTo(128, 18);
    context.lineTo(122, 34);
    context.lineTo(10, 22);
    context.closePath();
    context.fill();
    context.fillStyle = '#e8712a';
    context.fillRect(-128, 16, 118, 7);
    context.fillRect(10, 16, 118, 7);
    context.fillStyle = '#ff3b30';
    context.beginPath();
    context.arc(-126, 26, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2ecc40';
    context.beginPath();
    context.arc(126, 26, 5, 0, Math.PI * 2);
    context.fill();
    // Fuselage: the tail is near the viewer, the nose points away.
    const body = context.createLinearGradient(-16, 0, 16, 0);
    body.addColorStop(0, '#d94f1e');
    body.addColorStop(0.5, '#f2f0e6');
    body.addColorStop(1, '#d94f1e');
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-13, -78);
    context.quadraticCurveTo(0, -92, 13, -78);
    context.lineTo(20, 34);
    context.quadraticCurveTo(0, 46, -20, 34);
    context.closePath();
    context.fill();
    // Canopy and cheatline.
    context.fillStyle = '#2b4a6b';
    context.beginPath();
    context.ellipse(0, -58, 10, 18, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.5)';
    context.beginPath();
    context.ellipse(-3, -64, 4, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8712a';
    context.fillRect(-16, -8, 32, 6);
    // Tailplane and fin, at the near end.
    context.fillStyle = '#f4ead8';
    context.beginPath();
    context.moveTo(-8, 30);
    context.lineTo(-52, 52);
    context.lineTo(-48, 60);
    context.lineTo(-6, 44);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(8, 30);
    context.lineTo(52, 52);
    context.lineTo(48, 60);
    context.lineTo(6, 44);
    context.closePath();
    context.fill();
    context.fillStyle = '#d94f1e';
    context.beginPath();
    context.moveTo(-7, 34);
    context.lineTo(0, 66);
    context.lineTo(7, 34);
    context.closePath();
    context.fill();
    // The spinning prop, seen edge-on as a bright disc at the nose.
    context.fillStyle = 'rgba(220, 230, 240, 0.5)';
    context.beginPath();
    context.ellipse(0, -80, 16, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawHud(state, screen) {
    const pad = 18;
    context.textBaseline = 'alphabetic';
    // Top-left: score, rings, combo.
    context.textAlign = 'left';
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(pad - 8, pad - 6, 250, 102, 12);
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 30px system-ui, sans-serif';
    context.fillText(`SCORE ${Math.floor(state.score)}`, pad, pad + 28);
    context.font = '600 17px system-ui, sans-serif';
    context.fillStyle = '#ffd166';
    context.fillText(`◉ RINGS ${state.rings}    COMBO x${Math.max(1, state.combo)}`, pad, pad + 58);
    context.fillStyle = '#ffffff';
    context.fillText(`DIST ${(state.distance / 1000).toFixed(1)} km`, pad, pad + 84);
    // Top-centre: the clock and the latest message.
    context.textAlign = 'center';
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = Math.floor(state.timeLeft % 60);
    const lowTime = state.timeLeft <= 15 && screen === SCREEN_PLAY;
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(width / 2 - 78, pad - 6, 156, 52, 12);
    context.fill();
    context.fillStyle = lowTime ? '#ff6b5e' : '#ffffff';
    context.font = '700 30px system-ui, sans-serif';
    context.fillText(`${minutes}:${String(seconds).padStart(2, '0')}`, width / 2, pad + 32);
    if (state.message && state.messageTime > 0) {
      context.font = '700 22px system-ui, sans-serif';
      context.fillStyle = '#ffe9a8';
      context.shadowColor = 'rgba(0,0,0,0.6)';
      context.shadowBlur = 6;
      context.fillText(state.message, width / 2, pad + 86);
      context.shadowBlur = 0;
    }
    // Top-right: speed and throttle.
    context.textAlign = 'right';
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(width - pad - 242, pad - 6, 250, 102, 12);
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 30px system-ui, sans-serif';
    context.fillText(`${Math.round(state.speed)} KTS`, width - pad, pad + 28);
    context.font = '600 17px system-ui, sans-serif';
    context.fillStyle = '#9fd8ff';
    context.fillText(`THR ${Math.round(state.throttle * 100)}%`, width - pad, pad + 58);
    context.fillStyle = '#ffffff';
    context.fillText(`LIVES ${'✈'.repeat(Math.max(0, state.lives))}${'·'.repeat(Math.max(0, 3 - state.lives))}`, width - pad, pad + 84);
    // Left: altitude tape.
    context.textAlign = 'left';
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(pad - 8, height * 0.3, 118, 150, 12);
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 15px system-ui, sans-serif';
    context.fillText('ALTITUDE', pad, height * 0.3 + 22);
    context.font = '700 26px system-ui, sans-serif';
    context.fillText(`${Math.round(state.altitude)}`, pad, height * 0.3 + 56);
    context.font = '600 14px system-ui, sans-serif';
    context.fillStyle = '#9fd8ff';
    context.fillText('FEET', pad, height * 0.3 + 78);
    context.fillStyle = '#ffffff';
    context.fillRect(pad, height * 0.3 + 92, 100, 6);
    context.fillStyle = '#ffd166';
    context.fillRect(pad, height * 0.3 + 92, 100 * clamp(state.altitude / 6000, 0, 1), 6);
    context.fillStyle = '#ffffff';
    context.font = '600 14px system-ui, sans-serif';
    context.fillText('0 — 6000 FT', pad, height * 0.3 + 126);
    // Bottom-centre: the compass tape.
    const compassY = height - 26;
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(width / 2 - 190, height - 52, 380, 44, 12);
    context.fill();
    context.save();
    context.beginPath();
    context.rect(width / 2 - 190, height - 52, 380, 44);
    context.clip();
    context.font = '700 16px system-ui, sans-serif';
    context.textAlign = 'center';
    for (let offset = -180; offset <= 180; offset += 15) {
      const heading = (Math.round(state.heading) + offset + 360) % 360;
      const x = width / 2 + offset * 1.05;
      const major = heading % 45 === 0;
      context.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.5)';
      context.lineWidth = major ? 2 : 1;
      context.beginPath();
      context.moveTo(x, height - 46);
      context.lineTo(x, height - (major ? 32 : 38));
      context.stroke();
      if (major) {
        const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[heading] ?? String(heading).padStart(3, '0');
        context.fillStyle = '#ffffff';
        context.fillText(label, x, height - 16);
      }
    }
    context.restore();
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.moveTo(width / 2 - 7, height - 52);
    context.lineTo(width / 2 + 7, height - 52);
    context.lineTo(width / 2, height - 40);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 15px system-ui, sans-serif';
    context.fillText(`HDG ${String(Math.round(state.heading)).padStart(3, '0')}°`, width / 2, height - 58 - 2);
    // Bottom-left: the attitude indicator.
    const ax = pad + 52;
    const ay = height - 118;
    const ar = 44;
    context.save();
    context.beginPath();
    context.arc(ax, ay, ar, 0, Math.PI * 2);
    context.clip();
    context.translate(ax, ay);
    context.rotate(-state.roll * 0.5);
    context.translate(0, state.pitch * 18);
    context.fillStyle = '#3f7fc1';
    context.fillRect(-ar - 4, -ar - 4, (ar + 4) * 2, ar + 4);
    context.fillStyle = '#8a6b46';
    context.fillRect(-ar - 4, 0, (ar + 4) * 2, ar + 4);
    context.fillStyle = '#ffffff';
    context.fillRect(-ar - 4, -1.5, (ar + 4) * 2, 3);
    context.restore();
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(ax, ay, ar, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.moveTo(ax - 14, ay);
    context.lineTo(ax + 14, ay);
    context.lineTo(ax, ay + 7);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 13px system-ui, sans-serif';
    context.textAlign = 'center';
    context.fillText('ATTITUDE', ax, ay + ar + 16);
    // Bottom-right: the fuel gauge.
    const fx = width - pad - 150;
    const fy = height - 118;
    context.fillStyle = 'rgba(10, 20, 35, 0.55)';
    roundRect(fx - 12, fy - 34, 174, 96, 12);
    context.fill();
    context.fillStyle = '#ffffff';
    context.font = '700 15px system-ui, sans-serif';
    context.textAlign = 'left';
    context.fillText('FUEL', fx, fy - 12);
    context.fillStyle = state.fuel < 20 ? '#ff6b5e' : '#2ecc71';
    context.fillRect(fx, fy, 150 * clamp(state.fuel / 100, 0, 1), 14);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.strokeRect(fx, fy, 150, 14);
    context.fillStyle = '#ffffff';
    context.font = '600 14px system-ui, sans-serif';
    context.fillText(`${Math.round(state.fuel)}% — rings refuel`, fx, fy + 40);
    // The reticle the pilot aims with.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(width / 2, height * 0.46, 14, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(width / 2 - 22, height * 0.46);
    context.lineTo(width / 2 - 8, height * 0.46);
    context.moveTo(width / 2 + 8, height * 0.46);
    context.lineTo(width / 2 + 22, height * 0.46);
    context.moveTo(width / 2, height * 0.46 - 22);
    context.lineTo(width / 2, height * 0.46 - 8);
    context.moveTo(width / 2, height * 0.46 + 8);
    context.lineTo(width / 2, height * 0.46 + 22);
    context.stroke();
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(8, 16, 30, 0.45)';
    context.fillRect(0, 0, width, height);
    context.textAlign = 'center';
    context.fillStyle = '#ffffff';
    context.font = '700 64px system-ui, sans-serif';
    context.shadowColor = 'rgba(0,0,0,0.55)';
    context.shadowBlur = 14;
    context.fillText('SKYLINE COURIER', width / 2, 118);
    context.font = '700 30px system-ui, sans-serif';
    context.fillStyle = '#ffd166';
    context.fillText('— RING RUN —', width / 2, 162);
    context.shadowBlur = 0;
    context.font = '600 20px system-ui, sans-serif';
    context.fillStyle = '#ffffff';
    context.fillText('Dawn mail run over the valley: thread the glowing rings,', width / 2, 208);
    context.fillText('dodge the balloons, and mind the mountains. Rings refuel you.', width / 2, 236);
    context.fillStyle = 'rgba(10, 20, 35, 0.72)';
    roundRect(width / 2 - 330, 268, 660, 150, 14);
    context.fill();
    context.font = '600 19px system-ui, sans-serif';
    context.fillStyle = '#ffffff';
    context.fillText('← → or A / D — bank      ↑ ↓ — climb & descend', width / 2, 306);
    context.fillText('W / S — throttle      SPACE — start & pause', width / 2, 338);
    context.fillText('Mouse drag steers too. 120 seconds, 3 lives, rings pay 100 × combo.', width / 2, 370);
    context.fillText(`BEST SCORE  ${best}`, width / 2, 400);
    context.font = '700 26px system-ui, sans-serif';
    context.fillStyle = '#ffe9a8';
    const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
    context.globalAlpha = pulse;
    context.fillText('PRESS SPACE OR CLICK TO FLY', width / 2, height - 96);
    context.globalAlpha = 1;
  }

  function drawPaused() {
    context.fillStyle = 'rgba(8, 16, 30, 0.55)';
    context.fillRect(0, 0, width, height);
    context.textAlign = 'center';
    context.fillStyle = '#ffffff';
    context.font = '700 52px system-ui, sans-serif';
    context.fillText('PAUSED', width / 2, height / 2 - 10);
    context.font = '600 22px system-ui, sans-serif';
    context.fillText('Press P or Space to keep flying', width / 2, height / 2 + 34);
  }

  function drawOver(state, best) {
    context.fillStyle = 'rgba(8, 16, 30, 0.6)';
    context.fillRect(0, 0, width, height);
    context.textAlign = 'center';
    context.fillStyle = '#ffd166';
    context.font = '700 46px system-ui, sans-serif';
    context.fillText('FLIGHT COMPLETE', width / 2, 168);
    context.fillStyle = '#ffffff';
    context.font = '600 21px system-ui, sans-serif';
    context.fillText(state.overReason || 'The run is scored.', width / 2, 210);
    context.fillStyle = 'rgba(10, 20, 35, 0.78)';
    roundRect(width / 2 - 280, 248, 560, 210, 14);
    context.fill();
    context.font = '700 34px system-ui, sans-serif';
    context.fillStyle = '#ffffff';
    context.fillText(`SCORE  ${Math.floor(state.score)}`, width / 2, 300);
    context.font = '600 21px system-ui, sans-serif';
    context.fillStyle = '#9fd8ff';
    context.fillText(`Rings threaded  ${state.rings}      Best combo  x${state.bestCombo}`, width / 2, 344);
    context.fillText(`Distance flown  ${(state.distance / 1000).toFixed(1)} km`, width / 2, 378);
    context.fillStyle = '#ffd166';
    context.fillText(`BEST  ${Math.max(best, Math.floor(state.score))}`, width / 2, 420);
    context.fillStyle = '#ffe9a8';
    context.font = '700 24px system-ui, sans-serif';
    const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
    context.globalAlpha = pulse;
    context.fillText('PRESS SPACE TO FLY AGAIN', width / 2, height - 110);
    context.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    resize();
    drawSky(state);
    drawMountains(state);
    drawGround(state);
    drawRunway(state);
    drawRings(state);
    drawBalloons(state);
    drawPlane(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen);
      drawTitle(state, best);
    } else if (screen === SCREEN_PLAY) {
      drawHud(state, screen);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, screen);
      drawPaused();
    } else if (screen === SCREEN_OVER) {
      drawHud(state, screen);
      drawOver(state, best);
    }
  }

  return { draw, resize };
}
