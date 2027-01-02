import type { Metadata } from "next";
import { generateMetadata as seoMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { Hip4ChapterRouter } from "@/components/hip4/hip4-chapter-registry";
import { getHip4Chapter, hip4ChapterPath, HIP4_SLUGS } from "@/lib/hip4-chapters";

export function generateStaticParams() {
  return HIP4_SLUGS.filter((slug) => slug !== "home").map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ch = getHip4Chapter(slug);
  if (!ch) {
    return { title: "HIP-4" };
  }
  return seoMetadata({
    title: `${ch.title} - HIP-4 Research`,
    description: `${ch.title}: exploratory HIP-4 prediction markets documentation, reverse-engineered from the contracts. Not official Hyperliquid documentation.`,
    path: hip4ChapterPath(ch.slug),
    keywords: ["HIP-4", "Hyperliquid prediction markets", "HIP-4 documentation"],
  });
}

export default async function Hip4SlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chapter = getHip4Chapter(slug);
  if (!chapter || chapter.slug === "home") {
    notFound();
  }
  return <Hip4ChapterRouter slug={chapter.slug} />;
}
