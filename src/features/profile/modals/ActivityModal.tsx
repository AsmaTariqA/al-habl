"use client"

import { Modal } from "@/components/ui"
import type { ActivityMetrics } from "@/lib/activity-metrics"
import { ActivityDetails } from "../ActivityPanel"
import { ModalPanel } from "../parts"

/** "Streaks & activity" in full: calendar, weekly time and streak history (docs: QF streaks + activity-days). */
export function ActivityModal({ open, onClose, metrics }: { open: boolean; onClose: () => void; metrics: ActivityMetrics | null }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Streaks & activity" description="Your Quran reading over the last 12 weeks, from Quran.Foundation.">
      <ModalPanel className="p-4 sm:p-6">{metrics ? <ActivityDetails metrics={metrics} /> : null}</ModalPanel>
    </Modal>
  )
}
