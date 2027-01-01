import { SUBSCRIPTION_TIERS, type TierKey } from "~/lib/ai/config";
import { generateRecLetterResume } from "~/lib/ai/rec-letters/resume";
import {
  type EntitlementProfile,
  reconcileExpiredOverride,
  resolveEntitlement,
} from "~/lib/entitlement";
import { checkFeatureAllowance, recordFeatureUsage } from "~/lib/feature-usage";
import { RECOMMENDER_COLUMNS, rowToRecommender } from "~/lib/rec-letters/db";
import { loadRecommenderPacket } from "~/lib/rec-letters/packet";
import { reflectionsComplete } from "~/lib/rec-letters/types";
import { createAdminClient } from "~/lib/supabase/admin";
import { createClient } from "~/lib/supabase/server";

// Rec Letters → generate the résumé prose for one recommender. Metered under the
// "recLetterResume" feature (Pro-only), same 7-step flow as the other AI features:
// auth → admin load → reconcile+resolve entitlement → feature allowance check
// [503/429] → generate → record usage FIRST → store. Requires the student to have
// answered the required reflection questions first (400 otherwise). The structured
// résumé body is rendered from the packet at export time; only the generated prose
// (summary + note) is stored here.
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
    // fall through to validation
  }
  if (!recommenderId) {
    return Response.json(
      { error: "A recommender is required." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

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

  let allowance: Awaited<ReturnType<typeof checkFeatureAllowance>>;
  try {
    allowance = await checkFeatureAllowance(
      admin,
      user.id,
      "recLetterResume",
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
      { error: "Generating a résumé is a Pro feature." },
      { status: 403 },
    );
  }
  if (!allowance.allowed) {
    return Response.json(
      {
        error:
          "You've reached your résumé limit for this month. It resets at the start of next month.",
      },
      { status: 429 },
    );
  }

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

  if (!reflectionsComplete(recommender.reflections)) {
    return Response.json(
      { error: "Answer the reflection questions first." },
      { status: 400 },
    );
  }

  const packet = await loadRecommenderPacket(supabase, user);
  const model = allowance.model ?? SUBSCRIPTION_TIERS[tier].model;

  try {
    const { resume, promptTokens, completionTokens } =
      await generateRecLetterResume(recommender, packet, model);

    if (!entitlement.unlimited) {
      await recordFeatureUsage(admin, user.id, "recLetterResume", tier);
    }

    const generatedAt = new Date().toISOString();

    const { error: updateError } = await admin
      .from("recommenders")
      .update({
        resume_summary: resume.summary,
        resume_note: resume.note,
        resume_generated_at: generatedAt,
        resume_model: model,
        // Regenerating discards any prior hand-edited document so the fresh prose
        // (and current profile data) is what the student sees and can re-edit.
        resume_doc: null,
        updated_at: generatedAt,
      })
      .eq("id", recommenderId)
      .eq("user_id", user.id);
    if (updateError) {
      console.error(
        "[API] Failed to store rec letter résumé:",
        updateError.message,
      );
    }

    console.log(
      `[API] rec letter résumé — tokens p:${promptTokens} c:${completionTokens}`,
    );

    return Response.json({ success: true, resume, generatedAt, model });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[API] rec letter résumé error:", message);
    return Response.json(
      { error: "Failed to generate the résumé. Please try again." },
      { status: 500 },
    );
  }
}
