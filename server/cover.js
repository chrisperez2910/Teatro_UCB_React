import sharp from "sharp";
import { HttpError } from "./http-error.js";
import { COVER_BYTES, COVER_TYPES } from "../shared/cover.js";

export async function prepareCover(input) {
  if (input == null) return null;
  const invalid = () =>
    new HttpError(
      400,
      "No se pudo leer la portada. Elige un JPG, PNG o WebP válido de hasta 5 MB.",
    );
  if (typeof input !== "string") throw invalid();
  const comma = input.indexOf(",");
  if (
    !COVER_TYPES.some(
      (type) => input.slice(0, comma) === "data:" + type + ";base64",
    )
  )
    throw invalid();
  const encoded = input.slice(comma + 1);
  if (encoded.length > Math.ceil(COVER_BYTES / 3) * 4)
    throw new HttpError(413, "La portada supera los 5 MB.");
  const bytes = Buffer.from(encoded, "base64");
  if (
    !bytes.length ||
    bytes.length > COVER_BYTES ||
    bytes.toString("base64") !== encoded
  )
    throw invalid();
  try {
    const image = sharp(bytes, {
      limitInputPixels: 40_000_000,
      failOn: "error",
    });
    const meta = await image.metadata();
    if (
      !["jpeg", "png", "webp"].includes(meta.format) ||
      input.slice(5, comma) !== "image/" + meta.format + ";base64"
    )
      throw invalid();
    return await image
      .rotate()
      .resize({
        width: 1200,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw invalid();
  }
}
