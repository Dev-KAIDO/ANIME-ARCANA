import * as THREE from 'three';

/**
 * Generates a high-resolution (1024×1024) transparent dark-anime sumi-e painted
 * Kon Spirit Fox head texture: jagged ink brush mane, deep shadowed porcelain
 * skull mask, glowing slanted crimson eyes with comet trails, curved ivory
 * fangs, roaring molten abyssal maw, and asymmetric manga ink splatters.
 */
export function createPaintedKonFoxTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.53;

  const drawSym = (fn: (s: 1 | -1) => void) => {
    for (const s of [-1, 1] as const) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, 1);
      fn(s);
      ctx.restore();
    }
  };

  // Helper: tapered dry-brush stroke
  const inkStroke = (
    x0: number,
    y0: number,
    cpx: number,
    cpy: number,
    x1: number,
    y1: number,
    color: string,
    width: number,
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cpx, cpy, x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  // 1. Dark sumi-e abyssal smoke backing (tight, NOT a muddy red square)
  ctx.save();
  ctx.translate(cx, cy);
  const backGrad = ctx.createRadialGradient(0, -10, 40, 0, -10, 390);
  backGrad.addColorStop(0, 'rgba(12, 2, 8, 0.88)');
  backGrad.addColorStop(0.55, 'rgba(16, 2, 10, 0.52)');
  backGrad.addColorStop(0.82, 'rgba(180, 14, 48, 0.16)');
  backGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = backGrad;
  ctx.beginPath();
  ctx.arc(0, -10, 390, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flowing asymmetric black ink brush tendrils bursting outward
  ctx.save();
  ctx.translate(cx, cy);
  const tendrils: Array<[number, number, number, number, number, number, string, number]> = [
    [-210, -250, -340, -330, -455, -245, '#070108', 18],
    [220, -240, 365, -310, 468, -205, '#070108', 16],
    [-245, 35, -370, 5, -475, 110, '#090109', 14],
    [245, 20, 385, -18, 465, 85, '#090109', 15],
    [-190, 185, -295, 265, -390, 355, '#090109', 12],
    [185, 180, 305, 250, 402, 330, '#090109', 11],
    [-120, -280, -230, -415, -330, -460, '#e11d48', 7],
    [125, -270, 245, -410, 365, -445, '#ff1744', 7],
  ];
  for (const t of tendrils) inkStroke(...t);

  // Flying ink droplets
  const drops: Array<[number, number, number, string]> = [
    [-382, -162, 12, '#060108'],
    [-424, -22, 8, '#060108'],
    [-356, 178, 10, '#e11d48'],
    [398, -142, 11, '#060108'],
    [438, 18, 7, '#060108'],
    [352, 165, 9, '#fb923c'],
    [-275, -372, 8, '#060108'],
    [292, -360, 10, '#ff1744'],
    [-188, 300, 7, '#060108'],
    [214, 290, 9, '#060108'],
  ];
  for (const [x, y, r, col] of drops) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Massive swept demon Kitsune ears (obsidian outer crest + shadowed porcelain + blazing crimson flame)
  drawSym(() => {
    // Deep ink silhouette
    ctx.fillStyle = '#050107';
    ctx.beginPath();
    ctx.moveTo(64, -148);
    ctx.quadraticCurveTo(175, -285, 318, -478);
    ctx.quadraticCurveTo(324, -280, 262, -62);
    ctx.lineTo(148, -98);
    ctx.closePath();
    ctx.fill();

    // Shaded bone-ivory outer blade
    const earGrad = ctx.createLinearGradient(88, -155, 296, -445);
    earGrad.addColorStop(0, '#cfc3cc');
    earGrad.addColorStop(0.35, '#f6eff3');
    earGrad.addColorStop(0.85, '#e8dae2');
    earGrad.addColorStop(1, '#fda4af');
    ctx.fillStyle = earGrad;
    ctx.beginPath();
    ctx.moveTo(92, -145);
    ctx.quadraticCurveTo(178, -268, 296, -432);
    ctx.quadraticCurveTo(290, -258, 232, -88);
    ctx.closePath();
    ctx.fill();

    // Blazing dark-crimson inner ear void
    const innerGrad = ctx.createLinearGradient(132, -142, 262, -372);
    innerGrad.addColorStop(0, '#450412');
    innerGrad.addColorStop(0.42, '#dc2626');
    innerGrad.addColorStop(0.82, '#ff1744');
    innerGrad.addColorStop(1, '#1e0109');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(132, -135);
    ctx.quadraticCurveTo(188, -242, 268, -368);
    ctx.quadraticCurveTo(254, -226, 206, -104);
    ctx.closePath();
    ctx.fill();

    // Crisp ear-tip shadow ink dip
    ctx.fillStyle = '#060108';
    ctx.beginPath();
    ctx.moveTo(254, -338);
    ctx.lineTo(318, -478);
    ctx.quadraticCurveTo(308, -346, 286, -276);
    ctx.closePath();
    ctx.fill();

    // Sumi-e hatch streaks inside ear
    inkStroke(175, -162, 202, -230, 236, -310, 'rgba(6,1,8,0.52)', 6);
    inkStroke(194, -136, 214, -198, 240, -265, 'rgba(255,235,238,0.38)', 3);
  });

  // 3. Swept predator cheek mane (layered jagged fur blades with fiery rim)
  drawSym(() => {
    const blades: Array<[number, number, number, number, number, number, string]> = [
      [152, -110, 365, -125, 224, -12, '#070109'],
      [164, -76, 336, -98, 214, 0, '#e9dce4'],
      [182, -24, 418, 8, 236, 78, '#050107'],
      [174, -8, 378, 12, 224, 62, '#f4ecf1'],
      [184, 38, 355, 136, 178, 154, '#060108'],
      [178, 52, 318, 124, 172, 138, '#d5cbd3'],
      [195, 12, 344, 24, 230, 68, '#dc2626'],
    ];
    for (const [x0, y0, x1, y1, x2, y2, col] of blades) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
    inkStroke(170, -45, 260, -40, 345, -16, '#09020b', 5);
    inkStroke(168, 22, 248, 36, 326, 62, '#09020b', 5);
  });

  // 4. Lower jaw & deep roaring obsidian-crimson abyssal maw
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#040006';
  ctx.beginPath();
  ctx.moveTo(-206, 20);
  ctx.quadraticCurveTo(-182, 228, -56, 348);
  ctx.lineTo(0, 382);
  ctx.lineTo(56, 348);
  ctx.quadraticCurveTo(182, 228, 206, 20);
  ctx.closePath();
  ctx.fill();

  // Molten crimson-amber inner throat glow
  const mawGrad = ctx.createRadialGradient(0, 145, 16, 0, 165, 205);
  mawGrad.addColorStop(0, '#ff8a00');
  mawGrad.addColorStop(0.26, '#ff1744');
  mawGrad.addColorStop(0.62, '#5c0219');
  mawGrad.addColorStop(1, '#060108');
  ctx.fillStyle = mawGrad;
  ctx.beginPath();
  ctx.moveTo(-162, 42);
  ctx.quadraticCurveTo(-124, 212, 0, 304);
  ctx.quadraticCurveTo(124, 212, 162, 42);
  ctx.closePath();
  ctx.fill();

  // Dramatic roaring tongue silhouette
  ctx.fillStyle = '#be123c';
  ctx.beginPath();
  ctx.moveTo(-72, 232);
  ctx.quadraticCurveTo(-24, 175, 0, 186);
  ctx.quadraticCurveTo(28, 174, 72, 232);
  ctx.quadraticCurveTo(0, 294, -72, 232);
  ctx.closePath();
  ctx.fill();

  // Sharp bone lower jaw rim
  ctx.strokeStyle = '#efe5ec';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-144, 178);
  ctx.quadraticCurveTo(-76, 316, 0, 348);
  ctx.quadraticCurveTo(76, 316, 144, 178);
  ctx.stroke();
  ctx.restore();

  // 5. Sharp curved lower predator fangs
  drawSym(() => {
    const drawFang = (bx: number, by: number, w: number, h: number) => {
      const fGrad = ctx.createLinearGradient(bx, by, bx, by - h);
      fGrad.addColorStop(0, '#d8cbd4');
      fGrad.addColorStop(0.55, '#ffffff');
      fGrad.addColorStop(1, '#fff1f2');
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = '#050107';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, by);
      ctx.quadraticCurveTo(bx - w * 0.25, by - h * 0.58, bx - w * 0.12, by - h);
      ctx.quadraticCurveTo(bx + w * 0.35, by - h * 0.48, bx + w * 0.5, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawFang(70, 268, 38, 114);
    drawFang(116, 206, 28, 76);
    drawFang(28, 288, 22, 54);
  });

  // 6. Sculpted porcelain Kitsune skull & menacing tapered snout with dramatic manga shadow
  ctx.save();
  ctx.translate(cx, cy);
  const skullGrad = ctx.createLinearGradient(-120, -230, 120, 110);
  skullGrad.addColorStop(0, '#c8b8c4');
  skullGrad.addColorStop(0.32, '#f9f2f6');
  skullGrad.addColorStop(0.68, '#ebe0e8');
  skullGrad.addColorStop(1, '#bdaab8');
  ctx.fillStyle = skullGrad;
  ctx.strokeStyle = '#050107';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(0, -222);
  ctx.quadraticCurveTo(188, -198, 232, -38);
  ctx.lineTo(164, 62);
  ctx.lineTo(74, 96);
  ctx.lineTo(0, 128);
  ctx.lineTo(-74, 96);
  ctx.lineTo(-164, 62);
  ctx.lineTo(-232, -38);
  ctx.quadraticCurveTo(-188, -198, 0, -222);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp shadowed forehead crest & nasal ridge
  ctx.fillStyle = '#09020b';
  ctx.beginPath();
  ctx.moveTo(0, -222);
  ctx.lineTo(28, -94);
  ctx.lineTo(36, 36);
  ctx.lineTo(0, 74);
  ctx.lineTo(-36, 36);
  ctx.lineTo(-28, -94);
  ctx.closePath();
  ctx.fill();

  // Cross-hatch manga ink shadow lines across brow & temples
  inkStroke(-180, -112, -120, -148, -56, -158, 'rgba(6,1,8,0.42)', 6);
  inkStroke(180, -112, 120, -148, 56, -158, 'rgba(6,1,8,0.42)', 6);
  inkStroke(-170, -88, -118, -124, -68, -134, 'rgba(6,1,8,0.32)', 4);
  inkStroke(170, -88, 118, -124, 68, -134, 'rgba(6,1,8,0.32)', 4);

  // Glossy black predator nose
  ctx.fillStyle = '#050107';
  ctx.beginPath();
  ctx.moveTo(-48, 48);
  ctx.quadraticCurveTo(0, 26, 48, 48);
  ctx.quadraticCurveTo(32, 92, 0, 106);
  ctx.quadraticCurveTo(-32, 92, -48, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-12, 56, 14, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Blazing crimson diamond Kitsune seal on forehead
  ctx.save();
  ctx.shadowColor = '#ff1744';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ff1744';
  ctx.beginPath();
  ctx.moveTo(0, -186);
  ctx.lineTo(30, -122);
  ctx.lineTo(0, -64);
  ctx.lineTo(-30, -122);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff1f2';
  ctx.beginPath();
  ctx.moveTo(0, -150);
  ctx.lineTo(10, -122);
  ctx.lineTo(0, -96);
  ctx.lineTo(-10, -122);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 7. Upper razor-curved fangs dropping over the roaring maw (with faint crimson drip)
  drawSym(() => {
    const drawUpperFang = (bx: number, by: number, w: number, h: number) => {
      const fGrad = ctx.createLinearGradient(bx, by, bx, by + h);
      fGrad.addColorStop(0, '#f4edf1');
      fGrad.addColorStop(0.65, '#ffffff');
      fGrad.addColorStop(1, '#fecdd3');
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = '#050107';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, by);
      ctx.quadraticCurveTo(bx - w * 0.16, by + h * 0.58, bx + w * 0.08, by + h);
      ctx.quadraticCurveTo(bx + w * 0.44, by + h * 0.48, bx + w * 0.5, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawUpperFang(88, 72, 46, 134);
    drawUpperFang(140, 52, 32, 86);
    drawUpperFang(38, 96, 26, 56);
  });

  // 8. Menacing deep-shadowed V-brow + blazing demon eyes + razor comet eye-streaks
  drawSym(() => {
    // Sweeping fiery eye-energy trail streaking sharply past the ears
    ctx.save();
    ctx.shadowColor = '#ff1744';
    ctx.shadowBlur = 24;
    const trailGrad = ctx.createLinearGradient(115, -50, 420, -185);
    trailGrad.addColorStop(0, '#ff1744');
    trailGrad.addColorStop(0.45, '#fb923c');
    trailGrad.addColorStop(1, 'rgba(255, 23, 68, 0)');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.moveTo(140, -68);
    ctx.quadraticCurveTo(265, -96, 430, -210);
    ctx.quadraticCurveTo(295, -54, 146, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Heavy ink eye socket
    ctx.fillStyle = '#040006';
    ctx.beginPath();
    ctx.moveTo(22, -16);
    ctx.lineTo(202, -118);
    ctx.lineTo(176, -28);
    ctx.quadraticCurveTo(100, -4, 30, -2);
    ctx.closePath();
    ctx.fill();

    // Blazing crimson-gold eye blade
    ctx.save();
    ctx.shadowColor = '#ff1744';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.moveTo(42, -20);
    ctx.lineTo(182, -92);
    ctx.lineTo(158, -40);
    ctx.quadraticCurveTo(102, -20, 42, -20);
    ctx.closePath();
    ctx.fill();

    // Hot amber-white slit core
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.ellipse(114, -48, 30, 8, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Razor vertical demon pupil
    ctx.fillStyle = '#080108';
    ctx.beginPath();
    ctx.ellipse(114, -48, 5.5, 22, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold crimson Kitsune cheek warpaint brush slashes
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(160, -14);
    ctx.lineTo(204, -36);
    ctx.lineTo(122, 58);
    ctx.lineTo(96, 46);
    ctx.closePath();
    ctx.fill();
    inkStroke(182, 8, 162, 32, 134, 58, '#e11d48', 11);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a crisp 512×512 transparent calligraphic magic rune circle texture
 * used for stacked Fireball charge rings, Lightning Blade summoning circles, and
 * Domain/Void anticipation halos.
 */
export function createMagicRuneCircleTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 10;

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, 152, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();

  // Hexagram interlocking triangles
  ctx.lineWidth = 4;
  for (const offset of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = offset + (i * Math.PI * 2) / 3 - Math.PI / 2;
      const px = Math.cos(a) * 204;
      const py = Math.sin(a) * 204;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Stylized arcane rune ticks around the outer collar
  ctx.lineWidth = 3.5;
  const glyphCount = 16;
  for (let i = 0; i < glyphCount; i++) {
    const a = (i / glyphCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -178);
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.stroke();
    } else if (i % 3 === 1) {
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(8, -10);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 12);
      ctx.moveTo(-7, 6);
      ctx.lineTo(7, -2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
