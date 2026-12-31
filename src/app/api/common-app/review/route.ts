import { generateCommonAppReview } from "~/lib/ai/common-app/review";
import { SUBSCRIPTION_TIERS, type TierKey } from "~/lib/ai/config";
import { loadReviewContext } from "~/lib/common-app/load";
import { reviewHash } from "~/lib/common-app/review-checks";
import {
  type EntitlementProfile,
  reconcileExpiredOverride,
  resolveEntitlement,
} from "~/lib/entitlement";
import { checkFeatureAllowance, recordFeatureUsage } from "~/lib/feature-usage";
import { createAdminClient } from "~/lib/supabase/admin";
import { createClient } from "~/lib/supabase/server";

// Gappy's Common App review endpoint. Metered under the "commonAppReview"
// feature (Pro-only; see FEATURE_ACCESS), following the same 7-step flow as the
// other AI features: auth → admin load → reconcile+resolve entitlement → feature
// allowance check [503 on error, 429 on limit] → generate → record usage FIRST →
// store. The stored review is pinned to a hash of the exact reviewed content so
// the client can flag it stale after edits.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  // Effective tier: reconcile a lapsed admin override, then resolve.
  const { data: profileRow } = await admin
    .from("profiles")
    .select(
      "id, subscription_tier, subscription_status, current_period_end, cancel_at_period_end, stripe_subscription_id, admin_override, admin_override_tier, admin_override_start, admin_override_expires_at, admin_override_paused_stripe",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileRow) {
    await reconcileExpiredOverride(admin, profileRow as EntitlementProfile);
  }
  const entitlement = resolveEntitlement(
    (profileRow as EntitlementProfile | null) ?? null,
    new Date(),
    user.email,
  );
  const tier: TierKey = entitlement.tier;

  // Feature-based access check BEFORE any AI request.
  let allowance: Awaited<ReturnType<typeof checkFeatureAllowance>>;
  try {
    allowance = await checkFeatureAllowance(
      admin,
      user.id,
      "commonAppReview",
      tier,
      undefined,
      entitlement.unlimited,
    );
  } catch (err) {
    console.error(
      "[API] Failed to verify entitlement usage:",
      err instanceof Error ? err.message : String(err),
    );
    return Response.json(
      { error: "Couldn't verify your plan usage. Please try again." },
      { status: 503 },
    );
  }
  if (!allowance.enabled) {
    return Response.json(
      { error: "The Common App workspace is a Pro feature." },
      { status: 403 },
    );
  }
  if (!allowance.allowed) {
    return Response.json(
      {
        error:
          "You've reached your Common App review limit for this month. It resets at the start of next month.",
      },
      { status: 429 },
    );
  }

  // Build the exact context the preview shows, via the shared loader.
  const ctx = await loadReviewContext(admin, user.id);

  // There must be something to review.
  const anyForm = Object.values(ctx.form).some((section) =>
    Object.values(section).some((v) => v.trim()),
  );
  if (!anyForm && ctx.activities.length === 0 && !ctx.essay) {
    return Response.json(
      {
        error:
          "Add some information to your Common App sections before running a review.",
      },
      { status: 400 },
    );
  }

  const model = allowance.model ?? SUBSCRIPTION_TIERS[tier].model;

  try {
    const { review, promptTokens, completionTokens } =
      await generateCommonAppReview(ctx, model);

    // Record the consumed use FIRST (append-only ledger) when metered.
    if (!entitlement.unlimited) {
      await recordFeatureUsage(admin, user.id, "commonAppReview", tier);
    }

    const reviewedHash = reviewHash(ctx);

    // Store as the user's single latest review (upsert on user_id). A failed
    // write is non-fatal — we still return the review to the client.
    const { error: upsertError } = await admin
      .from("common_app_reviews")
      .upsert(
        {
          user_id: user.id,
          reviewed_hash: reviewedHash,
          comments: review.comments,
          summary: { overview: review.overview },
          model,
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    if (upsertError) {
      console.error(
        "[API] Failed to store Common App review:",
        upsertError.message,
      );
    }

    return Response.json({ success: true, review, reviewedHash });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[API] common-app review error:", message);
    return Response.json(
      { error: "Failed to generate the review. Please try again." },
      { status: 500 },
    );
  }
}
