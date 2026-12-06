import { pagesIndex } from "@/lib/search-index";

// The pages index (lib/search.ts): every page's title, description and headings, exported as a
// file at build time and queried in the browser.
export const revalidate = false;

export const { staticGET: GET } = pagesIndex();
