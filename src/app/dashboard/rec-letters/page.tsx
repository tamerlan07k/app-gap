import { type EntitlementProfile, resolveEntitlement } from "~/lib/entitlement";
import { loadRecommenders } from "~/lib/rec-letters/db";
import { loadRecommenderPacket } from "~/lib/rec-letters/packet";
import { createClient } from "~/lib/supabase/server";
import { RecLettersWorkspace } from "./rec-letters-workspace";

// Rec Letters — the in-AppGap recommendation-letter workspace. The workspace
// itself (the compiled packet, tracking recommenders, and Gappy's deterministic
// coaching) is FREE for both tiers; only the AI request-email DRAFT is Pro
// (gated inline in the email panel + enforced in the API route). So this page
// never blocks — it loads the packet + the saved recommenders and hands them to
// the client workspace, passing whether the student is Pro for the draft gate.
export default async function RecLettersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profileRes, packet, recommenders] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "subscription_tier, subscription_status, admin_override, admin_override_tier, admin_override_expires_at",
      )
      .eq("id", user.id)
      .maybeSingle(),
    loadRecommenderPacket(supabase, user),
    loadRecommenders(supabase, user.id),
  ]);

  const entitlement = resolveEntitlement(
    profileRes.data as EntitlementProfile | null,
    new Date(),
    user.email,
  );

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">
          See the snapshot of you that AppGap has built, line up the teachers
          you'll ask, and draft a strong request — with Gappy checking your mix
          as you go.
        </p>
      </div>

      <RecLettersWorkspace
        data={{
          packet,
          recommenders,
          isPro: entitlement.tier === "pro",
        }}
      />
    </section>
  );
}
