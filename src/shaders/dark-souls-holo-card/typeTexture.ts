import * as THREE from "three";

const CINZEL_WOFF2_URL =
  "https://ublctyddhtbgaersvxxb.supabase.co/storage/v1/object/public/threeui-media/scene-images/embedded/95f31cb4ff0d194ce901ffdcca2e190387f1592e81ad4e529101ae97d0ddab1d.woff2";

let fontPromise: Promise<void> | null = null;

export function ensureCinzelFont(): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve();
  }
  if (fontPromise) return fontPromise;

  fontPromise = (async () => {
    try {
      const already = Array.from(document.fonts).some(
        (f) => f.family.replace(/['"]/g, "") === "Cinzel" && f.status === "loaded"
      );
      if (!already) {
        const face = new FontFace("Cinzel", `url(${CINZEL_WOFF2_URL}) format("woff2")`, {
          weight: "400 900",
          style: "normal",
        });
        const loaded = await face.load();
        document.fonts.add(loaded);
      }
      await document.fonts.ready;
    } catch {
      // Fall back cleanly to serif if network font is unavailable
    }
  })();

  return fontPromise;
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  if (!text.length) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += tracking;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  tracking: number,
  maxWidth: number
) {
  let width = measureTrackedText(ctx, text, tracking);
  let scaleX = 1;
  if (width > maxWidth) {
    scaleX = maxWidth / width;
    width = maxWidth;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let x = -measureTrackedText(ctx, text, tracking) / 2;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, x, 0);
    x += ctx.measureText(ch).width + tracking;
  }
  ctx.restore();
}

function makeLayerCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function drawAllLabels(
  ctx: CanvasRenderingContext2D,
  w: number,
  includeOrnaments = true,
  isInkPass = false
) {
  const cx = w / 2;
  ctx.fillStyle = "#ffffff";

  if (!isInkPass) {
    // Top Main Title: "THE CHOSEN ONE" (centered at y = 242 matching original)
    ctx.font = '700 84px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, "THE CHOSEN ONE", cx, 240, 12, 1020);

    // Top Subtitle: "TEAM LEAD · EDUNOVA 2026" (centered at y = 314)
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, "TEAM LEAD · EDUNOVA 2026", cx, 314, 7.5, 960);

    // Bottom Kicker: "HACKATHON PASS" (centered at y = 2584)
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, "HACKATHON PASS", cx, 2584, 8, 560);

    if (includeOrnaments) {
      // Hairlines flanking "HACKATHON PASS"
      const ruleW = 140;
      const gapFromCenter = 248;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(cx - gapFromCenter - ruleW, 2584);
      ctx.lineTo(cx - gapFromCenter, 2584);
      ctx.moveTo(cx + gapFromCenter, 2584);
      ctx.lineTo(cx + gapFromCenter + ruleW, 2584);
      ctx.stroke();

      // Tiny engraved diamonds at inner endpoints
      for (const side of [-1, 1]) {
        const dx = cx + side * (gapFromCenter - 8);
        ctx.beginPath();
        ctx.moveTo(dx, 2578);
        ctx.lineTo(dx + 6, 2584);
        ctx.lineTo(dx, 2590);
        ctx.lineTo(dx - 6, 2584);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Bottom Plate Title: "EDUNOVA 2026" (replaces "LINK THE FIRE", centered at y = 2652)
    ctx.font = '700 80px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, "EDUNOVA 2026", cx, 2652, 11, 930);
  } else {
    // Ink channel (G) subtle outline/anchor under fine kicker lines
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    drawTrackedText(ctx, "HACKATHON PASS", cx, 2584, 8, 560);
  }
}

export async function createChosenOneTypeTexture(maxAnisotropy: number): Promise<THREE.CanvasTexture> {
  await ensureCinzelFont();

  const W = 2048;
  const H = 3072;

  // 1. Sharp Foil Mask (R) + Ink Mask (G)
  const foilLayer = makeLayerCanvas(W, H);
  drawAllLabels(foilLayer.ctx, W, true, false);

  const inkLayer = makeLayerCanvas(W, H);
  drawAllLabels(inkLayer.ctx, W, false, true);

  // 2. Soft Emboss Heightmap (B) via blur
  const heightLayer = makeLayerCanvas(W, H);
  heightLayer.ctx.filter = "blur(6px)";
  heightLayer.ctx.drawImage(foilLayer.canvas, 0, 0);
  heightLayer.ctx.filter = "blur(2px)";
  heightLayer.ctx.globalAlpha = 0.65;
  heightLayer.ctx.drawImage(foilLayer.canvas, 0, 0);
  heightLayer.ctx.filter = "none";
  heightLayer.ctx.globalAlpha = 1;

  // 3. Drop Shadow Mask (A) offset slightly down-right
  const shadowLayer = makeLayerCanvas(W, H);
  shadowLayer.ctx.filter = "blur(10px)";
  shadowLayer.ctx.drawImage(foilLayer.canvas, 0, 8);
  shadowLayer.ctx.filter = "none";

  // Pack channels into RGBA matching TYPE_FRAG:
  // R = foil mask, G = ink mask, B = emboss height, A = drop shadow
  const out = makeLayerCanvas(W, H);
  const rData = foilLayer.ctx.getImageData(0, 0, W, H).data;
  const gData = inkLayer.ctx.getImageData(0, 0, W, H).data;
  const bData = heightLayer.ctx.getImageData(0, 0, W, H).data;
  const aData = shadowLayer.ctx.getImageData(0, 0, W, H).data;

  const packed = out.ctx.createImageData(W, H);
  const dst = packed.data;
  const len = W * H * 4;
  for (let i = 0; i < len; i += 4) {
    dst[i] = rData[i]; // R: foil
    dst[i + 1] = gData[i]; // G: ink
    dst[i + 2] = bData[i]; // B: emboss height
    dst[i + 3] = Math.min(255, Math.round(aData[i] * 0.78)); // A: soft shadow
  }
  out.ctx.putImageData(packed, 0, 0);

  const tex = new THREE.CanvasTexture(out.canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  tex.needsUpdate = true;
  return tex;
}
