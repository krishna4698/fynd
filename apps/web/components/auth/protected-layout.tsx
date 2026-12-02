"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { authErrorMessage, getCurrentSession, sessionQueryKey, type Session } from "../../lib/auth";
import AppSidebar from "../app-sidebar";

const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside the protected layout");
  return session;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const session = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => getCurrentSession(signal),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  if (session.isPending) return <p className="p-6" role="status">Checking your session…</p>;

  if (session.isError) return <main className="space-y-4 p-6">
    <p role="alert">{authErrorMessage(session.error)}</p>
    <button type="button" disabled={session.isFetching} onClick={() => void session.refetch()}
      className="rounded-full bg-[#00685f] px-6 py-3 text-white disabled:opacity-50">
      {session.isFetching ? "Checking…" : "Try again"}
    </button>
  </main>;

  if (!session.data) return <main className="mx-auto max-w-lg space-y-4 p-8">
    <h1 className="text-2xl font-bold">Please sign in to continue</h1>
    <Link href="/signin" className="inline-flex rounded-full bg-[#00685f] px-6 py-3 font-semibold text-white">
      Go to sign in
    </Link>
  </main>;

  return <SessionContext.Provider key={session.data.userId} value={session.data}>
    <div className="flex min-h-dvh flex-col bg-[#f7f9ff] lg:flex-row">
      <AppSidebar />
      <div className="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
    </div>
  </SessionContext.Provider>;
}
