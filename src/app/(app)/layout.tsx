import { MobileTabBar } from "@/components/layout/MobileTabBar";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--ink)] text-[var(--text)]">
      {children}
      {/* the phone's navigation (below 1024px); the desktop sidebar takes over from there */}
      <MobileTabBar />
    </div>
  );
}
