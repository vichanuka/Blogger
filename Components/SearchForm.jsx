import Form from "next/form";

/**
 * Search box that goes to /search?q=... It is a normal GET form, so it also works without
 * JavaScript; next/form adds client-side navigation when JavaScript is available.
 */
const SearchForm = ({ defaultValue = "", className = "" }) => {
  return (
    <Form action="/search" role="search" className={`flex border border-ink rounded-full bg-white overflow-hidden focus-within:ring-4 focus-within:ring-accent ${className}`}>
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        required
        maxLength={100}
        placeholder="Search posts"
        aria-label="Search posts"
        className="px-4 py-2 outline-none min-w-0 flex-1 text-sm"
      />
      <button type="submit" className="border-l border-ink px-4 text-sm font-semibold hover:bg-accent cursor-pointer">
        Search
      </button>
    </Form>
  );
};

export default SearchForm;
