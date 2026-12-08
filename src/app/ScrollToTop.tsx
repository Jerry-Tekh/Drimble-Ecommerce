import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Reset scroll when navigation changes to a different page. */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
