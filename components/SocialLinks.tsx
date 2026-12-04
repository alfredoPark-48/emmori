const SOCIALS = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/emmorimatcha/",
    // rounded square + lens + flash dot
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5.2" />
        <circle cx="12" cy="12" r="4.1" />
        <circle cx="17.3" cy="6.7" r="1.15" fill="currentColor" stroke="none" />
      </>
    ),
    filled: false,
  },
  {
    name: "TikTok",
    href: "https://www.tiktok.com/@emmorimatcha",
    icon: (
      <path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    ),
    filled: true,
  },
] as const;

export const SOCIAL_HANDLE = "@emmorimatcha";

function Icon({ social }: { social: (typeof SOCIALS)[number] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill={social.filled ? "currentColor" : "none"}
      stroke={social.filled ? "none" : "currentColor"}
      strokeWidth={social.filled ? undefined : 1.6}
    >
      {social.icon}
    </svg>
  );
}

const label = (name: string) =>
  `${name}: ${SOCIAL_HANDLE} (abre en una pestaña nueva)`;

/** Icon-only row, for the header and the hero. */
export function SocialIcons({ className = "" }: { className?: string }) {
  return (
    <div className={`social-icons ${className}`.trim()}>
      {SOCIALS.map((social) => (
        <a
          key={social.name}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label(social.name)}
        >
          <Icon social={social} />
        </a>
      ))}
    </div>
  );
}

/** Labelled pills, for the footer. */
export function SocialLinks() {
  return (
    <div className="footer-social">
      {SOCIALS.map((social) => (
        <a
          key={social.name}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label(social.name)}
        >
          <Icon social={social} />
          <span>{social.name}</span>
        </a>
      ))}
    </div>
  );
}
