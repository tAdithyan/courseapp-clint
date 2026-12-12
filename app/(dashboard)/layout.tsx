import { connection } from "next/server";

import DashboardShell from "@/components/layout/DashboardShell";

// Every page below this layout is a logged-in, client-side screen.
// It reads the URL, the saved login and the current date, so Next.js
// must render it on each request instead of prerendering it as static.
export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Render at request time, so dates and the saved login are current.
  await connection();

  return <DashboardShell>{children}</DashboardShell>;
}
