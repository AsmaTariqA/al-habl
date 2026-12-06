"use client"

import { useQuery } from "@tanstack/react-query"
import { qfKeys } from "@/lib/qf/queryKeys"
import { qfActivityQueryFn } from "@/lib/qf/queryFns"

/** What the user read on each of the last 12 weeks' days (QF activity-days API, type QURAN). */
export function useQfActivityQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qfKeys.activity(),
    queryFn: qfActivityQueryFn,
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  })
}
