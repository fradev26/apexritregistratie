import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Een nieuwe pagina opent bovenaan, of bij het anker uit de link (bv. /#pricing).
 * Bij vorige/volgende blijft de scrollpositie van de browser behouden.
 */
export function ScrollManager() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    if (navigationType !== 'POP') window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- enkel reageren op een andere pagina of een ander anker
  }, [pathname, hash]);

  return null;
}
