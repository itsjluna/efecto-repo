import React, { useEffect, useRef, useState } from 'react';
import './Cursor.css';

const Cursor = () => {
  const cursorRef = useRef(null);
  const rafRef = useRef(null);
  const posRef = useRef({ x: 0, y: 0 });
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  useEffect(() => {
    const checkTouch = () => {
      const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(isTouch);
    };

    window.addEventListener('resize', checkTouch, { passive: true });
    if (isTouchDevice) {
      return () => window.removeEventListener('resize', checkTouch);
    }

    const flushPosition = () => {
      rafRef.current = null;
      const el = cursorRef.current;
      if (el) {
        el.style.transform = `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`;
      }
    };

    const moveCursor = (e) => {
      posRef.current.x = e.clientX;
      posRef.current.y = e.clientY;

      const el = cursorRef.current;
      if (el && !el.classList.contains('visible')) {
        el.classList.add('visible');
      }

      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(flushPosition);
      }
    };

    const handleMouseDown = () => cursorRef.current?.classList.add('clicked');
    const handleMouseUp = () => cursorRef.current?.classList.remove('clicked');

    const handleMouseOver = (e) => {
      const target = e.target;
      const tag = target.tagName ? target.tagName.toLowerCase() : '';
      const isClickable =
        tag === 'a' ||
        tag === 'button' ||
        tag === 'input' ||
        Boolean(target.closest('a, button, .gallery-item'));

      cursorRef.current?.classList.toggle('hovered', isClickable);
    };

    const handleMouseLeave = () => cursorRef.current?.classList.remove('visible');
    const handleMouseEnter = () => cursorRef.current?.classList.add('visible');

    window.addEventListener('mousemove', moveCursor, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('mouseup', handleMouseUp, { passive: true });
    window.addEventListener('mouseover', handleMouseOver, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('mousemove', moveCursor);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, [isTouchDevice]);

  if (isTouchDevice) return null;

  return (
    <div ref={cursorRef} className="custom-cursor">
      <div className="cursor-sphere"></div>
    </div>
  );
};

export default Cursor;
