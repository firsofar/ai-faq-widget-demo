export function BrandMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden="true"
    >
      <line x1="5" y1="3.5" x2="19" y2="3.5" />
      <line x1="12" y1="3.5" x2="12" y2="12.5" />
      <polygon points="12,12.5 16.5,16.5 12,21 7.5,16.5" />
    </svg>
  );
}
