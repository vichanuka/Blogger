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

/** Uploads an image File to an ImageKit folder. Returns { url, fileId }. */
export async function uploadImage(file, folder) {
  const response = await getImageKit().upload({
    file: Buffer.from(await file.arrayBuffer()),
    fileName: `${Date.now()}_${safeFileName(file.name)}`,
    folder,
  });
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
