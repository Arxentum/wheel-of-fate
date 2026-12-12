/** A compass needle set across the broken colour rings of the printed wheel. */
export function WheelMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path d="M14 73A43 43 0 0 1 29 12L41 33A19 19 0 0 0 35 60Z" fill="var(--primary)" />
      <path d="M32 11A43 43 0 0 1 52 7L51 29A21 21 0 0 0 42 31Z M56 7A43 43 0 0 1 91 36L71 42A21 21 0 0 0 54 29Z" fill="#f4ad08" />
      <path d="M33 89A43 43 0 0 0 73 86L59 64A17 17 0 0 1 42 65Z" fill="#154b8a" />
      <path d="M73 86A43 43 0 0 0 92 62L67 55A18 18 0 0 1 59 64Z M44 51 27 3 59 44 94 16 55 56 8 83Z" fill="#121319" />
      <path d="M8 83 94 16 51 56Z" fill="#235e9a" />
      <circle cx="50" cy="50" r="5" fill="#ffb615" />
      <circle cx="8" cy="83" r="4" />
      <circle cx="94" cy="16" r="3.6" fill="var(--primary)" />
    </svg>
  );
}
