"use client"

import { useQuery } from "@tanstack/react-query"
import { qfKeys } from "@/lib/qf/queryKeys"
import { qfGoalsQueryFn } from "@/lib/qf/queryFns"

/** The user's Quran reading goal(s) with today's progress (QF goals API). */
export function useQfGoalsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qfKeys.goals(),
    queryFn: qfGoalsQueryFn,
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  })
}
