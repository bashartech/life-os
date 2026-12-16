import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app-shell";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
vi.mock("next/navigation", () => ({ usePathname: () => "/tasks" }));
vi.mock("@/components/auth-context", () => ({ useAuth: () => ({ user: { name: "Test User", email: "test@example.com" }, loading: false, logout: vi.fn() }) }));

describe("AppShell navigation", () => {
  it("provides a skip link and labeled responsive navigation with the current page", () => {
    vi.mocked(apiFetch).mockResolvedValue({ count: 0 } as never);
    render(<AppShell><h1>Tasks</h1></AppShell>);

    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Tasks" }).every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })[1]).toHaveClass("overflow-x-auto");
  });
});
