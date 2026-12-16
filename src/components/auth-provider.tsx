"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthContext } from "@/components/auth-context";
import { apiFetch, clearCsrfCache, type User } from "@/lib/api";

const authEntryPaths = ["/login", "/register"];
const publicPaths = ["/", ...authEntryPaths];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    try {
      const me = await apiFetch<User>("/api/users/me");
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  async function logout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      clearCsrfCache();
      setUser(null);
      router.push("/login");
      router.refresh();
    }
  }

  useEffect(() => {
    const run = async () => {
      await refresh();
    };
    run();
  }, [refresh]);

  useEffect(() => {
    if (loading) return;
    const isPublic = publicPaths.includes(pathname);
    const isAuthEntry = authEntryPaths.includes(pathname);
    if (!user && !isPublic) router.replace("/login");
    if (user && isAuthEntry) router.replace("/dashboard");
  }, [user, loading, pathname, router]);

  return <AuthContext.Provider value={{ user, loading, refresh, logout }}>{children}</AuthContext.Provider>;
}
