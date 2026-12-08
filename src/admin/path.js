// The dashboard is served on a private path, not on /admin.
// The same path is in vercel.json. Change both together.
export const ADMIN_BASE_PATH = "/igc.presendesy.techTeam-9c4f7a1e6b2d83";

export const ADMIN_HASH_PREFIX = `#${ADMIN_BASE_PATH}`;

const BASE_PATH_LOWER = ADMIN_BASE_PATH.toLowerCase();
const HASH_PREFIX_LOWER = ADMIN_HASH_PREFIX.toLowerCase();

/** The dashboard opens on the secret path, or on the same path after "#". */
export function isAdminRoute(pathname, hash) {
  return (
    (pathname || "").toLowerCase().startsWith(BASE_PATH_LOWER)
    || (hash || "").toLowerCase().startsWith(HASH_PREFIX_LOWER)
  );
}

/** Reads the page name after the secret path: "#<path>/settings" -> "settings". */
export function parseAdminPage(hash) {
  const fragment = hash || "";
  if (!fragment.toLowerCase().startsWith(HASH_PREFIX_LOWER)) return "overview";
  const page = fragment.slice(ADMIN_HASH_PREFIX.length).replace(/^\/+/, "").split(/[/?]/)[0];
  return page || "overview";
}

/** Hash for one dashboard page. */
export function adminPageHash(pageId) {
  return `${ADMIN_HASH_PREFIX}/${pageId === "overview" ? "" : pageId}`;
}
