import TasksClient from "./tasks-client";

// This route loads session-gated task data in the client after navigation.
export const instant = false;

export default function TasksPage() {
  return <TasksClient />;
}
