/**
 * Resolves a path in `public/` against the app's configured base path (Vite's `--base`, default
 * `/`), so hosting the built app under a sub-path (e.g. behind a reverse proxy at `/k1-portal/`)
 * doesn't require hand-editing asset references. Plain `./relative` paths would break here since
 * this is a client-routed SPA: the browser resolves a relative `src` against the *current* route
 * URL, not the page the app was first loaded from, so an image that resolves fine at `/` would
 * 404 once the user navigates to `/kiosk/<pubkey>`. `BASE_URL` is always root-relative, so it
 * stays correct across routes.
 */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}
