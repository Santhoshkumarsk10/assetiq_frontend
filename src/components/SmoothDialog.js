'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';

/**
 * Reusable smooth-transition dialog wrapper (280ms spring open & close).
 */
export default function SmoothDialog({
  isOpen,
  onClose,
  children,
  maxWidth = 'max-w-md',
  zIndex = 'z-[1000]',
  className = '',
  closeOnBackdrop = true,
}) {
  const [rendered, setRendered] = useState(isOpen);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      const openTimer = setTimeout(() => setVisible(true), 20);
      return () => clearTimeout(openTimer);
    }
    setVisible(false);
    const closeTimer = setTimeout(() => setRendered(false), 280);
    return () => clearTimeout(closeTimer);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      lockScroll();
      const handleKeyDown = (e) => {
        if (e.key === 'Escape' && closeOnBackdrop) onClose?.();
      };
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        unlockScroll();
      };
    }
  }, [isOpen, onClose, closeOnBackdrop]);

  if (!rendered || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center ${zIndex} p-3 sm:p-4 overflow-y-auto transition-opacity duration-[280ms] ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      onClick={() => {
        if (closeOnBackdrop) onClose?.();
      }}
    >
      <div
        className={`bg-white rounded-2xl border border-slate-100 ${maxWidth} w-full shadow-2xl relative my-auto max-h-[90vh] overflow-y-auto transform transition-all duration-[280ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          visible ? 'scale-100 opacity-100 translate-y-0' : 'scale-95 opacity-0 translate-y-3'
        } ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

