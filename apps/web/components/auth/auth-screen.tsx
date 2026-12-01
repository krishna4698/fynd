"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AuthArtwork, Brand } from "./auth-artwork";
import { sessionQueryKey, submitAuth, type AuthFields } from "../../lib/auth";

export function AuthScreen({ mode }: { mode: "signup" | "signin" }) {
  const queryClient = useQueryClient();
  const signup = mode === "signup";
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<AuthFields>({
    defaultValues: { email: "", password: "", ...(signup ? { username: "" } : {}) },
  });

  const authMutation = useMutation({
    mutationFn: (fields: AuthFields) => submitAuth(mode, fields),
    retry: false,
    // Do not queue credentials for replay when the browser comes back online.
    networkMode: "always",
    gcTime: 0,
    onSuccess: async () => {
      if (mode !== "signin") return;
      await queryClient.cancelQueries({ queryKey: sessionQueryKey });
      await queryClient.cancelQueries({ queryKey: ["private"] });
      queryClient.removeQueries({ queryKey: sessionQueryKey });
      queryClient.removeQueries({ queryKey: ["private"] });
    },
  });
  const isSubmitting = authMutation.isPending;
  const success = authMutation.isSuccess
    ? signup ? "Your account is ready." : `You're signed in, ${authMutation.data}.`
    : null;
  const errorMessage = authMutation.error?.message;

  function onSubmit(fields: AuthFields) {
    if (!authMutation.isPending) authMutation.mutate(fields);
  }

  const inputClass = "h-12 w-full rounded-2xl border border-transparent bg-[#eff3fb] px-4 text-base outline-none transition placeholder:text-[#7b8986] focus:border-[#00685f] focus:bg-white focus:ring-2 focus:ring-[#00685f]/15 aria-invalid:border-rose-500 aria-invalid:bg-rose-50 disabled:opacity-60";

  return <main className="flex min-h-dvh">
    <AuthArtwork signup={signup} />
    <section className="flex min-h-dvh w-full flex-col justify-center px-6 py-4 sm:px-10 lg:w-[45%] xl:px-12">
      <div className="mx-auto w-full max-w-[430px]">
        <div className="mb-6 lg:hidden"><Brand /></div>
        <span className="inline-flex rounded-full bg-[#ffe24c] px-3 py-1.5 text-xs font-bold tracking-wide text-[#263b3b]">LOCAL SOCIAL DISCOVERY</span>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em]">{signup ? "Find your people." : "Welcome back."}</h1>
        <p className="mt-3 text-base leading-relaxed text-[#53635f]">{signup ? "A new connection could be just around the corner. Start with an account." : "Your next connection is closer than you think. Sign in to explore."}</p>

        {success ? <div className="mt-8 rounded-3xl bg-teal-50 p-6" role="status">
          <h2 className="text-xl font-bold text-[#00685f]">{success}</h2>
          <p className="mt-2 leading-relaxed text-[#53635f]">{signup ? "Sign in with your email and password to continue." : "You're signed in. Open Explore to discover people nearby."}</p>
          {!signup && <Link href="/explore" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-[#00685f] px-6 font-semibold text-white">Open Explore</Link>}
          {signup && <Link href="/signin" className="mt-5 inline-flex min-h-12 items-center rounded-full bg-[#00685f] px-6 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4">Go to sign in</Link>}
        </div> : <form className="mt-5 space-y-3" onSubmit={handleSubmit(onSubmit)} noValidate>
          {errorMessage && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">{errorMessage}</p>}
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email address</label>
            <input {...register("email", {
              required: "Email is required",
              setValueAs: (value: string) => value.trim().toLowerCase(),
              pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address" },
              maxLength: { value: 254, message: "Email address is too long" },
            })} id="email" type="email" autoComplete="email" placeholder="you@example.com" autoCapitalize="none" spellCheck={false} disabled={isSubmitting} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} className={inputClass} />
            {errors.email && <p id="email-error" className="mt-2 text-sm text-rose-700">{errors.email.message}</p>}
          </div>
          {signup && <div>
            <label htmlFor="username" className="mb-2 block text-sm font-semibold">Username</label>
            <input {...register("username", {
              required: "Username is required",
              setValueAs: (value: string) => value.trim().toLowerCase(),
              minLength: { value: 3, message: "Use at least 3 characters" },
              maxLength: { value: 30, message: "Use at most 30 characters" },
              pattern: { value: /^[a-z0-9_]+$/, message: "Use letters, numbers, and underscores only" },
            })} id="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="your_neighbourhood_name" disabled={isSubmitting} aria-invalid={!!errors.username} aria-describedby="username-help" className={inputClass} />
            <p id="username-help" className={`mt-2 text-sm ${errors.username ? "text-rose-700" : "text-[#647570]"}`}>{errors.username?.message ?? "3–30 characters. Letters, numbers, and underscores."}</p>
          </div>}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="password" className="text-sm font-semibold">Password</label>{signup && <span className="text-xs text-[#647570]">At least 8 characters</span>}</div>
            <div className="relative">
              <input {...register("password", {
                required: "Password is required",
                validate: {
                  minimum: (value) => !signup || Array.from(value).length >= 8 || "Use at least 8 characters",
                  maximum: (value) => new TextEncoder().encode(value).length <= 72 || "Password is too long. Please choose a shorter password",
                },
              })} id="password" type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "Create a password" : "Enter your password"} disabled={isSubmitting} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} className={`${inputClass} pr-20`} />
              <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-1 right-1 min-w-16 rounded-xl px-3 text-sm font-semibold text-[#00685f] hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-[#00685f]">{showPassword ? "Hide" : "Show"}</button>
            </div>
            {errors.password && <p id="password-error" className="mt-2 text-sm text-rose-700">{errors.password.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#00685f] px-5 font-bold text-white shadow-md shadow-teal-900/10 transition hover:bg-[#00564e] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00685f] disabled:cursor-wait disabled:opacity-65">
            {isSubmitting && <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" aria-hidden="true" />}
            {isSubmitting ? (signup ? "Creating account…" : "Signing in…") : signup ? "Create account" : "Sign in"}
          </button>
          <p aria-live="polite" className="sr-only">{isSubmitting ? "Please wait" : ""}</p>
        </form>}

        {!success && <p className="mt-3 text-center text-sm text-[#53635f]">{signup ? "Already have an account?" : "New to FynD?"} <Link href={signup ? "/signin" : "/signup"} className="inline-block rounded px-1 py-2 font-bold text-[#00685f] underline-offset-4 hover:underline focus-visible:outline-2">{signup ? "Sign in" : "Create an account"}</Link></p>}
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#eff3fb] p-3">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#89f5e7] text-[#00685f]">◎</span>
          <p className="text-sm leading-relaxed text-[#53635f]"><strong className="font-semibold text-[#263b3b]">Your location, your choice.</strong> Creating an account does not enable location sharing. If you enable discovery later, others can see your precise saved location.</p>
        </div>
      </div>
    </section>
  </main>;
}
