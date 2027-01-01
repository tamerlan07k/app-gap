import { generateText } from "ai";
import { z } from "zod";
import type { Recommender, RecommenderPacket } from "~/lib/rec-letters/types";
import { RELATIONSHIP_LABELS } from "~/lib/rec-letters/types";
import { gateway } from "../client";
import { AI_FEATURES } from "../config";

// Rec Letters → the recommendation-REQUEST email draft. Gappy writes the email a
// student sends to ask a teacher for a letter — warm, specific, and grounded
// strictly in the student's compiled packet. It NEVER invents achievements, never
// claims the student did something not in the packet, and never sends anything:
// the student reviews, edits, and sends it themselves. Same generateText → strip
// fences → JSON.parse → zod pipeline as the other analyzers; cheap Flash tier.

export const recLetterEmailSchema = z.object({
  subject: z.string().min(1).max(160),
  body: z.string().min(1),
});

export type RecLetterEmail = z.infer<typeof recLetterEmailSchema>;

const SYSTEM_PROMPT = `You are Gappy, AppGap's friendly application assistant. You draft the email a high-school student sends to ask someone for a letter of recommendation for their college applications.

## Your job
Write a warm, respectful, concise email FROM the student TO the recommender asking them to write a letter. The student will review and edit it before sending — you are giving them a strong, personalized starting point, not the final word.

## Tone & length
- Polite, genuine, and specific — not stiff or over-formal, not gushing.
- 130–210 words in the body. Short paragraphs.
- Sound like a real, thoughtful teenager, not a form letter.

## What to include
- A clear, direct ask: would they be willing to write a letter of recommendation.
- ONE or TWO concrete, specific references the recommender would actually recognize — a class, project, role, or moment from the packet that connects the student to THIS person. Pull these only from the packet provided.
- A light mention of where the student is applying and/or their intended direction, so the recommender knows the angle.
- An offer to share more materials (their resume/brag-sheet packet, activities, a draft) and to meet.
- A gentle, realistic timeframe (e.g. giving them plenty of lead time); only use a specific date if one is given to you.
- A warm thank-you.

## Hard rules
- NEVER invent facts about the student: no grades, awards, scores, projects, or stories that aren't in the packet. If the packet is thin, keep the email more general rather than fabricating specifics.
- NEVER invent a deadline or date. If no deadline is provided, keep timing general ("well before my deadlines", "over the next few weeks").
- Do NOT write the recommendation letter itself — this is the student's REQUEST to them.
- Use the student's and recommender's real names as given. Do not leave bracket placeholders like "[Teacher Name]"; if a detail is unknown, phrase around it naturally.
- Output ONLY valid JSON in the exact shape below — no markdown, no code fences, no commentary.

## Output shape
{
  "subject": string,   // a short, clear subject line, e.g. "Letter of recommendation request — <student name>"
  "body": string       // the full email body, including a greeting and a sign-off with the student's name. Use real newlines between paragraphs.
}`;

function buildPrompt(
  recommender: Recommender,
  packet: RecommenderPacket,
): string {
  const lines: string[] = [];

  lines.push("# The student");
  lines.push(`Name: ${packet.studentName}`);
  if (packet.gradeLevel) lines.push(`Grade: ${packet.gradeLevel}`);
  if (packet.intendedMajor)
    lines.push(`Intended major/direction: ${packet.intendedMajor}`);
  if (packet.standoutQuality)
    lines.push(`Standout quality: ${packet.standoutQuality}`);
  if (packet.personalStatementTheme)
    lines.push(`Personal-statement theme: ${packet.personalStatementTheme}`);
  if (packet.targetColleges.length) {
    lines.push(
      `Applying to (examples): ${packet.targetColleges
        .slice(0, 5)
        .map((c) => c.name)
        .join(", ")}`,
    );
  }
  lines.push("");

  lines.push("# The recommender (who this email is to)");
  lines.push(
    `Name: ${recommender.name || "(no name given — write a natural greeting)"}`,
  );
  lines.push(`Relationship: ${RELATIONSHIP_LABELS[recommender.relationship]}`);
  if (recommender.subject)
    lines.push(`Class/subject they taught: ${recommender.subject}`);
  if (recommender.grades.length)
    lines.push(
      `Grade(s) they taught the student: ${recommender.grades.join(", ")}`,
    );
  if (recommender.knownContext)
    lines.push(`Context on the relationship: ${recommender.knownContext}`);
  lines.push("");

  // Give the model the specifics it may reference — but ONLY what's in the packet.
  if (packet.activities.length) {
    lines.push(
      "# Student's activities (reference only what fits this recommender)",
    );
    for (const a of packet.activities.slice(0, 8)) {
      const role = a.role ? ` — ${a.role}` : "";
      const desc = a.description ? `: ${a.description}` : "";
      lines.push(`- ${a.name}${role}${desc}`);
    }
    lines.push("");
  }
  if (packet.awards.length) {
    lines.push("# Student's awards");
    for (const a of packet.awards.slice(0, 8)) {
      lines.push(`- ${a.name}${a.level ? ` (${a.level})` : ""}`);
    }
    lines.push("");
  }
  if (packet.coursework.length) {
    lines.push("# Student's coursework");
    lines.push(
      packet.coursework
        .slice(0, 16)
        .map((c) => (c.type ? `${c.name} (${c.type})` : c.name))
        .join(", "),
    );
    lines.push("");
  }

  lines.push(
    "Draft the request email now. Prefer references that connect the student to THIS recommender (their subject/class). Respond with ONLY the JSON object described in your instructions.",
  );
  return lines.join("\n");
}

export async function generateRecLetterEmail(
  recommender: Recommender,
  packet: RecommenderPacket,
  modelOverride?: string,
): Promise<{
  email: RecLetterEmail;
  promptTokens: number;
  completionTokens: number;
}> {
  const { model: defaultModel, temperature } = AI_FEATURES.recLetterEmail;
  const model = modelOverride ?? defaultModel;

  const result = await generateText({
    model: gateway(model),
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(recommender, packet),
    temperature,
  });

  const clean = result.text
    .replace(/^```(?:json)?\s*\n?|\s*```\s*$/g, "")
    .trim();

  let raw: unknown;
  try {
    raw = JSON.parse(clean);
  } catch {
    throw new Error(
      `AI returned non-JSON response. Preview: ${clean.slice(0, 300)}`,
    );
  }

  const email = recLetterEmailSchema.parse(raw);

  const u = result.usage as unknown as {
    inputTokens?: number;
    outputTokens?: number;
  };
  const promptTokens = u.inputTokens ?? 0;
  const completionTokens = u.outputTokens ?? 0;

  console.log(
    `[AI] Rec letter email draft complete — model: ${model}, ` +
      `prompt_tokens: ${promptTokens}, completion_tokens: ${completionTokens}`,
  );

  return { email, promptTokens, completionTokens };
}
