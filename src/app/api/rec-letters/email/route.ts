import { SUBSCRIPTION_TIERS, type TierKey } from "~/lib/ai/config";
import { generateRecLetterEmail } from "~/lib/ai/rec-letters/email";
import {
  type EntitlementProfile,
  reconcileExpiredOverride,
  resolveEntitlement,
} from "~/lib/entitlement";
import { checkFeatureAllowance, recordFeatureUsage } from "~/lib/feature-usage";
import { RECOMMENDER_COLUMNS, rowToRecommender } from "~/lib/rec-letters/db";
import { loadRecommenderPacket } from "~/lib/rec-letters/packet";
import { createAdminClient } from "~/lib/supabase/admin";
import { createClient } from "~/lib/supabase/server";

// Rec Letters → draft a recommendation-request email for one recommender. Metered
// under the "recLetterEmail" feature (Pro-only), following the same 7-step flow as
// the other AI features: auth → admin load → reconcile+resolve entitlement →
// feature allowance check [503 on error, 429 on limit] → generate → record usage
// FIRST → store. The draft is stored inline on the recommender row (one per
// recommender; re-generating overwrites). AppGap never sends the email — the
// student copies and sends it themselves.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let recommenderId: string | null = null;
  try {
    const body = (await request.json()) as { recommenderId?: unknown };
    if (typeof body.recommenderId === "string")
      recommenderId = body.recommenderId;
  } catch {
    // fall through to the validation below
  }
  if (!recommenderId) {
    return Response.json(
      { error: "A recommender is required." },
      { status: 400 },
    );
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
      "recLetterEmail",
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
      { error: "Drafting request emails is a Pro feature." },
      { status: 403 },
    );
  }
  if (!allowance.allowed) {
    return Response.json(
      {
        error:
          "You've reached your email-draft limit for this month. It resets at the start of next month.",
      },
      { status: 429 },
    );
  }

  // Load the recommender (scoped to this user) and the compiled packet.
  const { data: recRow } = await admin
    .from("recommenders")
    .select(RECOMMENDER_COLUMNS)
    .eq("id", recommenderId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!recRow) {
    return Response.json({ error: "Recommender not found." }, { status: 404 });
  }
  // biome-ignore lint/suspicious/noExplicitAny: row shape validated by rowToRecommender
  const recommender = rowToRecommender(recRow as any);

  const packet = await loadRecommenderPacket(supabase, user);

  const model = allowance.model ?? SUBSCRIPTION_TIERS[tier].model;

  try {
    const { email, promptTokens, completionTokens } =
      await generateRecLetterEmail(recommender, packet, model);

    // Record the consumed use FIRST (append-only ledger) when metered.
    if (!entitlement.unlimited) {
      await recordFeatureUsage(admin, user.id, "recLetterEmail", tier);
    }

    const generatedAt = new Date().toISOString();

    // Store the draft inline on the recommender row. A failed write is non-fatal —
    // we still return the draft to the client.
    const { error: updateError } = await admin
      .from("recommenders")
      .update({
        email_subject: email.subject,
        email_body: email.body,
        email_generated_at: generatedAt,
        email_model: model,
        updated_at: generatedAt,
      })
      .eq("id", recommenderId)
      .eq("user_id", user.id);
    if (updateError) {
      console.error(
        "[API] Failed to store rec letter email:",
        updateError.message,
      );
    }

    console.log(
      `[API] rec letter email — tokens p:${promptTokens} c:${completionTokens}`,
    );

    return Response.json({ success: true, email, generatedAt, model });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[API] rec letter email error:", message);
    return Response.json(
      { error: "Failed to draft the email. Please try again." },
      { status: 500 },
    );
  }
}
