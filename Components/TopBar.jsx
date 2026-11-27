import { assets } from "@/Assets/assets";
import { SITE_NAME } from "@/lib/site";
import Image from "next/image";
import Link from "next/link";
import { SubscribeCta } from "./Header";
import SearchForm from "./SearchForm";

/** Logo, search box and Subscribe button. Used at the top of every public page except the home page. */
const TopBar = ({ searchValue = "" }) => {
  return (
    <div className="flex flex-wrap justify-between items-center gap-4">
      <Link href="/">
        <Image src={assets.logo} alt={`${SITE_NAME} home`} width={180} height={50} className="w-[130px] sm:w-auto" />
      </Link>
      <div className="flex items-center gap-4 sm:gap-6 w-full sm:w-auto">
        <SearchForm defaultValue={searchValue} className="flex-1 sm:w-64" />
        <SubscribeCta />
      </div>
    </div>
  );
};

export default TopBar;
