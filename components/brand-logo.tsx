import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={onDark ? "/cms-talents-logo-on-dark.png" : "/cms-talents-logo.png"}
      alt="CMS Talents"
      width={500}
      height={244}
      className={cn(
        "h-20 w-auto max-w-full border-0 bg-transparent object-contain shadow-none outline-none sm:h-24",
        className
      )}
    />
  );
}
