import { SessionGate } from "@/components/auth/SessionGate";
import { MobileTabBar } from "@/components/layout/MobileTabBar";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--ink)] text-[var(--text)]">
      {/* once the sign-in has ended, the screens give way to "please sign in again" */}
      <SessionGate>
        {children}
        {/* the phone's navigation (below 1024px); the desktop sidebar takes over from there */}
        <MobileTabBar />
      </SessionGate>
    </div>
  );
}
