"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/components/auth-context";
import { apiFetch, type User } from "@/lib/api";

const profileSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  timezone: z.string().min(1, "Timezone is required").max(100),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name ?? "", timezone: user?.timezone ?? "UTC" },
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  if (!user) return null;

  async function onProfileSubmit(values: ProfileValues) {
    setProfileError(null);
    setProfileMessage(null);
    try {
      await apiFetch<User>("/api/users/me", { method: "PUT", body: JSON.stringify(values) });
      await refresh();
      setProfileMessage("Profile updated.");
    } catch (e) {
      setProfileError(e instanceof Error ? e.message : "Failed to update profile");
    }
  }

  async function onPasswordSubmit(values: PasswordValues) {
    setPasswordError(null);
    setPasswordMessage(null);
    try {
      await apiFetch<{ message: string }>("/api/users/me/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
      });
      passwordForm.reset({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage("Password updated.");
    } catch (e) {
      setPasswordError(e instanceof Error ? e.message : "Failed to update password");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="text-sm text-[#C5CDE0]">Manage your profile and account security.</p>
      </div>

      <div className="lifeos-card max-w-2xl p-6">
        <h2 className="text-base font-semibold text-white">Profile</h2>
        <p className="mt-1 text-sm text-[#8F9BB3]">Email is your login identifier and cannot be changed in Phase 1.</p>
        <form className="mt-4 space-y-4" onSubmit={profileForm.handleSubmit(onProfileSubmit)}>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="email">
              Email
            </label>
            <input id="email" value={user.email} disabled className="lifeos-input mt-1.5" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="name">
              Name
            </label>
            <input id="name" className="lifeos-input mt-1.5" {...profileForm.register("name")} />
            {profileForm.formState.errors.name && (
              <p className="mt-1.5 text-sm text-red-400">{profileForm.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="timezone">
              Timezone
            </label>
            <input
              id="timezone"
              placeholder="UTC or Asia/Karachi"
              className="lifeos-input mt-1.5"
              {...profileForm.register("timezone")}
            />
            {profileForm.formState.errors.timezone && (
              <p className="mt-1.5 text-sm text-red-400">{profileForm.formState.errors.timezone.message}</p>
            )}
          </div>
          {profileError && (
            <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
              {profileError}
            </p>
          )}
          {profileMessage && (
            <p role="status" className="lifeos-alert-success px-3 py-2 text-sm">
              {profileMessage}
            </p>
          )}
          <button disabled={profileForm.formState.isSubmitting} className="lifeos-btn-primary">
            {profileForm.formState.isSubmitting ? "Saving..." : "Save profile"}
          </button>
        </form>
      </div>

      <div className="lifeos-card max-w-2xl p-6">
        <h2 className="text-base font-semibold text-white">Change password</h2>
        <form className="mt-4 space-y-4" onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="currentPassword">
              Current password
            </label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              className="lifeos-input mt-1.5"
              {...passwordForm.register("currentPassword")}
            />
            {passwordForm.formState.errors.currentPassword && (
              <p className="mt-1.5 text-sm text-red-400">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="newPassword">
              New password
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              className="lifeos-input mt-1.5"
              {...passwordForm.register("newPassword")}
            />
            {passwordForm.formState.errors.newPassword && (
              <p className="mt-1.5 text-sm text-red-400">{passwordForm.formState.errors.newPassword.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="confirmPassword">
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="lifeos-input mt-1.5"
              {...passwordForm.register("confirmPassword")}
            />
            {passwordForm.formState.errors.confirmPassword && (
              <p className="mt-1.5 text-sm text-red-400">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
          {passwordError && (
            <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
              {passwordError}
            </p>
          )}
          {passwordMessage && (
            <p role="status" className="lifeos-alert-success px-3 py-2 text-sm">
              {passwordMessage}
            </p>
          )}
          <button disabled={passwordForm.formState.isSubmitting} className="lifeos-btn-primary">
            {passwordForm.formState.isSubmitting ? "Updating..." : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
