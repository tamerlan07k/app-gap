import { ArrowRight, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { reviewSchema } from "~/lib/ai/common-app/review-schema";
import { resolveFeatureAccess } from "~/lib/ai/config";
import { loadReviewContext } from "~/lib/common-app/load";
import type { StoredReviewDTO, WorkspaceData } from "~/lib/common-app/types";
import { type EntitlementProfile, resolveEntitlement } from "~/lib/entitlement";
import { createClient } from "~/lib/supabase/server";
import { CommonAppWorkspace } from "./common-app-workspace";

// Common App — the in-AppGap Common Application preparation workspace. Available
// to both tiers (gated on the commonAppReview feature, which is enabled for Free
// and Pro); the per-tier Gappy review allowance (Free 5/mo, Pro 10/mo) is
// enforced in the review route. Builds the full review context (form + activities
// + essay + college requirements) through the shared loader so the preview and
// Gappy's review always agree, then loads the latest stored review and hands
// everything to the client workspace.
export default async function CommonAppPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select(
      "subscription_tier, subscription_status, admin_override, admin_override_tier, admin_override_expires_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const entitlement = resolveEntitlement(
    profileRow as EntitlementProfile | null,
    new Date(),
    user.email,
  );
  const access = resolveFeatureAccess("commonAppReview", entitlement.tier);
  if (!access.enabled) {
    return <ProUpsell />;
  }

  const [ctx, reviewRes] = await Promise.all([
    loadReviewContext(supabase, user.id),
    supabase
      .from("common_app_reviews")
      .select("comments, reviewed_hash, created_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  // Validate the stored review defensively — a row from an older shape is simply
  // treated as "no review yet". `comments` is stored as the bare comment array.
  let storedReview: StoredReviewDTO | null = null;
  const reviewRow = reviewRes.data as {
    comments: unknown;
    reviewed_hash: string;
    created_at: string;
  } | null;
  if (reviewRow) {
    const parsed = reviewSchema.safeParse({
      overview: "",
      comments: reviewRow.comments,
    });
    if (parsed.success) {
      storedReview = {
        review: parsed.data,
        reviewedHash: reviewRow.reviewed_hash,
        createdAt: reviewRow.created_at,
      };
    }
  }

  const data: WorkspaceData = {
    cycleId: ctx.cycleId,
    form: ctx.form,
    activities: ctx.activities,
    essay: ctx.essay,
    additionalInfo: ctx.additionalInfo,
    colleges: ctx.colleges,
    storedReview,
    isPro: entitlement.tier === "pro",
  };

  return <CommonAppWorkspace data={data} />;
}

// Free-tier gate. Mirrors the Personal Statement / Supplemental upsell.
function ProUpsell() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-brand-teal/20 bg-brand-teal/[0.04] px-6 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-teal">
          Common App
        </p>
      </div>
      <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-teal/10">
          <Lock className="size-6 text-brand-teal" aria-hidden={true} />
        </div>
        <div className="max-w-md space-y-1.5">
          <p className="text-base font-semibold">A Pro feature</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The Common App workspace — fill in every section, see a live
            document preview of your application, and have Gappy review it
            alongside — is part of AppGap Pro. Upgrade to prepare your Common
            App here.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/billing">
            <Sparkles />
            Upgrade to Pro
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </div>
  );
}
