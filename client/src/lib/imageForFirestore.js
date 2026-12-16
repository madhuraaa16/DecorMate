/**
 * Compress room photos to JPEG data URLs small enough for Firestore (~450k chars per image).
 */
function bitmapToJpegDataUrl(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) {
          reject(new Error("Could not encode image"));
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read image"));
        reader.readAsDataURL(b);
      },
      "image/jpeg",
      quality,
    );
  });
}

export async function compressImageSrcToDataUrl(src, maxChars = 450000) {
  const blob = await fetch(src).then((r) => r.blob());
  let bitmap = await createImageBitmap(blob);
  let maxSide = 1400;
  let quality = 0.85;

  try {
    for (let attempt = 0; attempt < 16; attempt++) {
      const dataUrl = await bitmapToJpegDataUrl(bitmap, maxSide, quality);
      if (typeof dataUrl === "string" && dataUrl.length <= maxChars) {
        return dataUrl;
      }
      if (quality > 0.42) quality -= 0.07;
      else maxSide = Math.round(maxSide * 0.82);
    }

    bitmap.close();
    bitmap = await createImageBitmap(blob);
    const fallback = await bitmapToJpegDataUrl(bitmap, 560, 0.42);
    if (fallback.length > maxChars * 2) {
      throw new Error(
        "Images are too large for Firestore even after compression. Try smaller originals.",
      );
    }
    return fallback;
  } finally {
    try {
      bitmap.close();
    } catch {
      /* ignore */
    }
  }
}
