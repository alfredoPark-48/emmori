export function Brand({ className = "" }: { className?: string }) {
  return (
    <>
      <span className="brand-name">emmori</span>
      <span className={`brand-sub ${className}`.trim()}>MATCHA &amp; LATTE</span>
    </>
  );
}
