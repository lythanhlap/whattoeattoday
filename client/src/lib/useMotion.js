import { useCallback, useEffect, useRef, useState } from 'react';
import { countUpValue } from '../utils/countUp.js';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotionNow() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(REDUCED_QUERY).matches;
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotionNow);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(REDUCED_QUERY);
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

// Reveals an element the first time it scrolls into view. Content stays visible
// when motion is reduced or IntersectionObserver is unavailable.
export function useReveal() {
  const [node, setNode] = useState(null);
  const [visible, setVisible] = useState(
    () => prefersReducedMotionNow() || typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (visible || !node) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, visible]);

  return [setNode, visible];
}

export function revealClass(visible, extra = '') {
  return `${extra} reveal${visible ? ' is-visible' : ''}`.trim();
}

export function useCountUp(target, durationMs = 1400) {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (reduced || typeof target !== 'number' || !Number.isFinite(target)) {
      setValue(target);
      return undefined;
    }
    let frame = 0;
    const startedAt = performance.now();
    setValue(0);
    const tick = (now) => {
      const next = countUpValue(target, now - startedAt, durationMs);
      setValue(next);
      if (next !== target) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, reduced]);

  return value;
}

// Pointer parallax: writes --px/--py (-1..1) on the element so CSS layers can
// drift by different amounts. Disabled for touch pointers and reduced motion.
export function usePointerParallax() {
  const reduced = usePrefersReducedMotion();
  const frameRef = useRef(0);

  const onPointerMove = useCallback((event) => {
    if (reduced || event.pointerType === 'touch') return;
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      element.style.setProperty('--px', x.toFixed(3));
      element.style.setProperty('--py', y.toFixed(3));
    });
  }, [reduced]);

  const onPointerLeave = useCallback((event) => {
    const element = event.currentTarget;
    cancelAnimationFrame(frameRef.current);
    element.style.setProperty('--px', '0');
    element.style.setProperty('--py', '0');
  }, []);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  return { onPointerMove, onPointerLeave };
}
