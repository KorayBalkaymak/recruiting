import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <Image
      src={onDark ? "/cms-talents-logo-on-dark.png" : "/cms-talents-logo.png"}
      alt="CMS Talents"
      width={1024}
      height={682}
      className={cn("h-20 w-auto max-w-full object-contain sm:h-24", className)}
      priority
    />
  );
}
