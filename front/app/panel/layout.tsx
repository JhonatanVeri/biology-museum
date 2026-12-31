import type { Metadata } from "next";
import { ConClerk } from "@/components/ConClerk";
import { MarcoPanel } from "@/components/panel/MarcoPanel";

export const metadata: Metadata = { title: "Panel", robots: { index: false } };

export default function Panel({ children }: { children: React.ReactNode }) {
  return (
    <ConClerk>
      <MarcoPanel>{children}</MarcoPanel>
    </ConClerk>
  );
}
