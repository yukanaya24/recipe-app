/** ブラウザで写真を縮小する。描き直すので、撮影場所などの付加情報は消える */
async function toJpeg(img: ImageBitmap, max: number, quality: number): Promise<Blob> {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("写真を変換できませんでした");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, ng) =>
    canvas.toBlob((b) => (b ? ok(b) : ng(new Error("写真を変換できませんでした"))), "image/jpeg", quality),
  );
}

export async function shrinkPhoto(file: File): Promise<{ full: Blob; thumb: Blob }> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    return { full: await toJpeg(img, 1600, 0.82), thumb: await toJpeg(img, 480, 0.78) };
  } finally {
    img.close();
  }
}
