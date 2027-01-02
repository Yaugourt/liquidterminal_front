"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { hip4ChapterAt } from "@/lib/hip4-chapters";
import { cn } from "@/lib/utils";

export function Hip4Breadcrumbs({ className }: { className?: string }) {
  const pathname = usePathname();
  const title = hip4ChapterAt(pathname)?.title;

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("mb-5 flex flex-wrap items-center gap-1 text-[11px] text-text-tertiary", className)}
    >
      <Link href="/wiki" className="text-text-secondary hover:text-brand">
        Wiki
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-tertiary" aria-hidden />
      <Link href="/hip4/docs" className="text-text-secondary hover:text-brand">
        HIP-4
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-tertiary" aria-hidden />
      <span className="font-medium text-text-primary" aria-current="page">
        {title}
      </span>
    </nav>
  );
}
