import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";

// Common App workspace shell. Like My Profile and Application Writing, this is a
// self-navigating section: the main dashboard sidebar is hidden here (see
// DashboardShell) and the workspace supplies its own internal navigation (a
// section rail inside the single-page accordion) plus a back button. The heavy
// lifting — the collapsible sections, the live document preview, and Gappy's
// review — all live in the client workspace so they share one form state.
export default function CommonAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2">
        <Link href="/dashboard">
          <ArrowLeft />
          Back to dashboard
        </Link>
      </Button>
      {children}
    </div>
  );
}
