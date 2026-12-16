function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src.startsWith("http://") || src.startsWith("https://")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for combine"));
    img.src = src;
  });
}

/**
 * Draw before & after side by side on one canvas; returns JPEG blob.
 */
export async function combineBeforeAfterToBlob(beforeUrl, afterUrl, options = {}) {
  const gap = options.gap ?? 20;
  const maxTotalWidth = options.maxTotalWidth ?? 2400;
  const maxSlotHeight = options.maxSlotHeight ?? 1600;
  const slotW = (maxTotalWidth - gap) / 2;

  const [before, after] = await Promise.all([
    loadImage(beforeUrl),
    loadImage(afterUrl),
  ]);

  const fit = (img, boxW, boxH) => {
    const r = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight, 1);
    const w = img.naturalWidth * r;
    const h = img.naturalHeight * r;
    return { w, h };
  };

  const d1 = fit(before, slotW, maxSlotHeight);
  const d2 = fit(after, slotW, maxSlotHeight);
  const canvasH = Math.ceil(Math.max(d1.h, d2.h));
  const canvasW = Math.ceil(d1.w + gap + d2.w);

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);

  const y1 = (canvasH - d1.h) / 2;
  const y2 = (canvasH - d2.h) / 2;
  ctx.drawImage(before, 0, y1, d1.w, d1.h);
  ctx.drawImage(after, d1.w + gap, y2, d2.w, d2.h);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Could not create image file"));
        else resolve(blob);
      },
      "image/jpeg",
      0.92,
    );
  });
}

export async function downloadCombinedBeforeAfter(beforeUrl, afterUrl, filename) {
  const blob = await combineBeforeAfterToBlob(beforeUrl, afterUrl);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename || "decormate-before-after.jpg";
  a.click();
  URL.revokeObjectURL(a.href);
}
