import DashboardClient from "./dashboard-client";

// This route is session-gated by the client app shell, so skip instant validation here.
export const instant = false;

export default function DashboardPage() {
  return <DashboardClient />;
}
