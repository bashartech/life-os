import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

const authState = vi.hoisted(() => ({
  user: null as { id: string; name: string; email: string } | null,
  loading: false,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/auth-context", () => ({
  useAuth: () => ({
    user: authState.user,
    loading: authState.loading,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe("Public LifeOS homepage", () => {
  beforeEach(() => {
    authState.user = null;
    authState.loading = false;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it("renders the public LifeOS narrative, navigation anchors, and sign-in/register links when signed out", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1, name: "Your Life. One Operating System." })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Sign In/i })[0]).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: /Get Started/i })[0]).toHaveAttribute("href", "/register");
    expect(screen.getByText("Capture. Plan. Review and Act.")).toBeInTheDocument();
    expect(screen.getByText("Illustrative example")).toBeInTheDocument();
  });

  it("switches primary calls to action to Open Dashboard when signed in", () => {
    authState.user = { id: "u-1", name: "Alex", email: "alex@example.com" };
    render(<Home />);

    const openDashboardLinks = screen.getAllByRole("link", { name: /Open Dashboard/i });
    expect(openDashboardLinks.length).toBeGreaterThanOrEqual(2);
    expect(openDashboardLinks[0]).toHaveAttribute("href", "/dashboard");
  });
});
