import type { Metadata } from "next";
import { AppearanceView } from "@/components/appearance/appearance-view";

export const metadata: Metadata = { title: "Platform accent" };

export default function AppearancePage() {
  return <AppearanceView />;
}
