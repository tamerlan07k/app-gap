import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";

// Rec Letters workspace shell. Like My Profile, Application Writing, and the
// Common App workspace, this is a self-navigating section: the main dashboard
// sidebar is hidden here (see DashboardShell) and the workspace supplies its own
// header and a back button. The packet, recommender management, and Gappy's live
// coaching all live in the client workspace so they share one source of truth.
export default function RecLettersLayout({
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

      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
          Application
        </p>
        <h1 className="mt-0.5 text-xl font-bold tracking-tight">
          Recommendation letters
        </h1>
      </div>

      {children}
    </div>
  );
}
