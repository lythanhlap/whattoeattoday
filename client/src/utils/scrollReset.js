// Decides whether a route change should start the new page at the top.
// - A new page (PUSH/REPLACE to another pathname) starts at the top.
// - Query-only changes (filters, pagination, pantry items) keep the page where it is.
// - Links with a #hash let the page scroll to that section itself.
// - Back/forward (POP) leaves the position to the browser.
export function shouldResetScroll({ previousPathname, pathname, hash, navigationType }) {
  if (previousPathname === undefined || previousPathname === pathname) return false;
  if (hash) return false;
  return navigationType !== 'POP';
}
