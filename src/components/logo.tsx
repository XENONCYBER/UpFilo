/** Two sheets, the front one with a turned corner. */
export const LogoIcon = ({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) => (
  <svg
    aria-hidden
    viewBox="0 0 32 32"
    width={size}
    height={size}
    className={className}
  >
    <path
      d="M7 3h11a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z"
      className="fill-brand/40"
    />
    <path
      d="M14 9h8.2L29 15.8V25a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4Z"
      className="fill-brand"
    />
    <path d="M22.2 9v3.8a3 3 0 0 0 3 3H29L22.2 9Z" className="fill-white/75" />
  </svg>
);
