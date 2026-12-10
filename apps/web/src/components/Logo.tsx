/** The scissors-with-clock mark from the brandbook. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="205 90 555 840" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(512 530) scale(1.12) translate(-512 -512)">
        <path
          d="M512 490 L438 634 M512 490 L612 660"
          stroke="#FAF7F2"
          strokeWidth="44"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="392" cy="740" r="118" fill="none" stroke="#FAF7F2" strokeWidth="48" />
        <circle cx="650" cy="736" r="70" fill="none" stroke="#FAF7F2" strokeWidth="42" />
        <path
          d="M392 740 L346 714 M392 740 L452 706"
          stroke="#C8A165"
          strokeWidth="30"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="392" cy="740" r="19" fill="#C8A165" />
        <path
          d="M484 516 L356 160 Q388 128 426 152 L548 486 Z"
          fill="#FAF7F2"
          transform="rotate(-6 512 490)"
        />
        <path
          d="M540 516 L668 160 Q636 128 598 152 L476 486 Z"
          fill="#FAF7F2"
          transform="rotate(6 512 490)"
        />
        <circle cx="512" cy="490" r="24" fill="#C8A165" />
      </g>
    </svg>
  );
}

/** Mark plus the "my barber" word, as in the brandbook lockup. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark className="h-8 w-auto" />
      <span className="text-lg font-medium tracking-tight">my barber</span>
    </span>
  );
}
