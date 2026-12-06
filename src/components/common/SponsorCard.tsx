"use client";

import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import {
  sponsors,
  partners,
  featuredPromo,
  FUNDING_HREF,
  type Partner,
} from "@/lib/funding-config";

interface SponsorCardProps {
  /** Closes the mobile drawer on navigate, mirroring the menu links. */
  onNavigate?: () => void;
}

const TILE = "grid h-7 w-8 shrink-0 place-items-center overflow-hidden rounded-control bg-surface-3 text-[12px] font-semibold text-text-primary";

/** A partner's logo tile. A placeholder link ("#" in the config) renders as a plain tile. */
function PartnerTile({ partner }: { partner: Partner }) {
  const face = partner.logo ? (
    <Image src={partner.logo} alt="" width={24} height={24} className="h-6 w-6 object-contain" />
  ) : (
    partner.monogram
  );
  if (partner.href === "#") {
    return (
      <span title={partner.name} aria-label={partner.name} role="img" className={TILE}>
        {face}
      </span>
    );
  }
  return (
    <a
      href={partner.href}
      target="_blank"
      rel="noopener noreferrer"
      title={partner.name}
      aria-label={partner.name}
      className={`focus-ring ${TILE} transition-colors hover:bg-surface-2`}
    >
      {face}
    </a>
  );
}

/**
 * The partners block at the foot of the menu, outside the scrolling zone so it
 * is visible on every page. Config-driven from `funding-config.ts`: logo tiles
 * of the partners, then one offer line (our own promo, else the featured
 * sponsor, else a call to become a partner). The "+" tile leads to /funding,
 * where sponsors, partners and donations are listed. On the 64 px rail the
 * tiles stack and the sentences go.
 */
export function SponsorCard({ onNavigate }: SponsorCardProps) {
  const featured = sponsors.find((s) => s.featured) ?? sponsors[0] ?? null;

  return (
    <section
      aria-label="Partners"
      className="mt-2 shrink-0 rounded-panel bg-surface p-3 rail:rounded-none rail:border-t rail:border-border-subtle rail:bg-transparent rail:px-0 rail:py-2"
    >
      <p className="text-[12px] leading-4 text-text-secondary rail:hidden">Paid for by partners</p>
      <div className="my-2 flex flex-wrap gap-1 rail:my-0 rail:flex-col rail:items-center">
        {partners.map((partner) => (
          <PartnerTile key={partner.name} partner={partner} />
        ))}
        <Link
          href={FUNDING_HREF}
          onClick={onNavigate}
          title="Support Liquid Terminal"
          aria-label="Support Liquid Terminal: sponsors, partners and donations"
          className={`focus-ring ${TILE} text-text-secondary transition-colors hover:bg-surface-2 hover:text-text-primary`}
        >
          <Plus className="h-4 w-4" />
        </Link>
      </div>
      <div className="text-[13px] leading-5 text-text-primary rail:hidden">
        {featuredPromo ? (
          <Link href={featuredPromo.href} onClick={onNavigate} className="focus-ring flex gap-1.5 rounded-control">
            <b className="shrink-0 font-semibold">{featuredPromo.name}</b>
            <span className="truncate">{featuredPromo.tagline}</span>
          </Link>
        ) : featured ? (
          <a href={featured.href} target="_blank" rel="noopener noreferrer" className="focus-ring flex gap-1.5 rounded-control">
            <b className="shrink-0 font-semibold">{featured.name}</b>
            <span className="truncate">{featured.tagline}</span>
          </a>
        ) : (
          <Link href={FUNDING_HREF} onClick={onNavigate} className="focus-ring rounded-control font-semibold">
            Become a partner
          </Link>
        )}
      </div>
    </section>
  );
}
