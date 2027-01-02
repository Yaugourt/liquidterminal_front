import { Landing } from "@/components/landing/Landing";
import { JsonLd, organizationSchema, softwareApplicationSchema, websiteSchema } from "@/components/JsonLd";

export default function HomePage() {
  return (
    <>
      <JsonLd data={organizationSchema} />
      <JsonLd data={softwareApplicationSchema} />
      <JsonLd data={websiteSchema} />
      <Landing />
    </>
  );
}
