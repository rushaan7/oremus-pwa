import type { Metadata } from "next";
import { ProgressView } from "@/components/progress/ProgressView";
export const metadata: Metadata = { title: "Progress & Prayer Log" };
export default function ProgressPage() { return <ProgressView />; }
