import { Hip4ChapterRouter } from "@/components/hip4/hip4-chapter-registry";

/** The home of the HIP-4 documentation. Its metadata is the layout's; the other chapters are one level below. */
export default function Hip4DocsHomePage() {
  return <Hip4ChapterRouter slug="home" />;
}
