type LoadingSpinnerProps = {
  label?: string;
  size?: 'section' | 'page' | 'compact';
};

/** Shared, screen-reader announced loading state for page and API resources. */
export function LoadingSpinner({
  label = 'Loading',
  size = 'section',
}: LoadingSpinnerProps) {
  const className = `loading-state loading-state--${size}`;
  const spinner = <span className="loader" aria-hidden="true" />;

  return size === 'page' ? (
    <main className={className} role="status" aria-label={label}>
      {spinner}
    </main>
  ) : (
    <div className={className} role="status" aria-label={label}>
      {spinner}
    </div>
  );
}
