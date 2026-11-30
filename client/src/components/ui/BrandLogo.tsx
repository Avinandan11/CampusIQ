export interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="ciq-brand">
      <div className="ciq-brand__mark" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2.75L20.25 7.5V16.5L12 21.25L3.75 16.5V7.5L12 2.75Z"
            stroke="white"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 13.5L11.2 10.2L13.5 12.2L16.2 8.8"
            stroke="#67E8F9"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16.2" cy="8.8" r="1.4" fill="#67E8F9" />
        </svg>
      </div>
      {!compact && (
        <div className="ciq-brand__text">
          <span className="ciq-brand__name">
            Campus<span className="ciq-brand__iq">IQ</span>
          </span>
          <span className="ciq-brand__sub">Student Intelligence</span>
        </div>
      )}
    </div>
  );
}
