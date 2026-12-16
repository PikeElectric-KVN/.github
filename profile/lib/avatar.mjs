// Reads the photo with sharp and reduces it to an N x N grid of brightness levels.
import sharp from 'sharp';

/**
 * @param {string} file  image path
 * @param {{grid?:number, crop?:'auto'|{left:number,top:number,width:number,height:number}}} opts
 *        crop values are fractions (0-1) of the image size. 'auto' lets sharp find the most
 *        interesting square (works well for a face in a photo).
 * @returns {Promise<{n:number, levels:Int8Array}>} -1 = background (empty square), 0 darkest ... 6 brightest
 */
export async function avatarGrid(file, { grid: n = 40, crop = 'auto' } = {}) {
  const meta = await sharp(file).metadata();
  let img = sharp(file).rotate();
  if (crop === 'auto') {
    img = img.resize(n, n, { fit: 'cover', position: sharp.strategy.attention });
  } else {
    const region = {
      left: Math.round(crop.left * meta.width),
      top: Math.round(crop.top * meta.height),
      width: Math.round(crop.width * meta.width),
      height: Math.round(crop.height * meta.height),
    };
    region.width = Math.min(region.width, meta.width - region.left);
    region.height = Math.min(region.height, meta.height - region.top);
    img = img
      .extract(region)
      .resize(n, n, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' });
  }
  const { data } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  // Background: transparent pixels, or (for photos without alpha) pixels close to the corner colour.
  const px = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
  const hasAlpha = Array.from({ length: n * n }, (_, i) => px(i)[3]).some((a) => a < 250);
  const corners = [0, n - 1, n * (n - 1), n * n - 1].map(px);
  const bg = [0, 1, 2].map((c) => corners.reduce((s, p) => s + p[c], 0) / 4);
  const isBg = (p) =>
    hasAlpha ? p[3] < 110 : Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]) < 28;

  const lum = new Float32Array(n * n).fill(-1);
  const values = [];
  for (let i = 0; i < n * n; i++) {
    const p = px(i);
    if (isBg(p)) continue;
    const y = 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
    lum[i] = y;
    values.push(y);
  }
  // Equalise: split the non-background pixels into 7 equal-sized brightness bands.
  values.sort((a, b) => a - b);
  const cuts = [1, 2, 3, 4, 5, 6].map((k) => values[Math.floor((k / 7) * (values.length - 1))] ?? 0);
  const levels = new Int8Array(n * n).fill(-1);
  for (let i = 0; i < n * n; i++) {
    if (lum[i] < 0) continue;
    let level = 0;
    for (const c of cuts) if (lum[i] > c) level++;
    levels[i] = level;
  }
  return { n, levels };
}
