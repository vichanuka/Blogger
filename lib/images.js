import { unlink } from "fs/promises";
import path from "path";
import { getImageKit } from "@/lib/config/imagekit";

// Image storage shared by blog thumbnails and author photos.

// Strip anything that is not a plain letter, digit, dot, dash or underscore from
// uploaded file names before they are used as the ImageKit file name.
function safeFileName(name) {
  const cleaned = `${name}`.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
  return cleaned || "image";
}

/**
 * An image couldn't be stored. Its message is safe to show to the admin (e.g. ImageKit rejecting
 * the API keys), so routes return it instead of a generic error.
 */
export class ImageUploadError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ImageUploadError";
  }
}

/** Uploads an image File to an ImageKit folder. Returns { url, fileId }; throws ImageUploadError. */
export async function uploadImage(file, folder) {
  let response;
  try {
    response = await getImageKit().upload({
      file: Buffer.from(await file.arrayBuffer()),
      fileName: `${Date.now()}_${safeFileName(file.name)}`,
      folder,
    });
  } catch (error) {
    // The ImageKit SDK rejects with a plain object ({ message, help }), not an Error, so it
    // would be logged as "{}". Wrap it in a real error that says what went wrong.
    const reason = error?.message || "unknown error";
    const hint = /authenticat/i.test(reason)
      ? " Check IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT in .env.local."
      : "";
    throw new ImageUploadError(`Image upload failed: ${reason}${hint}`, { cause: error });
  }
  return { url: response.url, fileId: response.fileId };
}

/**
 * Deletes a stored image: from ImageKit when it has a fileId, or, with allowLocal, from public/
 * (legacy blog thumbnails were saved there). Never throws: a failed cleanup is only logged.
 * Author photos never pass allowLocal, because their default (/author_img.png) is shared.
 */
export async function deleteStoredImage({ url, fileId, allowLocal = false }) {
  if (!url) return;
  const isRemoteUrl = url.startsWith("http://") || url.startsWith("https://");

  if (isRemoteUrl && fileId) {
    try {
      await getImageKit().deleteFile(fileId);
    } catch (error) {
      console.error("ImageKit cleanup failed for", fileId, "-", error.message);
    }
  } else if (!isRemoteUrl && allowLocal) {
    // basename() keeps the path inside public/ whatever is stored in the database.
    const imagePath = path.join(process.cwd(), "public", path.basename(url));
    try {
      await unlink(imagePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Local image cleanup failed:", error);
      }
    }
  }
}
