import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { shouldResetScroll } from '../utils/scrollReset.js';

// React Router keeps the old scroll position between pages; start each new page at the top.
export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPathname = useRef(undefined);

  useLayoutEffect(() => {
    if (shouldResetScroll({ previousPathname: previousPathname.current, pathname, hash, navigationType })) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    previousPathname.current = pathname;
  }, [pathname, hash, navigationType]);

  return null;
}
