import { useEffect, useRef, useCallback } from "react";

export const useScrollHighlight = () => {
  const observerRef = useRef<IntersectionObserver | null>(null);

  const observe = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    if (!observerRef.current) {
      observerRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in-view");
            }
          });
        },
        {
          threshold: 0.1,
          rootMargin: "0px 0px -50px 0px",
        }
      );
    }

    const highlights = element.querySelectorAll(".section-highlight");
    highlights.forEach((el) => {
      observerRef.current?.observe(el);
    });
  }, []);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
    };
  }, []);

  return { observe };
};
