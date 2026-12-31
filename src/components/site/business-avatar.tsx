// Shared identity avatar for businesses (seller shop, yard, garage, mechanic,
// fleet). Shows the business's uploaded logo when one exists and falls back
// to the initial-letter tile otherwise - so "upload your own logo" replaces
// the placeholder everywhere the business name appears, without any other
// page-level change.
// eslint-disable-next-line @next/next/no-img-element
export function BusinessAvatar({
  name,
  logoUrl,
  className = "h-12 w-12 text-xl rounded-xl",
}: {
  name: string;
  logoUrl?: string | null;
  className?: string;
}) {
  if (logoUrl) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ring-1 ring-ink-200 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} alt={`${name} logo`} className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center bg-brand-600 font-bold text-white ${className}`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
