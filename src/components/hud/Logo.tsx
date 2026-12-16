/** Two crossed routes with a pin at each end. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <defs>
        <linearGradient id="logo-a" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c042cf" />
          <stop offset="1" stopColor="#f97a30" />
        </linearGradient>
        <linearGradient id="logo-b" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#35c9e8" />
          <stop offset="1" stopColor="#8a5cf0" />
        </linearGradient>
      </defs>
      <g strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12.6 12.6 9.9 9.9M19.4 19.4l2.7 2.7" stroke="url(#logo-b)" />
        <path d="M9.9 9.9a3.7 3.7 0 1 0-5.2-5.2 3.7 3.7 0 0 0 5.2 5.2ZM27.3 27.3a3.7 3.7 0 1 0-5.2-5.2 3.7 3.7 0 0 0 5.2 5.2Z" stroke="url(#logo-b)" />
        <path d="M9.4 18.2 18.2 9.4l3.3-3.3a3.1 3.1 0 0 1 4.4 4.4L10.5 25.9a3.1 3.1 0 0 1-4.4-4.4l3.3-3.3Z" stroke="url(#logo-a)" />
      </g>
    </svg>
  )
}
