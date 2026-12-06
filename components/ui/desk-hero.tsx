import type { ReactNode } from "react";

export function DeskHero({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-6 text-white sm:px-8 sm:py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 top-0 h-40 w-40 bg-[#C85A32]/20 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[38rem]">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">{kicker}</p>
          <h1 className="mt-3 font-heading text-[clamp(1.85rem,3vw,2.55rem)] font-normal leading-[1.05] tracking-[-0.04em]">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-[46ch] text-sm leading-6 text-white/65">{description}</p>
          ) : null}
        </div>
        {children ? <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div> : null}
      </div>
    </section>
  );
}
