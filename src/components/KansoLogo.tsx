interface KansoLogoProps {
  className?: string;
}

export function KansoLogo({ className = "h-5 w-5" }: KansoLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="15"
        fill="#121814"
        stroke="rgba(42, 146, 97, 0.45)"
        strokeWidth="1.5"
      />
      <path
        d="M22.7 17.9 V46.1"
        stroke="#F3F6F4"
        strokeWidth="6.7"
        strokeLinecap="round"
      />
      <path
        d="M43.2 17.9 L31.0 32 L43.2 46.1"
        stroke="#F7BF31"
        strokeWidth="6.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
