import { generateText } from "ai";
import { z } from "zod";
import type { Recommender, RecommenderPacket } from "~/lib/rec-letters/types";
import { gateway } from "../client";
import { AI_FEATURES } from "../config";

// Rec Letters → the résumé PROSE for a recommender packet. It writes only the two
// parts that need real sentences — a short professional summary and a brief,
// personal note to the recommender — grounded strictly in the student's packet and
// their reflection answers. The structured résumé body (education, activities,
// awards, coursework) is rendered from data at export time, never generated here.
//
// The whole point is that it reads like a real student wrote it, so the prompt is
// blunt about banning em dashes and the usual AI tells.

export const recLetterResumeSchema = z.object({
  summary: z.string().min(1),
  note: z.string().min(1),
});

export type RecLetterResume = z.infer<typeof recLetterResumeSchema>;

const SYSTEM_PROMPT = `You write two short pieces of a high-school student's résumé packet: a professional SUMMARY and a personal NOTE to the teacher who will write their recommendation letter. The student will read, edit, and print this, so it has to sound like a real teenager wrote it.

## Voice — this matters most
- Write like a thoughtful, grounded high-school student. Plain, direct, specific.
- NEVER use em dashes (—) or en dashes (–). Use periods, commas, or "and". This is a hard rule.
- Ban these AI tells and anything like them: "delve", "tapestry", "passionate about", "multifaceted", "testament to", "navigate", "foster", "leverage", "honed", "hone", "in today's world", "ever-evolving", "journey", "unwavering", "plethora", "showcase", "underscore", "pivotal", "resonate", "meticulous".
- No hype, no inflated adjectives, no corporate buzzwords. If something is impressive, let the fact say it.
- Short sentences are good. Vary them. Do not start multiple sentences the same way.
- Contractions are fine. First person for the note.

## SUMMARY (the résumé's opening)
- 2 to 3 sentences, written in the FIRST person (use "I"), in the student's own voice. Never third person, and never refer to the student by name. Do not start with "I am a high school student"; get to the substance.
- Say who you are and what you're aiming for, anchored in your real activities, major direction, and standout quality from the packet.
- Do not list everything. Pick the two or three things that actually define you.

## NOTE (to the recommender)
- 3 to 5 sentences, first person, warm but not gushy, addressed to the recommender by name if given.
- Build it from the student's OWN reflection answers (why they chose this teacher, the specific moment, what it meant). Keep their meaning and voice. Tighten, don't embellish.
- It should help the teacher remember the student and what to write about. End with a simple thanks.

## Hard rules
- NEVER invent facts: no grades, awards, scores, classes, or stories that aren't in the packet or the reflections. If you have little to work with, stay general and short rather than making things up.
- Do not repeat the structured résumé (the activities/awards lists) in prose. The summary frames; the note is personal.
- Output ONLY valid JSON in the exact shape below. No markdown, no code fences, no commentary.

## Output shape
{
  "summary": string,
  "note": string
}`;

function buildPrompt(
  recommender: Recommender,
  packet: RecommenderPacket,
): string {
  const lines: string[] = [];

  lines.push("# Student");
  lines.push(`Name: ${packet.studentName}`);
  if (packet.gradeLevel) lines.push(`Grade: ${packet.gradeLevel}`);
  if (packet.intendedMajor)
    lines.push(`Intended major/direction: ${packet.intendedMajor}`);
  if (packet.standoutQuality)
    lines.push(`Standout quality (from AppGap): ${packet.standoutQuality}`);
  if (packet.targetColleges.length) {
    lines.push(
      `Applying to: ${packet.targetColleges
        .slice(0, 5)
        .map((c) => c.name)
        .join(", ")}`,
    );
  }
  lines.push("");

  if (packet.activities.length) {
    lines.push("# Activities");
    for (const a of packet.activities.slice(0, 8)) {
      const role = a.role ? ` (${a.role})` : "";
      const desc = a.description ? `: ${a.description}` : "";
      lines.push(`- ${a.name}${role}${desc}`);
    }
    lines.push("");
  }
  if (packet.awards.length) {
    lines.push("# Awards");
    for (const a of packet.awards.slice(0, 8)) {
      lines.push(`- ${a.name}${a.level ? ` (${a.level})` : ""}`);
    }
    lines.push("");
  }

  lines.push("# The recommender this note is addressed to");
  lines.push(`Name: ${recommender.name || "(no name given)"}`);
  if (recommender.subject) lines.push(`Class/subject: ${recommender.subject}`);
  lines.push("");

  lines.push(
    "# The student's reflection answers (use these for the NOTE, in their voice)",
  );
  lines.push(
    `Why they chose this teacher: ${recommender.reflections.chose ?? "(not answered)"}`,
  );
  lines.push(
    `A specific moment from the class: ${recommender.reflections.moment ?? "(not answered)"}`,
  );
  lines.push(
    `What that moment meant to them: ${recommender.reflections.meaning ?? "(not answered)"}`,
  );
  if (recommender.reflections.highlight)
    lines.push(
      `What they'd like highlighted: ${recommender.reflections.highlight}`,
    );
  if (recommender.reflections.other)
    lines.push(`Anything else: ${recommender.reflections.other}`);
  lines.push("");

  lines.push(
    "Write the summary and note now. Remember: no em dashes, no AI clichés, sound like a real student, invent nothing. Respond with ONLY the JSON object.",
  );
  return lines.join("\n");
}

// A safety net: strip any em/en dashes the model slips in, replacing with a comma
// so the "no dashes" rule holds even on an off day. Cheap and deterministic.
function stripDashes(text: string): string {
  return text.replace(/\s*[—–]\s*/g, ", ").replace(/,\s*,/g, ", ");
}

export async function generateRecLetterResume(
  recommender: Recommender,
  packet: RecommenderPacket,
  modelOverride?: string,
): Promise<{
  resume: RecLetterResume;
  promptTokens: number;
  completionTokens: number;
}> {
  const { model: defaultModel, temperature } = AI_FEATURES.recLetterResume;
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

  const parsed = recLetterResumeSchema.parse(raw);
  const resume: RecLetterResume = {
    summary: stripDashes(parsed.summary),
    note: stripDashes(parsed.note),
  };

  const u = result.usage as unknown as {
    inputTokens?: number;
    outputTokens?: number;
  };
  const promptTokens = u.inputTokens ?? 0;
  const completionTokens = u.outputTokens ?? 0;

  console.log(
    `[AI] Rec letter résumé complete — model: ${model}, ` +
      `prompt_tokens: ${promptTokens}, completion_tokens: ${completionTokens}`,
  );

  return { resume, promptTokens, completionTokens };
}
