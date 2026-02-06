interface SecretaryBirdIconProps {
  className?: string;
  size?: number;
}

export function SecretaryBirdIcon({ className = '', size = 24 }: SecretaryBirdIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Body */}
      <ellipse cx="32" cy="38" rx="14" ry="18" fill="#4A5568" />

      {/* Wing */}
      <path
        d="M20 35 C15 30, 12 35, 14 42 C16 48, 22 50, 26 45 Z"
        fill="#2D3748"
      />

      {/* Neck */}
      <path
        d="M32 22 C34 22, 36 24, 36 28 L36 35 C36 37, 34 38, 32 38 C30 38, 28 37, 28 35 L28 28 C28 24, 30 22, 32 22"
        fill="#E2E8F0"
      />

      {/* Head */}
      <circle cx="32" cy="16" r="10" fill="#E2E8F0" />

      {/* Eye */}
      <circle cx="35" cy="14" r="2.5" fill="#1A202C" />
      <circle cx="35.5" cy="13.5" r="0.8" fill="white" />

      {/* Beak */}
      <path
        d="M40 16 L48 18 L40 20 Z"
        fill="#F6AD55"
      />
      <path
        d="M40 17 L46 18 L40 19 Z"
        fill="#ED8936"
      />

      {/* Crest feathers (the distinctive secretary bird feature) */}
      <g fill="#1A202C">
        <path d="M28 8 L26 2 L30 6 Z" />
        <path d="M30 7 L29 1 L33 5 Z" />
        <path d="M32 6 L32 0 L36 4 Z" />
        <path d="M34 7 L35 1 L38 5 Z" />
        <path d="M36 8 L38 2 L40 6 Z" />
      </g>

      {/* Legs */}
      <g stroke="#F6AD55" strokeWidth="2" fill="none">
        <path d="M28 54 L26 62" />
        <path d="M36 54 L38 62" />
        {/* Feet */}
        <path d="M24 62 L26 62 L28 62" strokeLinecap="round" />
        <path d="M36 62 L38 62 L40 62" strokeLinecap="round" />
      </g>

      {/* Tail feathers */}
      <g fill="#2D3748">
        <path d="M32 54 L28 62 L32 58 L36 62 Z" />
      </g>
    </svg>
  );
}
