import Image from "next/image";
import { cn } from "@/lib/cn";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/images/krishihaat-logo-horizontal.png"
      alt="KrishiHaat"
      width={1001}
      height={340}
      className={cn("h-10 w-auto shrink-0 object-contain", className)}
    />
  );
}
