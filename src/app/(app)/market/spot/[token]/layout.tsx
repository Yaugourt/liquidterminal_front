import { Metadata } from "next";
import { redirect } from "next/navigation";
import { generateMetadata as buildMetadata, decodeEntityParam } from "@/lib/seo";
import { JsonLd, breadcrumbSchema } from "@/components/JsonLd";
import { spotFacts } from "@/lib/seo-entity-facts";
import { currentHref, hasMoved } from "@/lib/moved-pages";
import { rebuiltSpotToken } from "@/lib/moved-lookups.server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const name = decodeEntityParam(token);
  return buildMetadata({
    title: `${name} on Hyperliquid - Spot Price, Volume & Marketcap`,
    description: `Live ${name} spot market data on Hyperliquid: price, 24h volume, marketcap, holders and trading activity. Free, real-time.`,
    keywords: [`${name} Hyperliquid`, `${name} price`, `${name} spot`, "Hyperliquid spot market"],
    path: `/market/spot/${encodeURIComponent(name)}`,
  });
}

/** The name the page looks its token up by: the address segment decoded. Null for a malformed one. */
function lookedUpName(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export default async function SpotTokenLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  // Once Spot is public this page only answers for a name with no token page to send it to (307 otherwise).
  const asked = lookedUpName(token);
  if (asked && hasMoved("/market/spot")) {
    const address = await rebuiltSpotToken(asked);
    if (address) redirect(address);
  }
  const name = decodeEntityParam(token);
  const facts = await spotFacts(name);
  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Liquid Terminal", path: "" },
          { name: "Market", path: "/market" },
          { name: "Spot", path: currentHref("/market/spot") },
          { name, path: `/market/spot/${encodeURIComponent(name)}` },
        ])}
      />
      {/* The trading layout below is built client-side and renders no heading
          at all, so the page shipped with an empty document outline. This h1
          comes from the route itself: server-rendered, and the only heading a
          screen reader (or a crawler that runs no JS) can anchor on. */}
      <h1 className="sr-only">{name} spot market on Hyperliquid</h1>
      {facts ? <p className="sr-only">{facts}</p> : null}
      {children}
    </>
  );
}
