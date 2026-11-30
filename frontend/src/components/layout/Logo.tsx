/** Brand mark: a clock face with a "where" pin hand, in the primary colour. */
export function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="white" strokeWidth="2" opacity="0.9" />
      <path d="M16 10.5V16l3.8 2.6" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="1.4" fill="white" />
    </svg>
  )
}
