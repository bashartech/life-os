import { AppShell } from "@/components/app-shell";

// The client session guard may withhold children until the browser session loads.
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
