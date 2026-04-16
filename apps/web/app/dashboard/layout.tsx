import type { ReactNode } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProtectedPage } from "@/components/shared/protected-page";

type DashboardLayoutProps = {
  children: ReactNode;
};

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <ProtectedPage>
      <DashboardShell>{children}</DashboardShell>
    </ProtectedPage>
  );
}
