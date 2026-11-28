import { assets } from "@/Assets/assets";
import { SITE_NAME } from "@/lib/site";
import Image from "next/image";
import Link from "next/link";

/**
 * The site logo linking home, at the same size on every public page (home header and TopBar).
 * Change the size here only.
 */
const SiteLogo = ({ priority = false }) => (
  <Link href="/">
    <Image
      src={assets.logo}
      alt={`${SITE_NAME} home`}
      width={210}
      className="w-[150px] sm:w-[210px] h-auto"
      priority={priority}
    />
  </Link>
);

export default SiteLogo;
