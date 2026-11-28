import { SubscribeCta } from "./Header";
import SearchForm from "./SearchForm";
import SiteLogo from "./SiteLogo";

/** Logo, search box and Subscribe button. Used at the top of every public page except the home page. */
const TopBar = ({ searchValue = "" }) => {
  return (
    <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4">
      <SiteLogo />
      <div className="flex items-center gap-4 sm:gap-6 w-full sm:w-auto">
        <SearchForm defaultValue={searchValue} className="flex-1 sm:w-64" />
        <SubscribeCta />
      </div>
    </div>
  );
};

export default TopBar;
