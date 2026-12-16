"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, type User } from "@/lib/api";
import { useAuth } from "@/components/auth-context";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      await apiFetch<User>("/api/auth/login", { method: "POST", body: JSON.stringify(values) });
      await refresh();
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050608] px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(36,107,253,0.18)_0%,rgba(107,77,255,0.08)_36%,transparent_72%)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-[#8F9BB3] hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to LifeOS
          </Link>
          <span className="font-mono text-sm font-semibold tracking-tight text-white">
            Life<span className="text-[#4FD1FF]">OS</span>
          </span>
        </div>

        <div className="lifeos-glass rounded-2xl p-7 shadow-[0_24px_80px_-28px_rgba(36,107,253,0.45)] sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Sign in to LifeOS</h1>
          <p className="mt-2 text-sm text-[#C5CDE0]">Manage your tasks, goals, and schedule.</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="lifeos-input mt-1.5"
                {...register("email")}
              />
              {errors.email && <p className="mt-1.5 text-sm text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="lifeos-input mt-1.5"
                {...register("password")}
              />
              {errors.password && <p className="mt-1.5 text-sm text-red-400">{errors.password.message}</p>}
            </div>

            {error && (
              <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
                {error}
              </p>
            )}

            <button disabled={isSubmitting} className="lifeos-btn-primary w-full py-2.5">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-5 text-sm text-[#8F9BB3]">
            No account?{" "}
            <Link className="font-medium text-[#4FD1FF] underline-offset-4 hover:underline" href="/register">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
