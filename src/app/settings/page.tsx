import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/SettingsView";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Configure theme, English/Latin language mode, prayer typography, and local storage preferences.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
