// Кербендин төөсү — жөнөкөй, балдарча. walking=false болсо буттары токтойт.
export default function Camel({ className = 'w-16', walking = true, blanket = '#009746', trim = '#F6B92B', title }) {
  return (
    <svg
      className={`${className} ${walking ? '' : 'camel-still'}`}
      viewBox="0 0 100 82"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* алыскы буттар (күңүрт) */}
      <rect className="leg leg-b" x="29" y="50" width="6" height="28" rx="3" fill="#B98042" />
      <rect className="leg" x="63" y="50" width="6" height="28" rx="3" fill="#B98042" />
      <g className="bob">
        {/* куйрук */}
        <path d="M20 44c-5 3-6 9-4 14" fill="none" stroke="#C48F4C" strokeWidth="3" strokeLinecap="round" />
        {/* моюн жана баш */}
        <path d="M67 46c9-2 12-10 12-20" fill="none" stroke="#E2B26E" strokeWidth="11" strokeLinecap="round" />
        <ellipse cx="85" cy="23" rx="11" ry="7" fill="#E2B26E" />
        <ellipse cx="80" cy="16" rx="2.4" ry="3.6" fill="#C48F4C" transform="rotate(-20 80 16)" />
        <circle cx="87" cy="21" r="1.8" fill="#173326" />
        <path d="M93 25.5c1.2.2 2 .9 2.2 1.8" fill="none" stroke="#9C6B33" strokeWidth="1.4" strokeLinecap="round" />
        {/* дене жана өркөч */}
        <ellipse cx="46" cy="46" rx="27" ry="12" fill="#E2B26E" />
        <path d="M30 42c1-13 8-20 15-20s13 7 15 20z" fill="#E2B26E" />
        {/* шырдак жабуу */}
        <path d="M31 40c2-9 8-14 14-14s12 5 14 14l-2 8H33z" fill={blanket} />
        <path d="M33 48h24" stroke={trim} strokeWidth="3" strokeLinecap="round" />
        <path d="M41 33c0 4 8 4 8 0" fill="none" stroke={trim} strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* жакынкы буттар */}
      <rect className="leg" x="36" y="50" width="6" height="28" rx="3" fill="#D29E5B" />
      <rect className="leg leg-b" x="70" y="50" width="6" height="28" rx="3" fill="#D29E5B" />
    </svg>
  );
}
