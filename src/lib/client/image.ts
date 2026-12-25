const MAX_SIDE = 2000;

/** A product photo needs less detail than a bill. */
export const preparePhoto = (file: Blob) => shrink(file, 1000);
export const prepareBill = async (file: Blob) => (file.type === "application/pdf" ? file : shrink(file, MAX_SIDE));

/** Shrink a photo before upload. Also turns formats the browser can open into JPEG. */
async function shrink(file: Blob, maxSide: number): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85))) ?? file;
  } catch {
    return file;
  }
}
