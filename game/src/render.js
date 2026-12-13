// Lantern Tide — all canvas drawing: harbour scene, fisher, HUD and panels.
// Pure presentation: reads game state G, never mutates gameplay (except the
// clickable-button list it rebuilds each frame for main.js hit-testing).
(function () {
  'use strict';
  const LT = (window.LT = window.LT || {});
  const { clamp, lerp } = LT;
  const W = 1280, H = 720, HORIZON = 428, DECK_Y = 552;
  LT.W = W; LT.H = H; LT.HORIZON = HORIZON; LT.DECK_Y = DECK_Y;

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
  }
  function paletteAt(t) {
    const P = LT.PALETTES;
    let i = 0;
    while (i < P.length - 2 && t > P[i + 1].t) i++;
    const a = P[i], b = P[i + 1];
    const f = clamp((t - a.t) / Math.max(0.0001, b.t - a.t), 0, 1);
    const out = {};
    for (const k of Object.keys(a)) if (k !== 't') out[k] = mix(a[k], b[k], f);
    return out;
  }
  LT.paletteAt = paletteAt;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, s, x, y, size, color, align, weight, font) {
    ctx.font = `${weight || 600} ${size}px ${font || '"Segoe UI", system-ui, sans-serif'}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function button(ctx, G, x, y, w, h, label, action, opts) {
    opts = opts || {};
    const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    ctx.save();
    if (opts.primary) {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, hover ? '#ffc46b' : '#f5a94b');
      g.addColorStop(1, hover ? '#f08c3a' : '#dd7c2e');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = hover ? 'rgba(255,226,180,0.28)' : 'rgba(16,24,43,0.55)';
    }
    rr(ctx, x, y, w, h, 9); ctx.fill();
    ctx.strokeStyle = opts.primary ? 'rgba(120,60,10,0.55)' : 'rgba(255,220,170,0.45)';
    ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 15,
      opts.disabled ? 'rgba(244,234,216,0.4)' : (opts.primary ? '#3a1f08' : '#f7ecd6'), 'center', 700);
    ctx.restore();
    if (!opts.disabled) G.buttons.push({ x, y, w, h, action });
  }

  // ---- scenery ------------------------------------------------------------
  function drawSky(ctx, G, pal) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 6);
    g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 6);

    // Sun travels an arc; at dusk it sinks into the harbour mouth.
    const sunX = lerp(308, 1010, G.dayT);
    const sunY = HORIZON - 26 - Math.sin(G.dayT * Math.PI) * 268;
    G._sun = { x: sunX, y: sunY };
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,226,160,0.85)');
    glow.addColorStop(0.25, 'rgba(255,196,120,0.35)');
    glow.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(sunX - 8, sunY - 9, 22, 0, Math.PI * 2); ctx.fill();

    // Stars fade in as dusk deepens.
    if (G.dayT > 0.8) {
      ctx.fillStyle = `rgba(255,246,220,${(G.dayT - 0.8) * 3.2})`;
      for (const s of G.stars) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
      // Crescent moon, top right (sky-coloured bite, no transparent hole).
      ctx.fillStyle = '#f6ecd2';
      ctx.beginPath(); ctx.arc(1112, 104, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.skyTop;
      ctx.beginPath(); ctx.arc(1125, 96, 21, 0, Math.PI * 2); ctx.fill();
    }

    // Drifting clouds (seeded layout, slow parallax drift).
    ctx.fillStyle = pal.cloud;
    for (const c of G.clouds) {
      const cx = ((c.x + G.time * c.v) % (W + 360)) - 180;
      ctx.globalAlpha = c.a * 0.82;
      for (const [dx, dy, r] of c.puffs) {
        ctx.beginPath();
        ctx.ellipse(cx + dx, c.y + dy, r * 1.55, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + dx * 0.7, c.y + dy - r * 0.34, r * 0.95, r * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Gulls.
    ctx.strokeStyle = 'rgba(20,30,50,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const b of G.birds) {
      const bx = ((b.x + G.time * b.v) % (W + 120)) - 60;
      const by = b.y + Math.sin(G.time * 1.3 + b.ph) * 6;
      const flap = Math.sin(G.time * 7 + b.ph) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
      ctx.stroke();
    }
  }

  function drawHarbour(ctx, G, pal) {
    ctx.fillStyle = pal.silhouette;
    // Far headland, left.
    ctx.beginPath();
    ctx.moveTo(0, HORIZON); ctx.lineTo(0, 372);
    ctx.quadraticCurveTo(120, 330, 250, 362);
    ctx.quadraticCurveTo(360, 388, 470, HORIZON);
    ctx.closePath(); ctx.fill();
    // Harbour town rooftops, centre-left.
    const houses = [[392, 386, 44, 42], [440, 372, 38, 56], [482, 390, 50, 38], [536, 378, 36, 50], [576, 392, 46, 36]];
    for (const [x, y, w, h] of houses) {
      ctx.fillRect(x, y, w, h);
      ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + w / 2, y - 16); ctx.lineTo(x + w + 3, y); ctx.closePath(); ctx.fill();
    }
    // Crane.
    ctx.fillRect(648, 330, 9, 98);
    ctx.save(); ctx.translate(652, 334); ctx.rotate(-0.32); ctx.fillRect(0, -4, 118, 7); ctx.restore();
    ctx.fillRect(742, 300, 2.5, 52); ctx.fillRect(736, 350, 14, 10);
    // Moored boats.
    for (const [x, s] of [[700, 1], [806, 0.8], [905, 1.15]]) {
      ctx.beginPath();
      ctx.moveTo(x - 34 * s, HORIZON - 4); ctx.lineTo(x + 38 * s, HORIZON - 4);
      ctx.lineTo(x + 26 * s, HORIZON + 8); ctx.lineTo(x - 22 * s, HORIZON + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 2, HORIZON - 58 * s, 3.5, 54 * s);
      ctx.beginPath();
      ctx.moveTo(x + 3, HORIZON - 56 * s); ctx.lineTo(x + 3, HORIZON - 8); ctx.lineTo(x + 26 * s, HORIZON - 8);
      ctx.closePath(); ctx.fill();
    }
    // Lighthouse on the right point, lamp lit from afternoon on.
    const lx = 1152;
    ctx.beginPath();
    ctx.moveTo(lx - 46, HORIZON + 4); ctx.quadraticCurveTo(lx, 396, lx + 62, HORIZON + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(lx - 13, 300, 26, 108);
    ctx.fillRect(lx - 17, 284, 34, 18);
    ctx.beginPath(); ctx.moveTo(lx - 20, 284); ctx.lineTo(lx, 262); ctx.lineTo(lx + 20, 284); ctx.closePath(); ctx.fill();
    const lampOn = clamp((G.dayT - 0.62) / 0.3, 0, 1);
    if (lampOn > 0.02) {
      const beamA = 0.16 * lampOn * (0.75 + 0.25 * Math.sin(G.time * 0.7));
      const bg = ctx.createLinearGradient(lx, 293, lx - 430, 360);
      bg.addColorStop(0, `rgba(255,230,160,${beamA})`);
      bg.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(lx, 288); ctx.lineTo(lx - 430, 322); ctx.lineTo(lx - 430, 398); ctx.lineTo(lx, 300);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,238,180,${0.35 + 0.65 * lampOn})`;
      ctx.fillRect(lx - 8, 287, 16, 12);
    }
    // Town windows warm up at dusk.
    if (G.dayT > 0.66) {
      ctx.fillStyle = `rgba(255,205,120,${clamp((G.dayT - 0.66) * 2.4, 0, 0.95)})`;
      for (const [x, y] of G.windows) ctx.fillRect(x, y, 5, 7);
    }
  }

  function drawWater(ctx, G, pal) {
    const g = ctx.createLinearGradient(0, HORIZON, 0, H);
    g.addColorStop(0, pal.waterTop); g.addColorStop(1, pal.waterBot);
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
    // Sun glitter path.
    if (G._sun) {
      for (let i = 0; i < 46; i++) {
        const y = HORIZON + 8 + i * 6.4;
        const spread = 26 + i * 3.4;
        const wob = Math.sin(G.time * 2.1 + i * 1.7) * spread * 0.4;
        const w = 14 + ((i * 37) % 40) + i * 0.8;
        ctx.fillStyle = `rgba(255,214,150,${0.34 - i * 0.005})`;
        rr(ctx, G._sun.x + wob - w / 2, y, w, 3, 2); ctx.fill();
      }
    }
    // Animated wave strokes, denser near the viewer.
    ctx.lineCap = 'round';
    for (let row = 0; row < 15; row++) {
      const y = HORIZON + 14 + row * 19 + Math.sin(G.time * 1.4 + row) * 2;
      const n = 7 + row;
      for (let i = 0; i < n; i++) {
        const seed = row * 131 + i * 57;
        const x = ((seed * 73) % W + G.time * (6 + row * 1.6) * (row % 2 ? 1 : -1) + W * 2) % W;
        const len = 22 + (seed % 46) + row * 2.2;
        ctx.strokeStyle = `rgba(230,246,252,${0.05 + row * 0.011})`;
        ctx.lineWidth = 1.6 + row * 0.14;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len / 2, y - 3 - row * 0.2, x + len, y);
        ctx.stroke();
      }
    }
    // Ripples (bobber rings, splashes settling).
    for (const r of G.ripples) {
      ctx.strokeStyle = `rgba(240,250,255,${r.a})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // A fish silhouette with species colours. len = nose-to-tail px, flip: head left.
  function fishShape(ctx, x, y, len, sp, flip, alpha, wiggle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const hgt = len * (sp.id === 'moonfish' ? 0.62 : sp.id === 'conger' ? 0.2 : 0.38);
    const bend = Math.sin(wiggle || 0) * len * 0.05;
    // Tail.
    ctx.fillStyle = sp.stripe;
    ctx.beginPath();
    ctx.moveTo(-len * 0.32, bend * 0.4);
    ctx.lineTo(-len * 0.55, -hgt * 0.62 + bend);
    ctx.lineTo(-len * 0.47, bend * 0.7);
    ctx.lineTo(-len * 0.55, hgt * 0.62 + bend);
    ctx.closePath(); ctx.fill();
    // Body.
    const bg = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
    bg.addColorStop(0, sp.color); bg.addColorStop(0.62, sp.color); bg.addColorStop(1, sp.belly);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.18, -hgt * 0.58, -len * 0.18, -hgt * 0.34 + bend * 0.3);
    ctx.quadraticCurveTo(-len * 0.4, -hgt * 0.1 + bend * 0.5, -len * 0.36, bend * 0.4);
    ctx.quadraticCurveTo(-len * 0.4, hgt * 0.16 + bend * 0.5, -len * 0.14, hgt * 0.36);
    ctx.quadraticCurveTo(len * 0.2, hgt * 0.56, len * 0.5, 0);
    ctx.fill();
    // Stripes / markings.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = sp.stripe; ctx.globalAlpha *= 0.55;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(len * (0.22 - i * 0.16), 0); ctx.rotate(0.35);
      ctx.fillRect(-len * 0.028, -hgt * 0.6, len * 0.056, hgt * 1.2);
      ctx.restore();
    }
    ctx.restore();
    // Dorsal + pectoral fins.
    ctx.fillStyle = sp.stripe; ctx.globalAlpha = (alpha == null ? 1 : alpha) * 0.85;
    ctx.beginPath();
    ctx.moveTo(len * 0.12, -hgt * 0.42);
    ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.78, -len * 0.22, -hgt * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(len * 0.16, hgt * 0.18);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.55, -len * 0.08, hgt * 0.3);
    ctx.closePath(); ctx.fill();
    // Gill + eye + mouth.
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = 'rgba(10,25,35,0.35)'; ctx.lineWidth = Math.max(1.4, len * 0.016);
    ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#10202c';
    ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.14, Math.max(2, len * 0.035), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(len * 0.375, -hgt * 0.19, Math.max(0.9, len * 0.014), 0, Math.PI * 2); ctx.fill();
    if (sp.glow) {
      const gg = ctx.createRadialGradient(len * 0.42, hgt * 0.3, 1, len * 0.42, hgt * 0.3, len * 0.34);
      gg.addColorStop(0, 'rgba(140,255,220,0.95)'); gg.addColorStop(1, 'rgba(140,255,220,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(len * 0.42, hgt * 0.3, len * 0.34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  LT.fishShape = fishShape;

  function drawShadows(ctx, G) {
    for (const f of G.shadowFish) {
      const sp = LT.SPECIES[f.sp];
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#0a2233';
      ctx.translate(f.x, f.y);
      ctx.scale(f.dir, 1);
      const len = f.len, wig = Math.sin(G.time * 6 + f.ph) * len * 0.05;
      ctx.beginPath();
      ctx.moveTo(len * 0.5, 0);
      ctx.quadraticCurveTo(0, -len * 0.2, -len * 0.36, wig * 0.4);
      ctx.lineTo(-len * 0.56, -len * 0.2 + wig);
      ctx.lineTo(-len * 0.5, wig * 0.6);
      ctx.lineTo(-len * 0.56, len * 0.2 + wig);
      ctx.lineTo(-len * 0.36, wig * 0.4);
      ctx.quadraticCurveTo(0, len * 0.2, len * 0.5, 0);
      ctx.fill();
      ctx.restore();
      if (sp && sp.glow) {
        ctx.fillStyle = 'rgba(140,255,220,0.5)';
        ctx.beginPath(); ctx.arc(f.x + f.dir * len * 0.4, f.y + 4, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawPier(ctx, G) {
    // Posts into the water.
    ctx.fillStyle = '#4a3524';
    for (const x of [36, 150, 262, 374]) {
      ctx.fillRect(x, DECK_Y - 6, 17, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, DECK_Y + 44 + Math.sin(G.time * 2 + x) * 2, 17, 3);
      ctx.fillStyle = '#4a3524';
    }
    // Deck planks with perspective lip.
    const deckG = ctx.createLinearGradient(0, DECK_Y - 16, 0, DECK_Y + 26);
    deckG.addColorStop(0, '#8a6238'); deckG.addColorStop(1, '#5f4023');
    ctx.fillStyle = deckG;
    ctx.beginPath();
    ctx.moveTo(-10, DECK_Y - 14); ctx.lineTo(452, DECK_Y - 14);
    ctx.lineTo(478, DECK_Y + 22); ctx.lineTo(-10, DECK_Y + 22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,24,10,0.5)'; ctx.lineWidth = 2;
    for (let x = 6; x < 460; x += 42) {
      ctx.beginPath(); ctx.moveTo(x, DECK_Y - 14); ctx.lineTo(x + 8, DECK_Y + 22); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,214,160,0.35)';
    ctx.beginPath(); ctx.moveTo(-10, DECK_Y - 14); ctx.lineTo(452, DECK_Y - 14); ctx.stroke();

    // Crates, bucket of the day's catch, coiled rope.
    ctx.fillStyle = '#7a5636'; ctx.fillRect(58, DECK_Y - 58, 62, 44);
    ctx.fillStyle = '#8f6a42'; ctx.fillRect(72, DECK_Y - 94, 50, 38);
    ctx.strokeStyle = 'rgba(40,24,10,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(58, DECK_Y - 58, 62, 44); ctx.strokeRect(72, DECK_Y - 94, 50, 38);
    ctx.beginPath(); ctx.moveTo(58, DECK_Y - 58); ctx.lineTo(120, DECK_Y - 14);
    ctx.moveTo(120, DECK_Y - 58); ctx.lineTo(58, DECK_Y - 14); ctx.stroke();
    // Bucket (fills with fish tails as the basket grows).
    const bx = 412, by = DECK_Y - 14;
    ctx.fillStyle = '#37586e';
    ctx.beginPath(); ctx.moveTo(bx - 26, by - 40); ctx.lineTo(bx + 26, by - 40);
    ctx.lineTo(bx + 20, by); ctx.lineTo(bx - 20, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4d7694'; ctx.fillRect(bx - 27, by - 44, 54, 7);
    const tails = Math.min(4, G.basketCount);
    for (let i = 0; i < tails; i++) {
      const sp = G.catches[G.catches.length - 1 - i];
      if (sp) fishShape(ctx, bx - 14 + i * 10, by - 48 - (i % 2) * 5, 34, sp.species, i % 2 === 0, 1, G.time * 3 + i);
    }
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(196, DECK_Y - 18, 30, 9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(196, DECK_Y - 22, 21, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

    // Lantern post — the heart of the pier after dark.
    const lx = 150, topY = DECK_Y - 208;
    ctx.fillStyle = '#3d2a1a'; ctx.fillRect(lx - 5, topY + 26, 10, DECK_Y - topY - 40);
    ctx.fillRect(lx - 5, topY + 22, 52, 8);
    const glowAmt = LT.UPGRADES[3].glow[G.upgrades.lantern] * (0.25 + 0.75 * clamp(G.dayT * 1.15, 0, 1));
    const flicker = 1 + Math.sin(G.time * 11) * 0.04 + Math.sin(G.time * 23) * 0.03;
    const lg = ctx.createRadialGradient(lx + 42, topY + 52, 4, lx + 42, topY + 52, 260 * glowAmt * flicker);
    lg.addColorStop(0, `rgba(255,196,110,${0.72 * glowAmt})`);
    lg.addColorStop(0.4, `rgba(255,170,90,${0.3 * glowAmt})`);
    lg.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lx + 42 - 230, topY + 52 - 230, 460, 460);
    // Lantern body.
    ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(lx + 42, topY + 30); ctx.lineTo(lx + 42, topY + 40); ctx.stroke();
    ctx.fillStyle = '#2c1e12';
    ctx.beginPath(); ctx.moveTo(lx + 26, topY + 44); ctx.lineTo(lx + 58, topY + 44);
    ctx.lineTo(lx + 50, topY + 34); ctx.lineTo(lx + 34, topY + 34); ctx.closePath(); ctx.fill();
    const lampG = ctx.createRadialGradient(lx + 42, topY + 58, 2, lx + 42, topY + 58, 20);
    lampG.addColorStop(0, '#fff3c8'); lampG.addColorStop(1, '#f59a3c');
    ctx.fillStyle = lampG;
    rr(ctx, lx + 30, topY + 44, 24, 30, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(44,30,18,0.8)'; ctx.lineWidth = 2;
    rr(ctx, lx + 30, topY + 44, 24, 30, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx + 42, topY + 44); ctx.lineTo(lx + 42, topY + 74); ctx.stroke();
    ctx.fillStyle = '#2c1e12'; ctx.fillRect(lx + 28, topY + 74, 28, 5);
  }

  // Rod geometry shared by fisher + line drawing.
  function rodTip(G) {
    const bend = G.rodBend; // 0 relaxed .. 1 fully loaded
    const swing = G.rodSwing; // -1 back-cast .. 1 forward flick
    return {
      x: 468 + swing * 46 + bend * 26,
      y: 398 - swing * 52 + bend * 66,
      handX: 332, handY: 468,
    };
  }
  LT.rodTip = rodTip;

  function drawFisher(ctx, G) {
    const x = 288, feet = DECK_Y - 14;
    const bob = Math.sin(G.time * 1.8) * 1.6;
    const lean = G.rodBend * 7 + (G.state === 'charge' ? -4 : 0);
    ctx.save();
    ctx.translate(x + lean, feet + bob);
    // Legs + boots.
    ctx.fillStyle = '#33475e';
    ctx.fillRect(-13, -58, 11, 52); ctx.fillRect(4, -58, 11, 52);
    ctx.fillStyle = '#22303f';
    ctx.fillRect(-16, -9, 17, 9); ctx.fillRect(2, -9, 19, 9);
    // Coat.
    const coat = ctx.createLinearGradient(0, -128, 0, -50);
    coat.addColorStop(0, '#2e7d7b'); coat.addColorStop(1, '#1f5c5e');
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-19, -52); ctx.quadraticCurveTo(-23, -104, -13, -124);
    ctx.lineTo(15, -124); ctx.quadraticCurveTo(24, -100, 20, -52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,160,0.85)';
    ctx.fillRect(-2, -122, 4, 66);
    // Scarf.
    ctx.fillStyle = '#c94f3d';
    rr(ctx, -13, -132, 30, 11, 5); ctx.fill();
    ctx.save(); ctx.translate(-12, -124); ctx.rotate(0.24 + Math.sin(G.time * 2.4) * 0.06);
    rr(ctx, -4, 0, 9, 30, 4); ctx.fill(); ctx.restore();
    // Head + hat.
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath(); ctx.arc(2, -142, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3d24';
    ctx.beginPath(); ctx.arc(2, -148, 14, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#d9a94f';
    ctx.beginPath(); ctx.ellipse(2, -152, 25, 6, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -157, 14, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b03a2e'; ctx.fillRect(-12, -156, 28, 4);
    // Eye + smile (profile-ish, facing the water).
    ctx.fillStyle = '#2a1c12';
    ctx.beginPath(); ctx.arc(10, -143, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(9, -136, 4.5, 0.3, 1.7); ctx.stroke();
    ctx.restore();

    // Arms + rod (drawn in world space so hands meet the handle).
    const tip = rodTip(G);
    const shX = x + lean + 12, shY = feet - 116 + bob;
    ctx.strokeStyle = '#256a68'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(shX, shY);
    ctx.quadraticCurveTo(shX + 26, shY + 26, tip.handX + 8, tip.handY - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(shX - 4, shY + 6);
    ctx.quadraticCurveTo(shX + 16, shY + 40, tip.handX - 6, tip.handY + 12); ctx.stroke();
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath(); ctx.arc(tip.handX + 8, tip.handY - 6, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tip.handX - 6, tip.handY + 12, 6.5, 0, Math.PI * 2); ctx.fill();
    // Rod blank: quadratic curve bowing under load.
    const buttX = tip.handX - 26, buttY = tip.handY + 26;
    const midX = (buttX + tip.x) / 2 + G.rodBend * 10;
    const midY = (buttY + tip.y) / 2 - 16 + G.rodBend * 30;
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(buttX, buttY);
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = '#a87c44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(buttX, buttY);
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
    // Reel.
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(tip.handX - 2, tip.handY + 16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a6470';
    ctx.beginPath(); ctx.arc(tip.handX - 2, tip.handY + 16, 4, 0, Math.PI * 2); ctx.fill();
    if (G.reeling) {
      const a = G.time * 22;
      ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(tip.handX - 2, tip.handY + 16);
      ctx.lineTo(tip.handX - 2 + Math.cos(a) * 13, tip.handY + 16 + Math.sin(a) * 13); ctx.stroke();
    }
    return tip;
  }

  function drawLine(ctx, G, tip) {
    const inWater = ['wait', 'bite'].includes(G.state);
    const fighting = G.state === 'fight' || (G.panel && G.fish);
    if (G.state === 'aim' || G.state === 'charge') {
      // Short dangling line + bobber at the rod tip while aiming.
      const sway = Math.sin(G.time * 2.2) * 7;
      ctx.strokeStyle = 'rgba(245,250,255,0.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(tip.x + 14, tip.y + 44, tip.x + 8 + sway, tip.y + 82); ctx.stroke();
      drawBobber(ctx, tip.x + 8 + sway, tip.y + 88, 0);
      // Aim rings on the water.
      const ax = G.aimX, ay = G.waterY(ax);
      for (let i = 0; i < 3; i++) {
        const r = 16 + i * 15 + Math.sin(G.time * 3 - i) * 3;
        ctx.strokeStyle = `rgba(255,224,160,${0.65 - i * 0.18})`; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(ax, ay, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
      }
      text(ctx, G.zoneName(ax), ax, ay + 34, 14, 'rgba(255,236,200,0.9)', 'center', 700);
      return;
    }
    if (G.state === 'cast') {
      const b = G.bobber;
      ctx.strokeStyle = 'rgba(245,250,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) - 30, b.x, b.y); ctx.stroke();
      drawBobber(ctx, b.x, b.y, 0.4);
      return;
    }
    if (inWater || (G.panel && !G.fish && G.bobberOut)) {
      const b = G.bobber;
      const sag = 46;
      ctx.strokeStyle = 'rgba(245,250,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag * 0.4, b.x, b.y - 6); ctx.stroke();
      drawBobber(ctx, b.x, b.y, G.bobberDip);
      if (G.state === 'bite') {
        const pulse = 1 + Math.sin(G.time * 16) * 0.16;
        ctx.save(); ctx.translate(b.x, b.y - 66); ctx.scale(pulse, pulse);
        ctx.fillStyle = '#ffcf4d';
        ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a85d12'; ctx.lineWidth = 3; ctx.stroke();
        text(ctx, '!', 0, 2, 30, '#7a3c08', 'center', 900);
        ctx.restore();
      }
      return;
    }
    if (fighting && G.fish) {
      const f = G.fishPos;
      const tension = G.fish.tension / G.lineCapacity();
      // Taut line, slight vibration under load.
      const vib = tension > 0.72 ? Math.sin(G.time * 60) * 1.6 : 0;
      ctx.strokeStyle = tension > 0.85 ? 'rgba(255,170,150,0.95)' : 'rgba(245,250,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      const sagY = lerp(38, 2, clamp(tension * 1.6, 0, 1));
      ctx.quadraticCurveTo((tip.x + f.x) / 2, (tip.y + f.y) / 2 + sagY + vib, f.x, f.y);
      ctx.stroke();
      // The fish itself, leaping at the line's end.
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.translate(f.len * 0.46, 0); // mouth (head tip) sits on the line end
      fishShape(ctx, 0, 0, f.len, G.fish.species, true, 1, G.time * 14);
      ctx.restore();
      // Hook glint at the mouth.
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBobber(ctx, x, y, dip) {
    ctx.save(); ctx.translate(x, y + (dip || 0) * 10);
    ctx.fillStyle = '#f4f0e6';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8402e';
    ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.6, -19, 3.2, 11);
    ctx.fillStyle = '#ffcf4d'; ctx.beginPath(); ctx.arc(0, -20, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,55,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawParticles(ctx, G) {
    for (const p of G.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD & meters -------------------------------------------------------
  function drawHUD(ctx, G) {
    ctx.save();
    ctx.fillStyle = 'rgba(13,20,36,0.62)';
    rr(ctx, 16, 14, 806, 56, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    const clock = G.clockText();
    text(ctx, `🏮 Day ${G.day}`, 34, 43, 21, '#ffe2ae', 'left', 800, 'Georgia, serif');
    text(ctx, `${G.phaseName()} · ${clock}`, 168, 43, 18, '#f7ecd6', 'left', 700);
    // Day progress arc-bar.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rr(ctx, 340, 36, 118, 13, 6); ctx.fill();
    const dg = ctx.createLinearGradient(340, 0, 458, 0);
    dg.addColorStop(0, '#f6a96b'); dg.addColorStop(0.5, '#ffe9a8'); dg.addColorStop(1, '#f07f52');
    ctx.fillStyle = dg;
    if (G.dayT > 0.01) { rr(ctx, 340, 36, Math.max(13, 118 * G.dayT), 13, 6); ctx.fill(); }
    text(ctx, '☀', 334, 43, 13, '#ffd9a0', 'right', 700);
    text(ctx, '🌙', 466, 43, 13, '#cfd8ff', 'left', 700);
    text(ctx, `🪙 ${G.coins}`, 502, 43, 19, '#ffd970', 'left', 800);
    text(ctx, `🐟 × ${G.catches.length}`, 596, 43, 19, '#bfe8ff', 'left', 800);
    text(ctx, `🧺 ${G.basketValue()}c`, 692, 43, 19, '#ffc9a3', 'left', 800);
    ctx.restore();

    // Top-right buttons.
    const bw = 104, gap = 8, x0 = W - 16 - bw * 4 - gap * 3;
    button(ctx, G, x0, 14, bw, 40, '📖 Log (L)', 'log');
    button(ctx, G, x0 + (bw + gap), 14, bw, 40, '🏪 Shop (B)', 'shop');
    button(ctx, G, x0 + (bw + gap) * 2, 14, bw, 40, '❓ Help (H)', 'help');
    button(ctx, G, x0 + (bw + gap) * 3, 14, bw, 40, G.muted ? '🔇 Muted' : '🔊 Sound', 'mute');

    // Context hint bar.
    if (G.hint) {
      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      const w = ctx.measureText(G.hint).width + 44;
      ctx.fillStyle = 'rgba(13,20,36,0.58)';
      rr(ctx, (W - w) / 2, H - 48, w, 36, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,0.3)'; ctx.stroke();
      text(ctx, G.hint, W / 2, H - 29, 16, '#f7ecd6', 'center', 600);
    }
    // Toast message.
    if (G.message && G.time < G.message.until) {
      const a = clamp((G.message.until - G.time) / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      const my = G.state === 'fight' && !G.panel ? 248 : 104;
      text(ctx, G.message.text, W / 2, my, 30, '#fff3d6', 'center', 800, 'Georgia, serif');
      if (G.message.sub) text(ctx, G.message.sub, W / 2, my + 32, 17, '#ffe2ae', 'center', 600);
      ctx.restore();
    }
    if (G.paused) {
      ctx.fillStyle = 'rgba(8,12,24,0.45)'; ctx.fillRect(0, 0, W, H);
      text(ctx, '⏸ Paused', W / 2, H / 2 - 16, 44, '#fff3d6', 'center', 800, 'Georgia, serif');
      text(ctx, 'Press P to keep fishing', W / 2, H / 2 + 26, 18, '#ffe2ae', 'center', 600);
    }
  }

  function drawMeters(ctx, G) {
    if (G.state === 'charge') {
      const x = 430, y = 596, w = 420, h = 24;
      ctx.fillStyle = 'rgba(13,20,36,0.65)';
      rr(ctx, x - 14, y - 40, w + 28, 84, 14); ctx.fill();
      text(ctx, 'CAST POWER', x + w / 2, y - 20, 15, '#ffe2ae', 'center', 800);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      rr(ctx, x, y, w, h, 10); ctx.fill();
      const pg = ctx.createLinearGradient(x, 0, x + w, 0);
      pg.addColorStop(0, '#7fd08a'); pg.addColorStop(0.62, '#ffd970'); pg.addColorStop(1, '#f0664d');
      ctx.fillStyle = pg;
      if (G.power > 0.5) { rr(ctx, x, y, Math.max(h, w * G.power / 100), h, 10); ctx.fill(); }
      // Sweet-spot marker for the aimed ring.
      const sweet = G.sweetPower();
      ctx.fillStyle = '#fff3d6';
      const sx = x + w * sweet / 100;
      ctx.beginPath(); ctx.moveTo(sx, y - 7); ctx.lineTo(sx - 7, y - 17); ctx.lineTo(sx + 7, y - 17);
      ctx.closePath(); ctx.fill();
      text(ctx, 'release in the gold to land on the rings', x + w / 2, y + h + 16, 13.5, '#f7ecd6', 'center', 600);
    }
    if (G.state === 'fight' && G.fish && !G.panel) {
      const x = 390, y = 128, w = 500, h = 26;
      const cap = G.lineCapacity();
      const frac = clamp(G.fish.tension / cap, 0, 1);
      ctx.fillStyle = 'rgba(13,20,36,0.66)';
      rr(ctx, x - 16, y - 42, w + 32, 118, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,0.3)'; ctx.stroke();
      text(ctx, `🎣 ${G.fish.species.name} — LINE TENSION`, x + w / 2, y - 22, 16, '#ffe2ae', 'center', 800);
      // Zones: slack / sweet / danger.
      ctx.fillStyle = '#5b8fa8'; rr(ctx, x, y, w * 0.14, h, 8); ctx.fill();
      ctx.fillStyle = '#7fd08a'; ctx.fillRect(x + w * 0.14, y, w * 0.52, h);
      ctx.fillStyle = '#ffd970'; ctx.fillRect(x + w * 0.66, y, w * 0.2, h);
      ctx.fillStyle = '#f0664d';
      ctx.beginPath(); ctx.moveTo(x + w * 0.86, y); ctx.lineTo(x + w - 8, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + 8); ctx.lineTo(x + w, y + h - 8);
      ctx.quadraticCurveTo(x + w, y + h, x + w - 8, y + h); ctx.lineTo(x + w * 0.86, y + h);
      ctx.closePath(); ctx.fill();
      // Needle.
      const nx = x + w * frac;
      ctx.fillStyle = '#fff8e8';
      ctx.beginPath(); ctx.moveTo(nx, y - 4); ctx.lineTo(nx - 8, y - 16); ctx.lineTo(nx + 8, y - 16);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(nx - 2, y - 4, 4, h + 8);
      text(ctx, 'slack', x + w * 0.07, y + h / 2, 12, '#0e2a3a', 'center', 800);
      text(ctx, 'hold to reel', x + w * 0.4, y + h / 2, 13, '#14301c', 'center', 800);
      text(ctx, 'SNAP!', x + w * 0.93, y + h / 2, 12.5, '#4a1408', 'center', 900);
      // Distance bar.
      const dy = y + h + 14;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      rr(ctx, x, dy, w, 13, 6); ctx.fill();
      ctx.fillStyle = '#8fd0e8';
      rr(ctx, x, dy, Math.max(13, w * (1 - G.fish.dist)), 13, 6); ctx.fill();
      text(ctx, '🏮 pier', x + 4, dy + 7, 11.5, '#0e2a3a', 'left', 800);
      text(ctx, G.fish.surging ? '💨 IT SURGES — ease off!' : 'fish →', x + w - 4, dy + 7, 12,
        G.fish.surging ? '#ffb09a' : '#dceef2', 'right', 800);
    }
  }

  // ---- panels -------------------------------------------------------------
  function panelShell(ctx, x, y, w, h, title, subtitle) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(32,38,62,0.94)'); g.addColorStop(1, 'rgba(18,24,42,0.96)');
    ctx.fillStyle = g;
    rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,210,150,0.5)'; ctx.lineWidth = 1.6;
    rr(ctx, x, y, w, h, 18); ctx.stroke();
    text(ctx, title, x + 28, y + 38, 27, '#ffe2ae', 'left', 800, 'Georgia, serif');
    if (subtitle) text(ctx, subtitle, x + 28, y + 66, 14.5, 'rgba(247,236,214,0.75)', 'left', 600);
  }

  function drawLog(ctx, G) {
    const x = 688, y = 84, w = 548, h = 560;
    panelShell(ctx, x, y, w, h, '📖 Catch Logbook',
      `Day ${G.day} · ${G.catches.length} fish · basket ${G.basketValue()}c · sold ${G.earnedToday}c`);
    const rows = G.catches.slice(-9).reverse();
    let ry = y + 104;
    if (!rows.length) {
      text(ctx, 'Nothing yet — the harbour is waiting.', x + w / 2, ry + 60, 17, '#f7ecd6', 'center', 600);
    }
    for (const c of rows) {
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      rr(ctx, x + 20, ry - 22, w - 40, 46, 10); ctx.fill();
      fishShape(ctx, x + 66, ry + 1, 62, c.species, false, 1, 0.6);
      text(ctx, c.species.name, x + 112, ry - 8, 16.5, '#fff3d6', 'left', 750);
      text(ctx, `${'★'.repeat(c.species.rarity)}${'☆'.repeat(5 - c.species.rarity)} ${LT.RARITY_NAMES[c.species.rarity]} · ${c.phase}`,
        x + 112, ry + 13, 12.5, '#ffd970', 'left', 600);
      text(ctx, `${c.weight.toFixed(2)} kg`, x + w - 128, ry + 1, 15.5, '#bfe8ff', 'right', 700);
      text(ctx, `${c.value}c`, x + w - 36, ry + 1, 17, '#ffc9a3', 'right', 800);
      ry += 54;
    }
    const best = G.bestCatch();
    const fy = y + h - 92;
    ctx.strokeStyle = 'rgba(255,220,170,0.3)';
    ctx.beginPath(); ctx.moveTo(x + 24, fy - 14); ctx.lineTo(x + w - 24, fy - 14); ctx.stroke();
    text(ctx, best ? `🏆 Best: ${best.species.name} · ${best.weight.toFixed(2)} kg · ${best.value}c` : '🏆 Best: —',
      x + 28, fy + 8, 15.5, '#ffe2ae', 'left', 700);
    text(ctx, `Day's catch value: ${G.basketValue() + G.earnedToday}c`, x + w - 28, fy + 8, 15.5, '#ffc9a3', 'right', 800);
    button(ctx, G, x + w - 176, y + h - 56, 148, 40, 'Close (Esc)', 'close', { primary: true });
    button(ctx, G, x + 28, y + h - 56, 196, 40, '🏪 Sell at shop', 'shop');
  }

  function drawShop(ctx, G) {
    const x = 688, y = 84, w = 548, h = 560;
    panelShell(ctx, x, y, w, h, '🏪 Harbour Shop',
      `🪙 ${G.coins} coins · basket ${G.basketValue()}c · sold today ${G.earnedToday}c`);
    button(ctx, G, x + 24, y + 86, w - 48, 48,
      G.basketCount ? `Sell ${G.basketCount} fish for ${G.basketValue()}c  (Enter)` : 'Basket is empty — go catch something',
      'sell', { primary: G.basketCount > 0, disabled: !G.basketCount, size: 17 });
    let ry = y + 158;
    LT.UPGRADES.forEach((up, i) => {
      const lvl = G.upgrades[up.id];
      const maxed = lvl >= 3;
      const cost = maxed ? null : up.costs[lvl];
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      rr(ctx, x + 20, ry, w - 40, 74, 12); ctx.fill();
      text(ctx, `${up.icon} ${up.tiers[lvl]}`, x + 38, ry + 24, 17.5, '#fff3d6', 'left', 750);
      text(ctx, '●'.repeat(lvl) + '○'.repeat(3 - lvl), x + 38, ry + 50, 14, '#ffd970', 'left', 700);
      text(ctx, maxed ? 'Fully upgraded — the pier envies you.' : `Next: ${up.tiers[lvl + 1]} — ${up.desc[lvl + 1]}`,
        x + 104, ry + 50, 13.5, 'rgba(247,236,214,0.8)', 'left', 600);
      if (maxed) {
        text(ctx, 'MAX', x + w - 88, ry + 37, 17, '#7fd08a', 'center', 900);
      } else {
        button(ctx, G, x + w - 152, ry + 15, 116, 44, `Buy · ${cost}c`, 'buy:' + up.id,
          { primary: G.coins >= cost, disabled: G.coins < cost, size: 15.5 });
      }
      ry += 86;
    });
    text(ctx, '🏮 Lantern bonus: dusk catches sell for more. Keys 1–4 buy, Enter sells.',
      x + w / 2, ry + 8, 13.5, 'rgba(255,226,174,0.85)', 'center', 600);
    button(ctx, G, x + w - 176, y + h - 56, 148, 40, 'Close (Esc)', 'close', { primary: true });
    button(ctx, G, x + 28, y + h - 56, 196, 40, '📖 View logbook', 'log');
  }

  function drawSettlement(ctx, G) {
    const x = 648, y = 84, w = 588, h = 560;
    panelShell(ctx, x, y, w, h, `🌇 Day ${G.day} — Dusk Settlement`,
      'The lamps are lit. The harbour counts what the day gave you.');
    const best = G.bestCatch();
    const totalValue = G.basketValue() + G.earnedToday;
    const lines = [
      ['🐟 Fish caught', `${G.catches.length}`],
      ['⚖️ Total weight', `${G.catches.reduce((s, c) => s + c.weight, 0).toFixed(2)} kg`],
      ['🏆 Best catch', best ? `${best.species.name} · ${best.weight.toFixed(2)} kg · ${best.value}c` : '—'],
      ['🧺 Basket (unsold)', `${G.basketValue()}c`],
      ['🪙 Sold today', `${G.earnedToday}c`],
      ["✨ Day's catch value", `${totalValue}c`],
    ];
    let ry = y + 116;
    for (const [k, v] of lines) {
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      rr(ctx, x + 24, ry - 21, w - 48, 44, 10); ctx.fill();
      text(ctx, k, x + 44, ry + 1, 16.5, '#f7ecd6', 'left', 650);
      text(ctx, v, x + w - 44, ry + 1, 17.5, '#ffe2ae', 'right', 800);
      ry += 54;
    }
    const grade = G.dayGrade();
    // Grade seal.
    ctx.save();
    ctx.translate(x + w - 108, y + 470); ctx.rotate(-0.14);
    ctx.strokeStyle = '#ffd970'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,112,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke();
    text(ctx, grade.letter, 0, -4, 44, '#ffd970', 'center', 900, 'Georgia, serif');
    text(ctx, 'GRADE', 0, 26, 11, '#ffd970', 'center', 800);
    ctx.restore();
    text(ctx, grade.title, x + 44, y + 452, 21, '#fff3d6', 'left', 800, 'Georgia, serif');
    text(ctx, grade.note, x + 44, y + 482, 14.5, 'rgba(247,236,214,0.8)', 'left', 600);
    if (G.basketCount) {
      button(ctx, G, x + 28, y + h - 58, 250, 42, `Sell basket · ${G.basketValue()}c`, 'sell', { size: 15.5 });
    }
    button(ctx, G, x + w - 278, y + h - 58, 250, 42, `🌅 Start Day ${G.day + 1} (Enter)`, 'nextDay',
      { primary: true, size: 16 });
  }

  function drawHelp(ctx, G) {
    const x = 330, y = 96, w = 620, h = 528;
    panelShell(ctx, x, y, w, h, '🏮 How to fish Lantern Tide',
      'One harbour day, dawn to dusk. Fill the basket, beat the dark.');
    const rows = [
      ['🎯 Aim', 'Move the mouse — rings mark your target. Far water, rarer fish.'],
      ['🎣 Cast', 'Hold Space / mouse to charge, release on the gold marker.'],
      ['👀 Wait', 'Watch the bobber. Little dips are nibbles — do not strike yet.'],
      ['❗ Hook', 'When it plunges and “!” pops, press Space / click at once.'],
      ['💪 Fight', 'Hold to reel, release to ease. Red zone snaps the line;'],
      ['', 'too much slack and the fish shakes free. Ease off on surges!'],
      ['📖 Log (L)', 'Every catch, weighed and priced.'],
      ['🏪 Shop (B)', 'Sell the basket; upgrade rod, line, bait and lantern.'],
      ['🌇 Dusk', 'The clock runs per cast. Rare fish feed at dawn and dusk;'],
      ['', 'a better lantern makes dusk catches worth more.'],
      ['⌨️ Keys', 'P pause · M mute · R restart day · H help · Esc close panel'],
    ];
    let ry = y + 106;
    for (const [k, v] of rows) {
      if (k) text(ctx, k, x + 34, ry, 15.5, '#ffd970', 'left', 800);
      text(ctx, v, x + 150, ry, 15, '#f7ecd6', 'left', 550);
      ry += 34;
    }
    button(ctx, G, x + w / 2 - 90, y + h - 58, 180, 42, 'Back to the pier', 'close', { primary: true });
  }

  function drawCaught(ctx, G) {
    const c = G.lastCatch;
    if (!c) return;
    const w = 460, h = 252, x = (W - w) / 2 + 90, y = 196;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(38,46,74,0.95)'); g.addColorStop(1, 'rgba(20,27,48,0.97)');
    ctx.fillStyle = g; rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = LT.RARITY_COLORS[c.species.rarity];
    ctx.lineWidth = c.species.rarity >= 4 ? 2.6 : 1.6;
    rr(ctx, x, y, w, h, 18); ctx.stroke();
    text(ctx, c.species.junk ? 'You fished up…' : '🎉 Caught!', x + w / 2, y + 34, 24, '#ffe2ae', 'center', 800, 'Georgia, serif');
    const bobY = Math.sin(G.time * 3.2) * 4;
    fishShape(ctx, x + w / 2, y + 104 + bobY, 190, c.species, false, 1, G.time * 5);
    text(ctx, c.species.name, x + w / 2, y + 162, 25, '#fff3d6', 'center', 800, 'Georgia, serif');
    text(ctx, `${'★'.repeat(c.species.rarity)}${'☆'.repeat(5 - c.species.rarity)} ${LT.RARITY_NAMES[c.species.rarity]} · ${c.weight.toFixed(2)} kg · ${c.value}c`,
      x + w / 2, y + 192, 16, '#ffd970', 'center', 750);
    text(ctx, `“${c.species.desc}”`, x + w / 2, y + 218, 14, 'rgba(247,236,214,0.8)', 'center', 550);
    text(ctx, 'Space / click to cast again', x + w / 2, y + h - 16, 13, 'rgba(255,226,174,0.75)', 'center', 650);
  }

  function drawTitle(ctx, G) {
    if (G.dayT > 0.03 || G.catches.length || G.state !== 'aim') return;
    ctx.save();
    ctx.globalAlpha = clamp(1 - G.time / 14, 0, 1) * 0.95;
    text(ctx, 'Lantern Tide', 856, 150, 58, '#fff3d6', 'center', 800, 'Georgia, serif');
    text(ctx, 'cast at dawn · fight the line · sell the day’s catch by dusk',
      856, 192, 17, '#ffe2ae', 'center', 600);
    ctx.restore();
  }

  LT.Render = {
    draw(ctx, G) {
      G.buttons = [];
      const pal = paletteAt(G.dayT);
      drawSky(ctx, G, pal);
      drawHarbour(ctx, G, pal);
      drawWater(ctx, G, pal);
      drawShadows(ctx, G);
      drawPier(ctx, G);
      const tip = drawFisher(ctx, G);
      drawLine(ctx, G, tip);
      drawParticles(ctx, G);
      drawTitle(ctx, G);
      drawMeters(ctx, G);
      if (G.panel === 'log') drawLog(ctx, G);
      else if (G.panel === 'shop') drawShop(ctx, G);
      else if (G.panel === 'settlement') drawSettlement(ctx, G);
      else if (G.panel === 'help') drawHelp(ctx, G);
      else if (G.state === 'caught') drawCaught(ctx, G);
      drawHUD(ctx, G);
    },
  };
})();
