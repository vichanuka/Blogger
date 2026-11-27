import Form from "next/form";

/**
 * Search box that goes to /search?q=... It is a normal GET form, so it also works without
 * JavaScript; next/form adds client-side navigation when JavaScript is available.
 */
const SearchForm = ({ defaultValue = "", className = "" }) => {
  return (
    <Form action="/search" role="search" className={`flex border border-black bg-white ${className}`}>
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        required
        maxLength={100}
        placeholder="Search posts"
        aria-label="Search posts"
        className="px-3 py-2 outline-none min-w-0 flex-1 text-sm"
      />
      <button type="submit" className="border-l border-black px-3 text-sm font-medium hover:bg-black hover:text-white">
        Search
      </button>
    </Form>
  );
};

export default SearchForm;
