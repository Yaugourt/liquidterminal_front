import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common";
import { MenuBlock } from "@/components/socle/demo/MenuBlock";
import { TokensBlock } from "@/components/socle/demo/TokensBlock";

// Internal demo of the redesign foundation: never indexed, absent from the
// menu and the sitemap.
export const metadata: Metadata = {
  title: "Socle",
  robots: { index: false, follow: false },
};

/**
 * Hidden demo page of the redesign foundation. Each foundation brick adds its
 * own block below. Unlike /labs it stays visible on Vercel previews (a
 * `next build` always has NODE_ENV=production): only the production
 * environment answers 404.
 */
export default function SoclePage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <div className="space-y-10">
      <PageHeader title="Socle" />
      <TokensBlock />
      <MenuBlock />
    </div>
  );
}
