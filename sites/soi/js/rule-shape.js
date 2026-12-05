// In the source tree this re-exports the kit's rule checker, so there is one copy.
// tools/build.mjs replaces this file with that copy when it builds the site.
export { validateRule, CHECK_KINDS } from "../../../kit/lib/validate-desk.mjs";
