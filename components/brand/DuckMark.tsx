/**
 * The Quetro duck (steamer duck): a flat charcoal silhouette with an orange beak.
 * A subtle brand mark — never a cartoon, no face or expression (DESIGN_SYSTEM §6).
 */
export function DuckMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 44"
      width={size}
      height={(size * 44) / 64}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="var(--color-ink)"
        d="M1 13.5c5.4 2.4 9.6 5.6 12.6 9.2 3.4-2.6 8.2-3.7 14-3.7h9.2c-.6-1.2-.9-2.6-.9-4.2C35.9 9.4 40.6 5 46.6 5c5.6 0 9.6 3.8 9.6 8.8 0 2.9-1.4 5.2-3.7 6.6-1.6 1-2.2 2.6-1.9 4.6 1.2 8.4-5.4 14-15.8 14H21.6C12.4 39 7.2 34.6 7.2 28.2c0-5.6-2.2-10.4-6.2-14.7Z"
      />
      <path
        fill="var(--color-brand)"
        d="M55.6 11.6 63.2 14.6c.6.25.55 1.1-.07 1.27L56 17.8c.25-.9.36-1.8.32-2.7-.05-1.2-.3-2.4-.72-3.5Z"
      />
    </svg>
  );
}
