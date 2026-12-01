"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import axios from "axios";
import { api, sessionQueryKey } from "../lib/auth";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    // This sees only final failures, after the shared refresh/retry has finished.
    const interceptor = api.interceptors.response.use((response) => response, (error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        queryClient.setQueryData(sessionQueryKey, null);
        void queryClient.cancelQueries({ queryKey: ["private"] });
        queryClient.removeQueries({ queryKey: ["private"] });
      }
      return Promise.reject(error);
    });
    return () => { api.interceptors.response.eject(interceptor); };
  }, [queryClient]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
