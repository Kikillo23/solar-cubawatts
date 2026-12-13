import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const sx = clamp
      ? Math.max(0, Math.min(w - 1, x))
      : ((x % w) + w) % w;
    const sy = clamp
      ? Math.max(0, Math.min(h - 1, y))
      : ((y % h) + h) % h;
    return src[(sy * w + sx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return configureDataTexture(outCanvas, anisotropy, repeatX, repeatY, clamp);
}

function drawSwingBoltLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  textColor = '#0F172A',
) {
  // Green lightning bolt emblem
  ctx.save();
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.55, y);
  ctx.lineTo(x + size * 0.12, y + size * 0.56);
  ctx.lineTo(x + size * 0.44, y + size * 0.56);
  ctx.lineTo(x + size * 0.34, y + size);
  ctx.lineTo(x + size * 0.85, y + size * 0.42);
  ctx.lineTo(x + size * 0.52, y + size * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.font = `bold ${Math.round(size * 0.56)}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SWING', x + size * 1.05, y + size * 0.34);
  ctx.fillStyle = '#16A34A';
  ctx.font = `bold ${Math.round(size * 0.38)}px system-ui, sans-serif`;
  ctx.fillText('ENERGY', x + size * 1.05, y + size * 0.78);
  ctx.restore();
}

export function createSolarPanelTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;

  // Anodized silver-aluminum outer frame with subtle chamfer highlight
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 1024, 2048);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 1018, 2042);

  // White/dark bifacial glass border margin
  ctx.fillStyle = '#0E1928';
  ctx.fillRect(24, 24, 976, 2000);

  // Subtle translucent grid lines beneath glass (matching Altura pergola render)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
  ctx.lineWidth = 2;
  for (let gx = 40; gx < 984; gx += 158) {
    ctx.beginPath();
    ctx.moveTo(gx, 28);
    ctx.lineTo(gx, 2020);
    ctx.stroke();
  }

  // 6 columns × 22 rows = 132 N-Type half-cut monocrystalline cells
  const cols = 6;
  const rows = 22;
  const padX = 36;
  const padY = 38;
  const gapX = 7;
  const gapY = 6;
  const cellW = (1024 - padX * 2 - (cols - 1) * gapX) / cols;
  const cellH = (2048 - padY * 2 - (rows - 1) * gapY) / rows;

  for (let r = 0; r < rows; r++) {
    const extraY = r >= 11 ? 10 : 0;
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (cellW + gapX);
      const y = padY + r * (cellH + gapY) + extraY - (r >= 11 ? 5 : 0);

      const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      grad.addColorStop(0, '#0C213D');
      grad.addColorStop(0.5, '#163B66');
      grad.addColorStop(1, '#0B1D34');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cellW, cellH);

      // Chamfered monocrystalline pseudo-square corner dots
      ctx.fillStyle = '#1E293B';
      const cut = 6;
      ctx.fillRect(x, y, cut, cut);
      ctx.fillRect(x + cellW - cut, y, cut, cut);
      ctx.fillRect(x, y + cellH - cut, cut, cut);
      ctx.fillRect(x + cellW - cut, y + cellH - cut, cut, cut);

      // Multi-busbar (MBB) fine metallic ribbons + razor-sharp silver micro-fingers
      ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
      for (let b = 1; b <= 5; b++) {
        ctx.fillRect(x + (cellW / 6) * b, y, 1.5, cellH);
      }
      ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
      for (let fy = y + 6; fy < y + cellH - 4; fy += 7) {
        ctx.fillRect(x + 2, fy, cellW - 4, 0.75);
      }
    }
  }

  // Center junction bussing stripe
  ctx.fillStyle = '#E2E8F0';
  ctx.globalAlpha = 0.35;
  ctx.fillRect(28, 1020, 968, 8);
  ctx.globalAlpha = 1;

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createSolarPanelPbrMaps(anisotropy: number): PbrTextureSet {
  const map = createSolarPanelTexture(anisotropy);

  const w = 512;
  const h = 1024;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  // Frame elevated & satin-matte vs recessed glossy AR glass cells
  hCtx.fillStyle = '#E8E8E8';
  hCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#929292';
  hCtx.fillRect(12, 12, w - 24, h - 24);

  rCtx.fillStyle = '#5C5C5C'; // Aluminum frame ~0.36 roughness
  rCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#1E1E1E'; // Tempered AR glass ~0.12 roughness
  rCtx.fillRect(12, 12, w - 24, h - 24);

  // Subtle recessed grooves between cells
  const cols = 6;
  const rows = 22;
  const padX = 18;
  const padY = 19;
  const gapX = 3.5;
  const gapY = 3;
  const cellW = (w - padX * 2 - (cols - 1) * gapX) / cols;
  const cellH = (h - padY * 2 - (rows - 1) * gapY) / rows;
  hCtx.fillStyle = '#A8A8A8';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (cellW + gapX);
      const y = padY + r * (cellH + gapY);
      hCtx.fillRect(x, y, cellW, cellH);
    }
  }

  return {
    map,
    normalMap: heightCanvasToNormalMap(hCanvas, 2.2, anisotropy, 1, 1, true),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 1, 1, true),
  };
}

export function createSwingInverterTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Matte off-white industrial powder coat chassis (Swing Energy SPI 5 kW Catalog Page 29)
  ctx.fillStyle = '#F3F5F8';
  ctx.fillRect(0, 0, 512, 768);

  // Subtle side chamfer shadow
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 762);

  // Top cooling vent slots
  ctx.fillStyle = '#D8E0E8';
  for (let vx = 42; vx <= 454; vx += 26) {
    ctx.fillRect(vx, 22, 12, 22);
  }

  // Swing Energy green bolt logo top-left
  drawSwingBoltLogo(ctx, 42, 74, 46, '#0F172A');

  // Vertical black glossy control panel on center-right (SPI signature)
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(144, 152, 224, 386, 18);
  ctx.fill();
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 4 Top status indicator icons
  const ledColors = ['#22C55E', '#38BDF8', '#F59E0B', '#94A3B8'];
  ledColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(182 + i * 48, 184, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Cyan backlit LCD screen
  const lcdGrad = ctx.createLinearGradient(170, 212, 342, 336);
  lcdGrad.addColorStop(0, '#0C4A6E');
  lcdGrad.addColorStop(1, '#0284C7');
  ctx.fillStyle = lcdGrad;
  ctx.beginPath();
  ctx.roundRect(168, 212, 176, 124, 8);
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // LCD Telemetry Readout
  ctx.fillStyle = '#E0F2FE';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('OUT 120V 60Hz', 180, 244);
  ctx.font = 'bold 28px monospace';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('5.0 kW SPI', 180, 282);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#7DD3FC';
  ctx.fillText('BAT 51.2V  OK', 180, 316);

  // Circular navigation keypad wheel below LCD
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.arc(256, 434, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4B5563';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#10B981';
  ctx.beginPath();
  ctx.arc(256, 434, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SET', 256, 438);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('▲', 256, 392);
  ctx.fillText('▼', 256, 482);
  ctx.fillText('MENU', 212, 438);
  ctx.fillText('ESC', 300, 438);

  // Model label above blue bottom band
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SPI SERIES 5000W', 42, 588);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('LOW FREQUENCY PURE SINE WAVE INVERTER', 42, 616);

  // Royal-blue bottom cap (Catalog Page 29 signature)
  const blueCap = ctx.createLinearGradient(0, 646, 0, 768);
  blueCap.addColorStop(0, '#1D6FD8');
  blueCap.addColorStop(1, '#1554A8');
  ctx.fillStyle = blueCap;
  ctx.fillRect(0, 646, 512, 122);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('48V DC  •  120V AC  •  15 kW PICO', 256, 710);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createSwingMpptTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Cool industrial gray body (Catalog Page 37)
  ctx.fillStyle = '#DCE2E8';
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 634);

  // Top-center Swing Energy Logo
  drawSwingBoltLogo(ctx, 165, 36, 40, '#0F172A');

  // Blue rounded LCD bezel
  ctx.fillStyle = '#1D63B8';
  ctx.beginPath();
  ctx.roundRect(74, 112, 364, 244, 16);
  ctx.fill();

  // Backlit LCD window
  ctx.fillStyle = '#0E7490';
  ctx.beginPath();
  ctx.roundRect(102, 134, 308, 126, 8);
  ctx.fill();
  ctx.strokeStyle = '#67E8F9';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ECFEFF';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MPPT 100A · 150V', 256, 182);
  ctx.font = '19px monospace';
  ctx.fillStyle = '#A5F3FC';
  ctx.fillText('PV 75.6V   I 55.1A', 256, 224);

  // 3 Blue bezel keypad buttons (< M >)
  ['<', 'M', '>'].forEach((lbl, idx) => {
    const bx = 136 + idx * 100;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(bx, 286, 44, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(lbl, bx + 22, 309);
  });

  // Model label + terminal cover strip
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('MPPT SOLAR CHARGE', 42, 412);
  ctx.fillText('CONTROLLER · 100 A', 42, 442);

  // Red circular safety seal icon on right
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(432, 424, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('150V', 432, 429);

  // Cobalt-blue lower terminal strip
  ctx.fillStyle = '#1D63B8';
  ctx.fillRect(0, 502, 512, 138);

  // Terminal screw blocks
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(58 + i * 68, 534, 44, 48);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(80 + i * 68, 558, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createSwingBatteryTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Matte charcoal-black ABS case (Catalog Page 24)
  ctx.fillStyle = '#191D23';
  ctx.fillRect(0, 0, 768, 512);

  // Crisp silver-white specification label decal
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.roundRect(54, 42, 660, 428, 14);
  ctx.fill();

  // Top dark accent band inside decal
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(72, 60, 624, 86, 8);
  ctx.fill();

  drawSwingBoltLogo(ctx, 94, 76, 52, '#FFFFFF');

  ctx.textAlign = 'right';
  ctx.fillStyle = '#22C55E';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText('48V 200Ah', 674, 108);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('9,60 KWH · 10 H RESPALDO', 674, 134);

  // Main LiFePO4 heading
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Rechargeable Lithium Iron Phosphate (LiFePO4)', 76, 194);

  // Technical spec box
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(76, 222, 616, 174);

  const specs: Array<[string, string]> = [
    ['Energía Nominal:', '9.600 Wh (48 V · 200 Ah · 7,68 kWh útiles)'],
    ['Ciclos de Vida:', '> 6.000 ciclos @ 80% DoD (10 h respaldo)'],
    ['BMS Integrado:', 'Carga máx. 100 A · Descarga máx. 200 A'],
    ['Aplicación:', 'Off-Grid Marino IP65 · Isla de Cubagua'],
  ];
  specs.forEach(([k, v], idx) => {
    const ry = 258 + idx * 36;
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(k, 96, ry);
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px monospace';
    ctx.fillText(v, 286, ry);
  });

  // Certification badges row
  ctx.fillStyle = '#0D7A7E';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('CE   RoHS   UN38.3   LiFePO4 SAFE', 76, 438);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createBreakerPanelInteriorTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Dark slate steel interior backplate
  ctx.fillStyle = '#293548';
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 634);

  // Header label strip
  ctx.fillStyle = '#0B161A';
  ctx.fillRect(22, 20, 468, 86);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TABLERO AC 120V · 3 CIRCUITOS', 256, 56);
  ctx.fillStyle = '#5EEAD4';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('MAIN 50A · GFCI 30mA · SPD AC II · C1-C4', 256, 86);

  // Top DIN rail + Main 50A / GFCI 30mA / SPD AC II
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(34, 178, 444, 14);
  const topModules = [
    ['MAIN AC', '50 A', '#0F172A'],
    ['GFCI', '30 mA', '#0D7A7E'],
    ['SPD AC II', '120 V', '#EA580C'],
  ];
  topModules.forEach(([t1, t2, col], idx) => {
    const mx = 62 + idx * 134;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(mx, 134, 108, 134);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, 134, 108, 134);
    ctx.fillStyle = col;
    ctx.fillRect(mx + 14, 198, 80, 32);
    if (idx === 2) {
      // Green OK status window on SPD cartridge
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(mx + 42, 174, 24, 14);
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(t1, mx + 54, 160);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(t2, mx + 54, 220);
  });

  // Circuits header strip
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(34, 294, 444, 34);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('CTO.2 NEVERA  CTO.3 BOMBA  CTO.1 LED  CTO.1 TOMAS', 256, 316);

  // Lower DIN rail + 4 independent branch circuit breakers
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(34, 404, 444, 14);
  const cBreakers = [
    ['C1 · Cto.2', '20 A C', '#06B6D4'],
    ['C2 · Cto.3', '20 A C', '#2563EB'],
    ['C3 · Cto.1', '15 A', '#F59E0B'],
    ['C4 · Cto.1', '20 A', '#D97706'],
  ];
  cBreakers.forEach(([cName, amp, col], idx) => {
    const bx = 42 + idx * 110;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(bx, 346, 94, 154);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 346, 94, 154);
    ctx.fillStyle = col;
    ctx.fillRect(bx + 10, 418, 74, 34);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(cName, bx + 47, 372);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(amp, bx + 47, 440);
  });

  // Bottom Ground (Green/Copper) & Neutral Busbars with explicit labels
  ctx.fillStyle = '#16A34A';
  ctx.fillRect(42, 536, 198, 18);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(42, 558, 198, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('BARRA TIERRA PE (Cu)', 141, 604);

  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(272, 558, 198, 24);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('BARRA NEUTRO (N)', 371, 604);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createPvCombinerTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 632);

  // Header
  ctx.fillStyle = '#0F1E22';
  ctx.fillRect(24, 22, 464, 92);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMBINADORA PV · IP65', 256, 60);
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('2 STRINGS 2S2P · 1000 V DC', 256, 92);

  // Internal backplate
  ctx.fillStyle = '#334155';
  ctx.fillRect(32, 134, 448, 390);

  // 2x Fusibles gPV 20A
  for (let i = 0; i < 2; i++) {
    const fx = 58 + i * 116;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(fx, 162, 94, 150);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(fx + 14, 214, 66, 46);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`STR ${i + 1}`, fx + 47, 188);
    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('gPV 20A', fx + 47, 242);
  }

  // SPD PV Tipo II (Orange/Red Surge Protector with green OK status window)
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(298, 162, 154, 150);
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(314, 210, 122, 54);
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(360, 192, 30, 12);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SPD PV II', 375, 184);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('1000V DC', 375, 242);

  // Seccionador DC 40A block at bottom
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(62, 344, 180, 144);
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(152, 416, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SECC. DC 40A', 152, 368);

  // Green/Yellow PE Grounding Terminal Block
  ctx.fillStyle = '#16A34A';
  ctx.fillRect(274, 378, 178, 72);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(274, 378, 178, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PE TIERRA AWG 6', 363, 422);

  // Warning bottom label
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(24, 544, 464, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PELIGRO · ALTA TENSIÓN DC', 256, 585);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createDcProtectionCabinetTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 634);

  // Header
  ctx.fillStyle = '#0B161A';
  ctx.fillRect(22, 20, 468, 86);
  ctx.fillStyle = '#FAF7F2';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PROTECCIONES DC · 48 V', 256, 56);
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('PV 63A · MPPT 125A · SPD DC · MCCB', 256, 86);

  // DIN Rail 1: PV IN 63A, MPPT OUT 125A, SPD DC 150V
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(36, 192, 440, 12);
  const dcMods = [
    ['PV IN', '63 A DC', '#EF4444'],
    ['MPPT OUT', '125 A DC', '#A855F7'],
    ['SPD DC II', '150 V', '#EA580C'],
  ];
  dcMods.forEach(([title, val, col], idx) => {
    const mx = 52 + idx * 142;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(mx, 134, 122, 134);
    ctx.fillStyle = col;
    ctx.fillRect(mx + 14, 198, 94, 34);
    if (idx === 2) {
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(mx + 48, 174, 26, 14);
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(title, mx + 61, 162);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(val, mx + 61, 220);
  });

  // Molded Case Circuit Breaker (MCCB 125A-150A) for 48V LiFePO4 Bank
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(54, 304, 212, 204);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 304, 212, 204);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('MCCB BATERÍA', 160, 340);
  ctx.fillStyle = '#22C55E';
  ctx.fillText('125 A · 48 V DC', 160, 370);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(114, 396, 92, 54);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('ON / TRIP', 160, 429);

  // Positive (+) Red & Negative (-) Black Copper Busbars
  ctx.fillStyle = '#334155';
  ctx.fillRect(290, 304, 174, 204);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(318, 336, 46, 140);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(390, 336, 46, 140);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('+ 48V', 341, 326);
  ctx.fillText('- 0V', 413, 326);

  // Bottom PE Equipotential Ground Bar inside DC Cabinet
  ctx.fillStyle = '#16A34A';
  ctx.fillRect(44, 540, 424, 30);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(44, 570, 424, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('BARRA PE EQUIPOTENCIAL · AWG 2/0', 256, 614);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createGroundingPitSignTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F1E22';
  ctx.fillRect(0, 0, 512, 256);

  // Green & Yellow PE border stripe
  ctx.strokeStyle = '#16A34A';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 216);

  // Grounding symbol (earth bars)
  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(96, 54);
  ctx.lineTo(96, 114);
  ctx.moveTo(54, 114);
  ctx.lineTo(138, 114);
  ctx.moveTo(68, 132);
  ctx.lineTo(124, 132);
  ctx.moveTo(82, 150);
  ctx.lineTo(110, 150);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FAF7F2';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PUESTA A TIERRA', 165, 86);
  ctx.fillStyle = '#4ADE80';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('COVENIN 200 · < 5 Ω', 165, 128);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 18px monospace';
  ctx.fillText('COPPERWELD 5/8" × 2.4m', 165, 168);
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('EQUIPOTENCIAL Cu AWG 6', 165, 204);

  return configureColorTexture(canvas, anisotropy, 1, 1, true);
}

export function createWhiteBlockWallPbrMaps(anisotropy: number): PbrTextureSet {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#A8A399';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EAEAEA';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const bw = size / cols;
  const bh = size / rows;

  let seed = 313;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const shade = ((r * 7 + c * 11) % 13) - 6;
      ctx.fillStyle = `rgb(${218 + shade}, ${216 + shade}, ${210 + shade})`;
      ctx.fillRect(x + 5, y + 5, bw - 10, bh - 10);

      hCtx.fillStyle = `rgb(${208 + shade * 2}, ${208 + shade * 2}, ${208 + shade * 2})`;
      hCtx.fillRect(x + 5, y + 5, bw - 10, bh - 10);

      rCtx.fillStyle = `rgb(${206 + shade * 3}, ${206 + shade * 3}, ${206 + shade * 3})`;
      rCtx.fillRect(x + 5, y + 5, bw - 10, bh - 10);
    }
  }

  // Fine mineral stucco/masonry pores & subtle Caribbean sea-salt efflorescence near base
  for (let i = 0; i < 18000; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 1 + rand() * 2.4;
    const dark = rand() > 0.48;
    ctx.fillStyle = dark ? 'rgba(130, 126, 118, 0.22)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(px, py, rad, rad);
    hCtx.fillStyle = dark ? 'rgba(72, 72, 72, 0.36)' : 'rgba(240, 240, 240, 0.28)';
    hCtx.fillRect(px, py, rad, rad);
  }
  const saltWash = ctx.createLinearGradient(0, size * 0.7, 0, size);
  saltWash.addColorStop(0, 'rgba(196, 186, 168, 0)');
  saltWash.addColorStop(1, 'rgba(156, 142, 120, 0.3)');
  ctx.fillStyle = saltWash;
  ctx.fillRect(0, size * 0.7, size, size * 0.3);

  return {
    map: configureColorTexture(canvas, anisotropy, 3, 2),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.5, anisotropy, 3, 2),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 3, 2),
  };
}

export function createWhiteBlockWallTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  return createWhiteBlockWallPbrMaps(anisotropy).map;
}

export function createTravertineDeckPbrMaps(anisotropy: number): PbrTextureSet {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#8E8371';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#363636';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EBEBEB';
  rCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 4;
  const pw = size / cols;
  const ph = size / rows;

  let seed = 709;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = ((r * 13 + c * 17) % 16) - 8;
      ctx.fillStyle = `rgb(${214 + shade}, ${202 + shade}, ${182 + shade})`;
      ctx.fillRect(c * pw + 5, r * ph + 5, pw - 10, ph - 10);

      hCtx.fillStyle = '#E4E4E4';
      hCtx.fillRect(c * pw + 5, r * ph + 5, pw - 10, ph - 10);
      rCtx.fillStyle = `rgb(${144 + shade * 2}, ${144 + shade * 2}, ${144 + shade * 2})`;
      rCtx.fillRect(c * pw + 5, r * ph + 5, pw - 10, ph - 10);

      // Subtle limestone travertine veins inside each tile
      for (let v = 0; v < 6; v++) {
        const vy = r * ph + 16 + rand() * (ph - 32);
        ctx.strokeStyle = 'rgba(138, 122, 98, 0.34)';
        ctx.lineWidth = 2 + rand() * 3;
        ctx.beginPath();
        ctx.moveTo(c * pw + 8, vy);
        ctx.bezierCurveTo(
          c * pw + pw * 0.35,
          vy + (rand() - 0.5) * 14,
          c * pw + pw * 0.65,
          vy + (rand() - 0.5) * 14,
          (c + 1) * pw - 8,
          vy + (rand() - 0.5) * 8,
        );
        ctx.stroke();

        hCtx.strokeStyle = 'rgba(120, 120, 120, 0.42)';
        hCtx.lineWidth = 2;
        hCtx.stroke();
      }
    }
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 3, 2),
    normalMap: heightCanvasToNormalMap(hCanvas, 2.8, anisotropy, 3, 2),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 3, 2),
  };
}

export function createTravertineDeckTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  return createTravertineDeckPbrMaps(anisotropy).map;
}

export function createHologramPlaqueTexture(
  kicker: string,
  headline: string,
  specLine: string,
  accentHex: string,
  anisotropy: number,
  priceTag = '',
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // 1. Deep high-contrast holoprojector obsidian-sapphire glass plate (never washed out against sky/sand)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, 'rgba(3, 12, 24, 0.96)');
  bg.addColorStop(0.5, 'rgba(7, 24, 42, 0.94)');
  bg.addColorStop(1, 'rgba(3, 15, 29, 0.97)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(18, 18, w - 36, h - 36, 22);
  ctx.fill();

  // 2. Crisp Holographic Scanlines & Micro-Grid inside clipped frame
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(18, 18, w - 36, h - 36, 22);
  ctx.clip();

  // Subtle holographic radial glow behind headline
  const radGlow = ctx.createRadialGradient(w * 0.28, h * 0.32, 20, w * 0.28, h * 0.32, 460);
  radGlow.addColorStop(0, 'rgba(14, 165, 233, 0.16)');
  radGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = radGlow;
  ctx.fillRect(18, 18, w - 36, h - 36);

  // Horizontal holographic scanlines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.055)';
  for (let sy = 22; sy < h - 22; sy += 8) {
    ctx.fillRect(18, sy, w - 36, 2);
  }

  // Subtle vertical grid ticks
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.lineWidth = 1;
  for (let gx = 64; gx < w - 32; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 22);
    ctx.lineTo(gx, h - 22);
    ctx.stroke();
  }

  // Top glowing holographic accent bar
  const topBar = ctx.createLinearGradient(18, 18, w - 18, 18);
  topBar.addColorStop(0, accentHex);
  topBar.addColorStop(0.6, '#38BDF8');
  topBar.addColorStop(1, accentHex);
  ctx.fillStyle = topBar;
  ctx.fillRect(18, 18, w - 36, 8);
  ctx.restore();

  // 3. Sharp double holographic outer frame + tactical corner targeting brackets
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(18, 18, w - 36, h - 36, 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(30, 30, w - 60, h - 60, 14);
  ctx.stroke();

  const bLen = 34;
  ctx.strokeStyle = '#67E8F9';
  ctx.lineWidth = 5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(10, 10 + bLen);
  ctx.lineTo(10, 10);
  ctx.lineTo(10 + bLen, 10);
  // Top-right
  ctx.moveTo(w - 10 - bLen, 10);
  ctx.lineTo(w - 10, 10);
  ctx.lineTo(w - 10, 10 + bLen);
  // Bottom-left
  ctx.moveTo(10, h - 10 - bLen);
  ctx.lineTo(10, h - 10);
  ctx.lineTo(10 + bLen, h - 10);
  // Bottom-right
  ctx.moveTo(w - 10 - bLen, h - 10);
  ctx.lineTo(w - 10, h - 10);
  ctx.lineTo(w - 10, h - 10 - bLen);
  ctx.stroke();

  // 4. Crisp Header Strip: Kicker + AR Hologram Status Badge
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(kicker.toUpperCase(), 58, 86);

  // AR Hologram pill badge (top-right)
  ctx.font = '700 17px "JetBrains Mono", monospace';
  const arBadge = '◈ AR HOLOGRAMA';
  const arW = 196;
  ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.beginPath();
  ctx.roundRect(w - 58 - arW, 56, arW, 40, 8);
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  ctx.textAlign = 'center';
  ctx.fillText(arBadge, w - 58 - arW / 2, 82);

  // 5. Bold Ultra-Sharp Headline (geometric sans instead of thin serif so zero blur at distance)
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#F0F9FF';
  ctx.font = '800 50px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(headline, 58, 166);
  ctx.shadowBlur = 0;

  // Crisp Neon Divider Line
  const divGrad = ctx.createLinearGradient(58, 0, w - 58, 0);
  divGrad.addColorStop(0, accentHex);
  divGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
  divGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(58, 204);
  ctx.lineTo(w - 58, 204);
  ctx.stroke();

  // 6. Spec Telemetry Panel + High-Contrast Valuation Badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(58, 232, w - 116, 122, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#67E8F9';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(specLine, 82, 302);

  if (priceTag) {
    ctx.font = '800 28px "JetBrains Mono", monospace';
    const tagW = Math.max(220, ctx.measureText(priceTag).width + 48);
    const tagX = w - 76 - tagW;
    ctx.fillStyle = 'rgba(2, 132, 199, 0.34)';
    ctx.beginPath();
    ctx.roundRect(tagX, 256, tagW, 72, 10);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.fillText(priceTag, tagX + tagW / 2, 302);
  }

  // 7. Bottom Interactive Telemetry Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.fillRect(58, 410, 12, 22);
  ctx.fillRect(76, 416, 8, 16);
  ctx.fillStyle = '#BAE6FD';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CLIC PARA VER CARACTERÍSTICAS  ▸', 98, 428);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  // Disable mipmapping on HUD text plates so letters remain 100% razor sharp at all distances
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRenovatedRoofPbrMaps(anisotropy: number): PbrTextureSet {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Clean insulated coastal Galvalume / Aluzinc standing-seam roof finish (mid-silver tone prevents sun clipping)
  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#BEC8D2');
  baseGrad.addColorStop(0.5, '#B0BCC7');
  baseGrad.addColorStop(1, '#9EACB9');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#8A8A8A';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, size, size);

  // Subtle brushed Aluzinc horizontal rolling micro-grain + Galvalume crystalline spangle
  for (let y = 0; y < size; y += 3) {
    const v = ((y * 37) % 15) - 7;
    ctx.fillStyle = v > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(51,65,85,0.09)';
    ctx.fillRect(0, y, size, 1.5);
  }

  let spangleSeed = 4073;
  const spangleRand = () => {
    spangleSeed = (spangleSeed * 16807) % 2147483647;
    return (spangleSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const sx = spangleRand() * size;
    const sy = spangleRand() * size;
    const sw = 2 + spangleRand() * 4.5;
    const bright = spangleRand() > 0.5;
    ctx.fillStyle = bright
      ? 'rgba(241, 245, 249, 0.1)'
      : 'rgba(71, 85, 105, 0.11)';
    ctx.fillRect(sx, sy, sw, sw * 0.75);
    rCtx.fillStyle = bright
      ? 'rgba(64, 64, 64, 0.3)'
      : 'rgba(145, 145, 145, 0.24)';
    rCtx.fillRect(sx, sy, sw, sw * 0.75);
  }

  // Crisp standing-seam ribs & architectural micro-fluting with deep seam shadow contrast
  for (let x = 0; x < size; x += 64) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.fillRect(x, 0, 7, size);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.62)';
    ctx.fillRect(x + 7, 0, 6, size);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.fillRect(x + 30, 0, 4, size);

    // Height ridge for sharp standing seam specular catches
    hCtx.fillStyle = '#F8F8F8';
    hCtx.fillRect(x + 1, 0, 9, size);
    hCtx.fillStyle = '#484848';
    hCtx.fillRect(x + 10, 0, 5, size);
    hCtx.fillStyle = '#C4C4C4';
    hCtx.fillRect(x + 30, 0, 4, size);

    rCtx.fillStyle = '#3A3A3A';
    rCtx.fillRect(x, 0, 10, size);
  }

  // Subtle horizontal sheet overlap seam + AISI 316 stainless fastener dots
  ctx.fillStyle = 'rgba(51, 65, 85, 0.42)';
  ctx.fillRect(0, 508, size, 5);
  hCtx.fillStyle = '#424242';
  hCtx.fillRect(0, 508, size, 5);
  for (let x = 32; x < size; x += 64) {
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.arc(x, 512, 4.5, 0, Math.PI * 2);
    ctx.fill();

    hCtx.fillStyle = '#FFFFFF';
    hCtx.beginPath();
    hCtx.arc(x, 512, 4.5, 0, Math.PI * 2);
    hCtx.fill();
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 3, 2),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.8, anisotropy, 3, 2),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 3, 2),
  };
}

export function createRenovatedRoofTexture(anisotropy: number): THREE.CanvasTexture {
  return createRenovatedRoofPbrMaps(anisotropy).map;
}

export function createBrushedMetalPbrMaps(
  anisotropy: number,
  baseHex = '#CBD5E1',
): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#4A4A4A';
  rCtx.fillRect(0, 0, size, size);

  let seed = 3191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Directional brushed hairline strokes for anodized aluminum / marine steel
  for (let i = 0; i < 1800; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 36 + rand() * 140;
    const light = rand() > 0.48;
    ctx.fillStyle = light
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(15, 23, 42, 0.075)';
    ctx.fillRect(x, y, len, 1);

    hCtx.fillStyle = light
      ? 'rgba(210, 210, 210, 0.22)'
      : 'rgba(65, 65, 65, 0.22)';
    hCtx.fillRect(x, y, len, 1);

    rCtx.fillStyle = light
      ? 'rgba(54, 54, 54, 0.35)'
      : 'rgba(98, 98, 98, 0.32)';
    rCtx.fillRect(x, y, len, 1);
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 2, 2),
    normalMap: heightCanvasToNormalMap(hCanvas, 1.4, anisotropy, 2, 2),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 2, 2),
  };
}

/**
 * Shared Cubagua coastline curve matching IMG-20261205-WA0041_2ada067d.jpg:
 * - North (z < -10): rocky/sandy point curving slightly eastward around z = -15..0
 * - Pier headland (z ~ +2.6): projects gently westward to x ~ -1.1
 * - Southern horseshoe bay (z = +5..+24): curves inward east to x ~ +3.6 then out at z = +26
 */
export function cubaguaShorelineX(z: number): number {
  const coveFactor = Math.exp(-Math.pow((z - 15.5) / 7.8, 2));
  const northHeadland = -1.6 * Math.exp(-Math.pow((z + 23.0) / 5.5, 2));
  const pierPoint = -1.1 * Math.exp(-Math.pow((z - 2.3) / 3.4, 2));
  const gentleDrift = -0.04 * z;
  return -0.2 + gentleDrift + northHeadland + pierPoint + coveFactor * 4.4;
}

export function createSatelliteTerrainPbrMaps(
  anisotropy: number,
): PbrTextureSet {
  const w = 2048;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  const worldToPxX = (x: number) => ((x + 30) / 64) * w;
  const worldToPxY = (z: number) => ((z + 28) / 56) * h;

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  const hImg = hCtx.createImageData(w, h);
  const hData = hImg.data;

  const rImg = rCtx.createImageData(w, h);
  const rData = rImg.data;

  for (let py = 0; py < h; py++) {
    const z = -28 + (py / h) * 56;
    const shore = cubaguaShorelineX(z);
    for (let px = 0; px < w; px++) {
      const x = -30 + (px / w) * 64;
      const idx = (py * w + px) * 4;
      const dx = x - shore;

      // Multi-octave organic coastal noise
      const n1 = Math.sin(x * 0.75 + z * 0.48) * Math.cos(z * 0.62 - x * 0.34);
      const n2 = Math.sin(x * 2.1 - z * 1.9) * Math.cos(z * 2.4 + x * 1.7);
      const n3 = Math.sin(x * 6.4 + z * 5.1) * Math.cos(z * 5.8 - x * 4.9);
      const ripple = Math.sin(dx * 5.2 + Math.sin(z * 1.1) * 1.6);

      let r = 212;
      let g = 192;
      let b = 152;
      let hVal = 128;
      let rVal = 225;

      if (dx < 0) {
        // Submerged sandy seabed with underwater sandbar ripples, seagrass beds & shoreline seafoam swash
        const depthT = Math.min(1, -dx / 18);
        const sandRipple = ripple * (1 - depthT) * 7.5;
        const seagrassPatch =
          dx < -2.2
            ? Math.max(
                0,
                Math.sin(x * 0.42 + z * 0.31) *
                  Math.cos(z * 0.47 - x * 0.29) +
                  n3 * 0.28 -
                  0.36,
              ) * 1.55
            : 0;
        r = 216 - depthT * 84 + sandRipple;
        g = 207 - depthT * 54 + sandRipple;
        b = 175 - depthT * 34 + sandRipple * 0.6;
        if (seagrassPatch > 0.02) {
          const sg = Math.min(0.68, seagrassPatch);
          r = r * (1 - sg) + 38 * sg;
          g = g * (1 - sg) + 84 * sg;
          b = b * (1 - sg) + 64 * sg;
        }
        if (dx > -0.46) {
          const swashWave =
            0.5 + 0.5 * Math.sin(z * 2.6 + dx * 7.2 + n2 * 0.8);
          const foamMask = (1 - -dx / 0.46) * swashWave * 0.62;
          r = r * (1 - foamMask) + 247 * foamMask;
          g = g * (1 - foamMask) + 250 * foamMask;
          b = b * (1 - foamMask) + 249 * foamMask;
        }
        hVal = 115 + ripple * 16 * (1 - depthT);
        rVal = 110;
      } else if (dx < 1.95) {
        // Wet-to-dry golden shell-sand beach shoreline with swash ripples & seafoam lace
        const wetT = Math.max(0, 1 - dx / 0.85);
        r = 208 - wetT * 26 + ripple * 6 + n3 * 4;
        g = 190 - wetT * 24 + ripple * 5 + n3 * 3;
        b = 152 - wetT * 24 + ripple * 4 + n3 * 2.5;
        if (dx < 0.3) {
          const swashLace = Math.max(0, Math.sin(z * 2.9 - dx * 8.0 + n1));
          const foam = (1 - dx / 0.3) * swashLace * 0.42;
          r = r * (1 - foam) + 236 * foam;
          g = g * (1 - foam) + 243 * foam;
          b = b * (1 - foam) + 242 * foam;
        }
        hVal = 126 + ripple * 16 + n2 * 8 + n3 * 5;
        rVal = Math.round(218 - wetT * 140);
      } else {
        const seHill =
          Math.max(0, Math.min(1, (z - 5.2) / 7.5)) *
          Math.max(0, Math.min(1, (x - (shore + 1.8)) / 7.0));
        const scrubMask =
          Math.max(0, Math.min(1, (x - (shore + 9.2)) / 3.8)) *
          Math.max(0, Math.min(1, (11.5 - z) / 6.5));
        const northScrub =
          Math.max(0, Math.min(1, (-8.5 - z) / 5.5)) *
          Math.max(0, Math.min(1, (x - (shore + 2.8)) / 2.5)) *
          0.85;

        const scrub = Math.max(scrubMask, northScrub);
        const ridgeVein = Math.sin(x * 0.42 + z * 0.35) * Math.cos(z * 0.28 - x * 0.18);
        const erosionHighlight = Math.max(0, ridgeVein - 0.35) * 1.4;

        r = 196 + n1 * 9 + n2 * 6 + n3 * 4;
        g = 172 + n1 * 8 + n2 * 5 + n3 * 3;
        b = 128 + n1 * 6 + n2 * 4 + n3 * 2.5;
        hVal = 128 + n1 * 22 + n2 * 13 + n3 * 8;
        rVal = 232;

        if (scrub > 0.01) {
          const sAmt = Math.max(0, scrub * (1 - erosionHighlight * 0.72));
          const canopyBump = Math.max(0, n2) * 38 * sAmt;
          r = r * (1 - sAmt) + (72 + n2 * 14 + n3 * 7) * sAmt;
          g = g * (1 - sAmt) + (82 + n2 * 15 + n3 * 7) * sAmt;
          b = b * (1 - sAmt) + (50 + n2 * 9 + n3 * 5) * sAmt;
          hVal += canopyBump;
          rVal = 244;
        }

        if (seHill > 0.01) {
          const oAmt = seHill;
          const strata = Math.sin(x * 1.35 + z * 0.9 + n1 * 2.2) * 14 + n3 * 5;
          const gully = Math.max(0, Math.sin(z * 0.9 - x * 0.4 + n2 * 0.5) - 0.72) * 40;
          const hillShade = 1 - Math.max(0, (x - 16) * 0.014);
          r = r * (1 - oAmt) + (192 * hillShade + strata * 0.8 - gully * 0.9) * oAmt;
          g = g * (1 - oAmt) + (136 * hillShade + strata * 0.55 - gully * 0.75) * oAmt;
          b = b * (1 - oAmt) + (78 * hillShade + strata * 0.35 - gully * 0.55) * oAmt;
          hVal += (strata * 1.8 - gully * 0.8) * oAmt;
          rVal = 242;
        }
      }

      const microGrain = (rand() - 0.5) * 20;
      data[idx] = Math.max(0, Math.min(255, r + microGrain));
      data[idx + 1] = Math.max(0, Math.min(255, g + microGrain));
      data[idx + 2] = Math.max(0, Math.min(255, b + microGrain));
      data[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, hVal + microGrain * 1.35));
      hData[idx] = hv;
      hData[idx + 1] = hv;
      hData[idx + 2] = hv;
      hData[idx + 3] = 255;

      const rv = Math.max(30, Math.min(255, rVal + microGrain * 0.6));
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Reddish-terracotta coastal ridge trail + subtle depressed wheel-rut height
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 108, 66, 0.78)';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(worldToPxX(15.5), worldToPxY(-27.5));
  ctx.bezierCurveTo(
    worldToPxX(11.5),
    worldToPxY(-18.0),
    worldToPxX(8.5),
    worldToPxY(-11.0),
    worldToPxX(6.2),
    worldToPxY(-6.5),
  );
  ctx.stroke();

  hCtx.save();
  hCtx.strokeStyle = 'rgba(70, 70, 70, 0.55)';
  hCtx.lineWidth = 18;
  hCtx.lineCap = 'round';
  hCtx.beginPath();
  hCtx.moveTo(worldToPxX(15.5), worldToPxY(-27.5));
  hCtx.bezierCurveTo(
    worldToPxX(11.5),
    worldToPxY(-18.0),
    worldToPxX(8.5),
    worldToPxY(-11.0),
    worldToPxX(6.2),
    worldToPxY(-6.5),
  );
  hCtx.stroke();
  hCtx.restore();

  // Sandy courtyard access road from Pier -> Circular Ring -> Casa UDO
  ctx.strokeStyle = 'rgba(222, 206, 174, 0.82)';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(worldToPxX(-0.6), worldToPxY(2.6));
  ctx.lineTo(worldToPxX(3.0), worldToPxY(2.6));
  ctx.lineTo(worldToPxX(3.2), worldToPxY(-2.0));
  ctx.moveTo(worldToPxX(3.0), worldToPxY(2.6));
  ctx.lineTo(worldToPxX(6.0), worldToPxY(8.2));
  ctx.stroke();
  ctx.restore();

  // Pale sandy compound pad around 3 tanks + circular ring
  ctx.fillStyle = 'rgba(228, 219, 200, 0.52)';
  ctx.beginPath();
  ctx.roundRect(
    worldToPxX(1.6),
    worldToPxY(-7.2),
    worldToPxX(10.6) - worldToPxX(1.6),
    worldToPxY(4.8) - worldToPxY(-7.2),
    32,
  );
  ctx.fill();

  // Warm reddish-ochre compacted coastal earth apron right in front of Casa UDO veranda (from ground photo!)
  const frontEarthGrad = ctx.createRadialGradient(
    worldToPxX(1.4),
    worldToPxY(-1.8),
    16,
    worldToPxX(1.4),
    worldToPxY(-1.8),
    126,
  );
  frontEarthGrad.addColorStop(0, 'rgba(166, 102, 58, 0.72)');
  frontEarthGrad.addColorStop(0.65, 'rgba(178, 114, 68, 0.42)');
  frontEarthGrad.addColorStop(1, 'rgba(178, 114, 68, 0)');
  ctx.fillStyle = frontEarthGrad;
  ctx.beginPath();
  ctx.arc(worldToPxX(1.4), worldToPxY(-1.8), 126, 0, Math.PI * 2);
  ctx.fill();

  // Compacted sandy underground trench backfill corridor (Zanja Técnica: Casa UDO Combiner -> Technical Room & Pier)
  ctx.save();
  ctx.strokeStyle = 'rgba(196, 178, 146, 0.68)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(worldToPxX(9.05), worldToPxY(0.38));
  ctx.lineTo(worldToPxX(8.92), worldToPxY(1.85));
  ctx.lineTo(worldToPxX(8.92), worldToPxY(3.12));
  ctx.moveTo(worldToPxX(8.92), worldToPxY(2.2));
  ctx.lineTo(worldToPxX(-0.15), worldToPxY(1.85));
  ctx.stroke();
  ctx.restore();

  return {
    map: configureColorTexture(canvas, anisotropy, 1, 1, true),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.8, anisotropy, 1, 1, true),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 1, 1, true),
  };
}

export function createSatelliteTerrainOverlayTexture(
  anisotropy: number,
): THREE.CanvasTexture {
  return createSatelliteTerrainPbrMaps(anisotropy).map;
}

export function createOceanNormalTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const img = hCtx.createImageData(size, size);
  const data = img.data;

  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      // Seamless periodic multi-directional northeast trade-wind (Alisios) capillary waves
      const w1 = Math.sin(u * 4 + v * 3) * Math.cos(v * 3 - u * 2);
      const w2 = Math.sin(u * 9 - v * 6) * 0.45;
      const w3 = Math.cos(u * 15 + v * 12) * 0.24;
      const w4 = Math.sin(u * 23 - v * 19) * 0.12;
      const val = Math.max(0, Math.min(255, 128 + (w1 + w2 + w3 + w4) * 42));
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);
  return heightCanvasToNormalMap(hCanvas, 1.95, anisotropy, 14, 14);
}

export function createOceanCausticsTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const c1 = Math.abs(Math.sin(u * 5 + Math.cos(v * 4) * 1.4));
      const c2 = Math.abs(Math.cos(v * 6 + Math.sin(u * 5) * 1.3));
      const ridge = Math.pow(1 - Math.min(c1, c2), 3.4);
      const alpha = Math.round(ridge * 78);
      const idx = (y * size + x) * 4;
      data[idx] = 228;
      data[idx + 1] = 253;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureColorTexture(canvas, anisotropy, 10, 11);
}

export function createCoralStonePbrMaps(anisotropy: number): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#C9C2B3';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#E6E6E6';
  rCtx.fillRect(0, 0, size, size);

  let seed = 5511;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1 + rand() * 3.8;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(232, 226, 212, 0.35)'
        : tone > 0.3
          ? 'rgba(165, 155, 138, 0.28)'
          : 'rgba(115, 108, 96, 0.24)';
    ctx.fillRect(x, y, rad, rad);

    hCtx.fillStyle = tone > 0.5 ? 'rgba(210,210,210,0.34)' : 'rgba(65,65,65,0.38)';
    hCtx.fillRect(x, y, rad, rad);
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 2, 2),
    normalMap: heightCanvasToNormalMap(hCanvas, 2.4, anisotropy, 2, 2),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 2, 2),
  };
}

export function createRibbedTankNormalMap(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Horizontal polyethylene reinforcement ribs
  for (const ry of [95, 185, 275, 365, 445]) {
    const grad = hCtx.createLinearGradient(0, ry - 14, 0, ry + 14);
    grad.addColorStop(0, '#808080');
    grad.addColorStop(0.5, '#EAEAEA');
    grad.addColorStop(1, '#808080');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, ry - 14, size, 28);
  }

  return heightCanvasToNormalMap(hCanvas, 3.0, anisotropy, 1, 1);
}

export function createRustedZincTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#74797D';
  ctx.fillRect(0, 0, 512, 512);

  // Corrugation ribs
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, 0, 6, 512);
    ctx.fillStyle = 'rgba(15,20,25,0.22)';
    ctx.fillRect(x + 8, 0, 6, 512);
  }

  // Authentic coastal salt rust patches
  const rustSpots = [
    [90, 120, 65],
    [220, 80, 48],
    [360, 210, 78],
    [140, 340, 72],
    [410, 390, 55],
    [280, 430, 44],
    [60, 440, 40],
  ];
  for (const [cx, cy, rad] of rustSpots) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, 'rgba(138, 63, 30, 0.85)');
    g.addColorStop(0.55, 'rgba(154, 82, 42, 0.48)');
    g.addColorStop(1, 'rgba(120, 70, 45, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(canvas, anisotropy, 3, 2);
}

export function createCoastalSandTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D7C39F';
  ctx.fillRect(0, 0, 512, 512);

  // Deterministic pseudo-random grit & coral flecks
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.7 + rand() * 2.1;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(244, 232, 206, 0.35)'
        : tone > 0.3
          ? 'rgba(176, 146, 104, 0.25)'
          : 'rgba(142, 112, 76, 0.22)';
    ctx.fillRect(x, y, r, r);
  }

  return configureColorTexture(canvas, anisotropy, 12, 12);
}

export function createConcreteBlockPbrMaps(anisotropy: number): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#7A746B';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EFEFEF';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const bw = size / cols;
  const bh = size / rows;

  let seed = 881;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const shade = ((r * 7 + c * 13) % 17) - 8;
      ctx.fillStyle = `rgb(${188 + shade}, ${184 + shade}, ${174 + shade})`;
      ctx.fillRect(x + 5, y + 5, bw - 10, bh - 10);

      hCtx.fillStyle = `rgb(${204 + shade * 2}, ${204 + shade * 2}, ${204 + shade * 2})`;
      hCtx.fillRect(x + 5, y + 5, bw - 10, bh - 10);
    }
  }

  for (let i = 0; i < 18000; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const sz = 1 + rand() * 2.5;
    const dark = rand() > 0.48;
    ctx.fillStyle = dark ? 'rgba(65, 62, 56, 0.2)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(px, py, sz, sz);
    hCtx.fillStyle = dark ? 'rgba(60, 60, 60, 0.38)' : 'rgba(240, 240, 240, 0.28)';
    hCtx.fillRect(px, py, sz, sz);
  }

  // Coastal salt weathering near bottom
  const weatherStart = Math.round(size * 0.68);
  const weather = ctx.createLinearGradient(0, weatherStart, 0, size);
  weather.addColorStop(0, 'rgba(110, 96, 78, 0)');
  weather.addColorStop(1, 'rgba(110, 96, 78, 0.34)');
  ctx.fillStyle = weather;
  ctx.fillRect(0, weatherStart, size, size - weatherStart);

  return {
    map: configureColorTexture(canvas, anisotropy, 2, 1),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.6, anisotropy, 2, 1),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 2, 1),
  };
}

export function createConcreteBlockTexture(anisotropy: number): THREE.CanvasTexture {
  return createConcreteBlockPbrMaps(anisotropy).map;
}

export function createTimberPlankPbrMaps(
  anisotropy: number,
  warmTone = false,
): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = warmTone ? '#734B26' : '#53483C';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#282828';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#E5E5E5';
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const ph = size / planks;
  let seed = warmTone ? 419 : 733;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const delta = ((i * 19) % 22) - 11;
    ctx.fillStyle = warmTone
      ? `rgb(${168 + delta}, ${120 + delta}, ${72 + delta})`
      : `rgb(${144 + delta}, ${130 + delta}, ${112 + delta})`;
    ctx.fillRect(0, y + 5, size, ph - 10);

    hCtx.fillStyle = '#DCDCDC';
    hCtx.fillRect(0, y + 5, size, ph - 10);

    // Fine longitudinal wood grain fibers
    for (let g = 0; g < 20; g++) {
      const gy = y + 8 + rand() * (ph - 16);
      ctx.strokeStyle =
        rand() > 0.45 ? 'rgba(52, 34, 18, 0.24)' : 'rgba(235, 224, 206, 0.14)';
      ctx.lineWidth = 1.5 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.33,
        gy + (rand() - 0.5) * 10,
        size * 0.66,
        gy + (rand() - 0.5) * 10,
        size,
        gy,
      );
      ctx.stroke();

      hCtx.strokeStyle = 'rgba(115, 115, 115, 0.45)';
      hCtx.lineWidth = 1.6;
      hCtx.stroke();
    }

    // Salt weathering streaks on dock planks
    if (!warmTone) {
      rCtx.fillStyle = `rgb(${210 + delta * 2}, ${210 + delta * 2}, ${210 + delta * 2})`;
    } else {
      rCtx.fillStyle = `rgb(${165 + delta * 2}, ${165 + delta * 2}, ${165 + delta * 2})`;
    }
    rCtx.fillRect(0, y + 5, size, ph - 10);
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 2, 4),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.4, anisotropy, 2, 4),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 2, 4),
  };
}

export function createTimberPlankTexture(
  anisotropy: number,
  warmTone = false,
): THREE.CanvasTexture {
  return createTimberPlankPbrMaps(anisotropy, warmTone).map;
}

export function createSeaweedPlotTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(20, 62, 44, 0.62)';
  ctx.fillRect(16, 16, w - 32, h - 32);

  ctx.strokeStyle = 'rgba(12, 44, 30, 0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Parallel seaweed cultivation ropes/lines + kelp frond clusters
  for (let y = 40; y < h - 32; y += 44) {
    ctx.strokeStyle = 'rgba(16, 54, 38, 0.92)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(w - 28, y);
    ctx.stroke();

    for (let x = 42; x < w - 42; x += 26) {
      const r = 6 + rand() * 8;
      ctx.fillStyle =
        rand() > 0.4 ? 'rgba(38, 88, 54, 0.88)' : 'rgba(24, 68, 42, 0.9)';
      ctx.beginPath();
      ctx.arc(x + (rand() - 0.5) * 8, y + (rand() - 0.5) * 10, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTexture(canvas, anisotropy, 1, 1);
}

export function createBreezeBlockPbrMaps(anisotropy: number): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Weathered mortar concrete lattice ribs ("bloques calados")
  ctx.fillStyle = '#B8B1A4';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#DCDCDC';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#E6E6E6';
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 9;
      const y = r * ch + 14;
      const w = cw - 18;
      const h = ch - 28;
      // Dark interior ventilation shadow inside each pierced block cell
      ctx.fillStyle = '#1E242B';
      ctx.fillRect(x, y, w, h);
      // Inner bottom bevel highlight
      ctx.fillStyle = 'rgba(220, 214, 202, 0.32)';
      ctx.fillRect(x, y + h - 4, w, 4);

      hCtx.fillStyle = '#181818';
      hCtx.fillRect(x, y, w, h);
      rCtx.fillStyle = '#F5F5F5';
      rCtx.fillRect(x, y, w, h);
    }
  }

  return {
    map: configureColorTexture(canvas, anisotropy, 2, 1),
    normalMap: heightCanvasToNormalMap(hCanvas, 3.6, anisotropy, 2, 1),
    roughnessMap: configureDataTexture(rCanvas, anisotropy, 2, 1),
  };
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 114);

  ctx.font = '500 26px system-ui, sans-serif';
  ctx.fillStyle = fgHex;
  ctx.globalAlpha = 0.82;
  ctx.fillText(subtitle, 256, 168);

  return configureColorTexture(canvas, anisotropy, 1, 1);
}
