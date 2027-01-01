// Shared types and localStorage persistence for the AppGap profile flow.
// Each step saves independently — losing one step does not affect others.

export interface AcademicInfo {
  gradeLevel: string;
  /** GPA as entered on the student's native scale (string for the form input). */
  gpaValue: string;
  /** Native GPA scale: "4".."20" (point scales), "100", or "none". */
  gpaScale: string;
  /** Whether the GPA is weighted. Recorded for context; downstream math uses the
   * 4.0-normalized value derived from gpaValue + gpaScale. */
  gpaWeighted: boolean;
  satScore: string;
  actScore: string;
  /** Class rank type: "exact" | "decile" | "quintile" | "quartile" | "none". */
  classRankType: string;
  /** Exact rank position (1 = valedictorian), when classRankType === "exact". */
  classRankValue: string;
  /** Approximate graduating class size, when classRankType === "exact". */
  classSize: string;
  /** Selected band ("1" = top band) for decile/quintile/quartile. */
  classRankBand: string;
  /** Whether the rank is based on weighted GPA (recorded only; no score effect). */
  classRankWeighted: boolean;
}

/** Onboarding Step 1 "About you" — name + free-text location. */
export interface WelcomeInfo {
  name: string;
  location: string;
}

export interface Course {
  id: string;
  name: string;
  type: string;
  status: string;
  gradeLevel: string;
  apExamScore: string;
}

export interface CareerDirection {
  /** Broad academic area key (taxonomy Level 1), e.g. "engineering". */
  academicArea: string;
  /** Specific major key (taxonomy Level 2), e.g. "aerospace-engineering". */
  academicMajor: string;
  /** Optional specialization keys (taxonomy Level 3) under the chosen major. */
  academicInterests: string[];
  /** Coarse field-fit key, auto-derived from the major for backward compat. */
  majorCategory: string;
  /** Free-text escape hatch for a program not represented in the taxonomy. */
  specificMajor: string;
  careerInterest: string;
  /** @deprecated Legacy onboarding selectivity tier — no longer collected or
   * read by the analysis. Retained so old localStorage payloads still parse. */
  selectivity?: string;
}

export interface Activity {
  id: string;
  name: string;
  category: string;
  grades: string[];
  leadershipRole: string;
  description: string;
  hoursPerWeek: string;
  weeksPerYear: string;
  meaningfulness: number | null;
}

export interface Award {
  id: string;
  name: string;
  level: string;
  grade: string;
}

export interface Step1Data {
  info: AcademicInfo;
  courses: Course[];
}

export interface HighSchoolInfo {
  schoolType: string;
  /** Free-text name of the high school (e.g. "Lincoln High School"). */
  schoolName: string;
}

// Optional onboarding personal statement. `choice` is the gate answer
// ("yes" | "no" | "unsure" | "" = unanswered); only "yes" reveals the paste box.
// `text` is the pasted statement (empty unless choice === "yes").
export interface PersonalStatementInfo {
  choice: string;
  text: string;
}

export interface Step3Data {
  activities: Activity[];
  awards: Award[];
}

const KEY_WELCOME = "appgap:welcome";
const KEY_STEP1 = "appgap:step1";
const KEY_STEP2 = "appgap:step2";
const KEY_STEP3 = "appgap:step3";
const KEY_SCHOOL = "appgap:school";
const KEY_PS = "appgap:personal-statement";
// Which account the cached onboarding data belongs to. localStorage is per-
// DEVICE, so without this a new account on the same device would inherit the
// previous account's pre-filled forms. See OnboardingStorageGuard.
const KEY_OWNER = "appgap:owner";

const ONBOARDING_KEYS = [
  KEY_WELCOME,
  KEY_STEP1,
  KEY_STEP2,
  KEY_STEP3,
  KEY_SCHOOL,
  KEY_PS,
];

/** Wipe all cached onboarding step data from this device. */
export function clearOnboardingStorage(): void {
  try {
    for (const key of ONBOARDING_KEYS) localStorage.removeItem(key);
  } catch {
    // Ignore — storage unavailable (private mode, etc.).
  }
}

export function getStorageOwner(): string | null {
  try {
    return localStorage.getItem(KEY_OWNER);
  } catch {
    return null;
  }
}

export function setStorageOwner(userId: string): void {
  try {
    localStorage.setItem(KEY_OWNER, userId);
  } catch {
    // Ignore.
  }
}

function safeParse<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveWelcome(data: WelcomeInfo): void {
  localStorage.setItem(KEY_WELCOME, JSON.stringify(data));
}

export function loadWelcome(): WelcomeInfo | null {
  return safeParse<WelcomeInfo>(KEY_WELCOME);
}

export function saveStep1(info: AcademicInfo, courses: Course[]): void {
  localStorage.setItem(KEY_STEP1, JSON.stringify({ info, courses }));
}

export function loadStep1(): Step1Data | null {
  return safeParse<Step1Data>(KEY_STEP1);
}

export function saveStep2(data: CareerDirection): void {
  localStorage.setItem(KEY_STEP2, JSON.stringify(data));
}

export function loadStep2(): CareerDirection | null {
  return safeParse<CareerDirection>(KEY_STEP2);
}

export function saveStep3(activities: Activity[], awards: Award[]): void {
  localStorage.setItem(KEY_STEP3, JSON.stringify({ activities, awards }));
}

export function loadStep3(): Step3Data | null {
  return safeParse<Step3Data>(KEY_STEP3);
}

export function saveSchoolInfo(data: HighSchoolInfo): void {
  localStorage.setItem(KEY_SCHOOL, JSON.stringify(data));
}

export function loadSchoolInfo(): HighSchoolInfo | null {
  return safeParse<HighSchoolInfo>(KEY_SCHOOL);
}

export function savePersonalStatementInfo(data: PersonalStatementInfo): void {
  localStorage.setItem(KEY_PS, JSON.stringify(data));
}

export function loadPersonalStatementInfo(): PersonalStatementInfo | null {
  return safeParse<PersonalStatementInfo>(KEY_PS);
}
