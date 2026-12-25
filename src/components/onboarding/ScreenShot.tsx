import { cn } from '@/lib/utils';

interface ScreenShotProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Eerste scherm van de pagina: meteen laden in plaats van bij het scrollen. */
  priority?: boolean;
  className?: string;
}

/** Echt scherm van APEX Tracker (met demogegevens), zonder nagetekende laptop of telefoon errond. */
export function ScreenShot({ src, alt, width, height, priority = false, className }: ScreenShotProps) {
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('h-auto w-full rounded-[var(--radius)] border border-border shadow-card', className)}
    />
  );
}
