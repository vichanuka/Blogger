import ImageKit from "imagekit";

let imagekitInstance = null;

/**
 * Returns a singleton ImageKit instance for server-side use.
 * Keeps credentials on the server — never import this in client components.
 */
export function getImageKit() {
  if (imagekitInstance) {
    return imagekitInstance;
  }

  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;

  if (!publicKey || !privateKey || !urlEndpoint) {
    throw new Error(
      "Missing ImageKit credentials. Please set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT in .env.local"
    );
  }

  imagekitInstance = new ImageKit({
    publicKey,
    privateKey,
    urlEndpoint,
  });

  return imagekitInstance;
}

export default getImageKit;

