// Any picture a browser can decode becomes a PNG, at most 2600 px on its long side.
export async function toPng(blob) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
  if (k === 1 && blob.type === "image/png") {
    // already what we keep: no need to draw and encode it again
    const same = { png: blob.slice(0, blob.size, "image/png"), width: bmp.width, height: bmp.height };
    bmp.close?.();
    return same;
  }
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const png = await new Promise((r) => c.toBlob(r, "image/png"));
  if (!png) throw new Error("could not read that picture");
  return { png, width: c.width, height: c.height };
}
