export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const A4_ASPECT = A4_WIDTH_MM / A4_HEIGHT_MM; // ~0.7071
export const A4_EXPORT_WIDTH = 1240;
export const A4_EXPORT_HEIGHT = 1754;

export type DocumentFilter = 'normal' | 'cerahkan' | 'scan-bw';

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

/**
 * Compute the centered A4 guide rectangle (normalized 0..1) inside a frame
 * with the given pixel dimensions.
 */
export function getCenteredA4Guide(frameWidth: number, frameHeight: number): NormalizedRect {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return { x: 0.15, y: 0.08, width: 0.7, height: 0.84, confidence: 0 };
  }

  const maxH = 0.86;
  const maxW = 0.86;
  let normH = maxH;
  let normW = (normH * frameHeight * A4_ASPECT) / frameWidth;

  if (normW > maxW) {
    normW = maxW;
    normH = (normW * frameWidth) / (A4_ASPECT * frameHeight);
  }

  return {
    x: (1 - normW) / 2,
    y: (1 - normH) / 2,
    width: normW,
    height: normH,
    confidence: 0,
  };
}

/**
 * Detect bright rectangular paper bounds on a video/canvas frame.
 * Runs on a small downscaled sample for smooth real-time performance.
 */
export function detectPaperBounds(source: HTMLVideoElement | HTMLCanvasElement): NormalizedRect {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  const fallback = getCenteredA4Guide(srcW, srcH);

  if (srcW < 64 || srcH < 64) return fallback;

  const sampleW = 160;
  const sampleH = Math.max(60, Math.round((srcH / srcW) * sampleW));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return fallback;

  ctx.drawImage(source, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  // Compute average luminance and find bright pixels typical of white/cream A4 paper
  let sum = 0;
  const lum = new Float32Array(sampleW * sampleH);
  for (let i = 0; i < lum.length; i++) {
    const idx = i * 4;
    const y = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    lum[i] = y;
    sum += y;
  }

  const mean = sum / lum.length;
  const threshold = Math.max(135, Math.min(215, mean + 18));

  let minX = sampleW;
  let minY = sampleH;
  let maxX = -1;
  let maxY = -1;
  let brightCount = 0;

  // Ignore extreme 4% outer border to reduce edge glare noise
  const padX = Math.floor(sampleW * 0.04);
  const padY = Math.floor(sampleH * 0.04);

  for (let y = padY; y < sampleH - padY; y++) {
    for (let x = padX; x < sampleW - padX; x++) {
      if (lum[y * sampleW + x] >= threshold) {
        brightCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return fallback;

  const boxW = (maxX - minX) / sampleW;
  const boxH = (maxY - minY) / sampleH;
  const areaRatio = boxW * boxH;
  const fillRatio = brightCount / ((maxX - minX) * (maxY - minY));

  // Paper should occupy a reasonable portion of the frame and be fairly solid
  if (areaRatio < 0.16 || areaRatio > 0.92 || fillRatio < 0.42) {
    return fallback;
  }

  return {
    x: Math.max(0, minX / sampleW - 0.015),
    y: Math.max(0, minY / sampleH - 0.015),
    width: Math.min(1, boxW + 0.03),
    height: Math.min(1, boxH + 0.03),
    confidence: Math.min(1, fillRatio),
  };
}

/**
 * Crop the captured image to the detected/guided A4 region and normalize
 * output dimensions to crisp A4 proportions (1240 x 1754).
 */
export function cropAndNormalizeToA4(
  source: HTMLVideoElement | HTMLCanvasElement,
  cropRect?: NormalizedRect
): string {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  const rect = cropRect ?? getCenteredA4Guide(srcW, srcH);

  const sx = Math.max(0, Math.round(rect.x * srcW));
  const sy = Math.max(0, Math.round(rect.y * srcH));
  const sw = Math.max(1, Math.min(srcW - sx, Math.round(rect.width * srcW)));
  const sh = Math.max(1, Math.min(srcH - sy, Math.round(rect.height * srcH)));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = A4_EXPORT_WIDTH;
  outCanvas.height = A4_EXPORT_HEIGHT;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return '';

  // White paper background in case aspect ratio differs slightly
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_EXPORT_WIDTH, A4_EXPORT_HEIGHT);

  // Fit cropped paper cleanly inside A4 canvas
  const scale = Math.min(A4_EXPORT_WIDTH / sw, A4_EXPORT_HEIGHT / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = Math.round((A4_EXPORT_WIDTH - dw) / 2);
  const dy = Math.round((A4_EXPORT_HEIGHT - dh) / 2);

  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  return outCanvas.toDataURL('image/jpeg', 0.85);
}

/** Apply document enhancement filter before PDF export. */
export function applyDocumentFilter(dataUrl: string, filter: DocumentFilter): Promise<string> {
  return new Promise((resolve) => {
    if (filter === 'normal') {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      if (filter === 'cerahkan') {
        ctx.filter = 'brightness(118%) contrast(115%)';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      } else if (filter === 'scan-bw') {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          // Boost contrast & brighten paper background for crisp document look
          const stretched = Math.min(255, Math.max(0, (gray - 128) * 1.65 + 150));
          d[i] = stretched;
          d[i + 1] = stretched;
          d[i + 2] = stretched;
        }
        ctx.putImageData(imgData, 0, 0);
      }

      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.src = dataUrl;
  });
}
