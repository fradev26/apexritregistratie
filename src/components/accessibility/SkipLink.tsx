import { useRef, useCallback } from 'react';

interface SkipLinkProps {
  targetId?: string;
  className?: string;
}

/**
 * Skip Link component for keyboard navigation accessibility.
 * Provides a way for keyboard users to skip repetitive navigation and jump directly to main content.
 * 
 * Usage:
 * 1. Add <SkipLink /> at the very beginning of your layout
 * 2. Ensure the main content area has id="main-content" (or specify a custom targetId)
 * 
 * The link is visually hidden until focused via keyboard (Tab).
 */
export function SkipLink({ targetId = 'main-content', className }: SkipLinkProps) {
  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      // Set focus to the target element
      target.setAttribute('tabindex', '-1');
      target.focus();
      // Scroll to the element
      target.scrollIntoView({ behavior: 'smooth' });
      // Remove tabindex after blur (cleanup)
      target.addEventListener('blur', () => {
        target.removeAttribute('tabindex');
      }, { once: true });
    }
  }, [targetId]);

  return (
    <a
      href={`#${targetId}`}
      onClick={handleClick}
      className={`
        sr-only focus:not-sr-only
        focus:absolute focus:top-4 focus:left-4 focus:z-[100]
        focus:bg-primary focus:text-primary-foreground
        focus:px-4 focus:py-2 focus:rounded-md
        focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
        font-medium text-sm
        transition-all duration-200
        ${className || ''}
      `}
      aria-label="Ga naar hoofdinhoud"
    >
      Ga naar hoofdinhoud
    </a>
  );
}

/**
 * Hook for managing focus when opening modals or dialogs.
 * Returns functions to trap and restore focus.
 */
export function useFocusManagement() {
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);

  const saveFocus = useCallback(() => {
    previouslyFocusedElement.current = document.activeElement as HTMLElement;
  }, []);

  const restoreFocus = useCallback(() => {
    if (previouslyFocusedElement.current && typeof previouslyFocusedElement.current.focus === 'function') {
      previouslyFocusedElement.current.focus();
      previouslyFocusedElement.current = null;
    }
  }, []);

  const focusFirst = useCallback((container: HTMLElement | null) => {
    if (!container) return;
    
    // Find the first focusable element
    const focusableElements = container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    
    if (focusableElements.length > 0) {
      focusableElements[0].focus();
    }
  }, []);

  return { saveFocus, restoreFocus, focusFirst };
}

/**
 * Announcer component for screen readers.
 * Use this to announce dynamic content changes that screen readers might miss.
 */
interface LiveRegionProps {
  message: string;
  assertive?: boolean;
}

export function LiveRegion({ message, assertive = false }: LiveRegionProps) {
  return (
    <div
      role={assertive ? 'alert' : 'status'}
      aria-live={assertive ? 'assertive' : 'polite'}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}

export default SkipLink;
