import sharp from "sharp";
import { Rejected } from "../market/service";
export async function photo(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 180000 ||
    !/^data:image\/(png|jpeg);base64,/.test(value)
  )
    throw new Rejected("Use a JPEG or PNG under 125 KB");
  try {
    const raw = Buffer.from(value.slice(value.indexOf(",") + 1), "base64");
    const pipeline = sharp(raw, {
      limitInputPixels: 8000000,
      failOn: "warning",
    });
    const meta = await pipeline.metadata();
    if (!["png", "jpeg"].includes(meta.format || "")) throw Error();
    const bytes = await pipeline
      .rotate()
      .resize({
        width: 900,
        height: 900,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 72 })
      .toBuffer();
    if (bytes.length > 125000) throw Error();
    return "data:image/jpeg;base64," + bytes.toString("base64");
  } catch {
    throw new Rejected("Image cannot be decoded within the upload limits");
  }
}
