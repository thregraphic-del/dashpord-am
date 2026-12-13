import Link from "next/link";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#064e3b" />
      <path d="M32 50V28" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M32 32c0-9 6-15 16-15 0 10-6 15-16 15Z" fill="#a3e635" />
      <path d="M32 38c0-7-5-12-13-12 0 8 5 12 13 12Z" fill="#34d399" />
    </svg>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="GROW">
      <LogoMark />
      <span className="ltr hidden flex-col leading-none sm:flex">
        <span className={`text-xl font-black tracking-[0.18em] ${light ? "text-white" : "text-brand-900"}`}>GROW</span>
        <span className={`hidden text-[10px] font-semibold tracking-wide sm:block ${light ? "text-sprout" : "text-brand-600"}`}>Join. Complete. Earn.</span>
      </span>
    </Link>
  );
}
