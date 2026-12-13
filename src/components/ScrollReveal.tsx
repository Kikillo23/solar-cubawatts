import { ReactNode, useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 180) {
      setVisible(true);
      return;
    }

    const onForceReveal = () => setVisible(true);
    window.addEventListener('cubawatts:reveal', onForceReveal);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            window.removeEventListener('cubawatts:reveal', onForceReveal);
            break;
          }
        }
      },
      { threshold: 0, rootMargin: '420px 0px 320px 0px' },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener('cubawatts:reveal', onForceReveal);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${Math.min(delayMs, 60)}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`transition-[opacity,transform] duration-150 ${
        visible
          ? 'opacity-100 translate-y-0 reveal-visible'
          : 'opacity-0 translate-y-1'
      } ${className}`}
    >
      {children}
    </div>
  );
}
