// The declarative Common App section schema — the single source of truth the
// forms, validation, completion indicators, AND the document preview all read
// from, so they can never drift and no field is silently dropped.
//
// Each section mirrors a real Common App section for the cycle. The field lists
// below follow the Common App's published structure (Profile, Family, Education,
// Testing, Activities and Experiences, Writing, Courses & Grades); cycle-specific
// facts (word limits, labels, character limits) are injected from cycle.ts so one
// year's numbers aren't hardcoded. This is a faithful preparation surface, not a
// byte-for-byte reproduction of the official form — students still submit on the
// Common App itself, and the workspace says so.
//
// Special sections (Activities, Writing, Courses & Grades) carry a `kind` and
// render bespoke UI (Activities reads the existing activities table; Writing
// references the student's AppGap essay + Additional Info; Courses & Grades is
// driven by each college's verified requirement). The four plain `form` sections
// are fully schema-driven.

import { CURRENT_CYCLE, type CycleConfig } from "./cycle";

export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "tel"
  | "date"
  | "number"
  | "select"
  | "radio";

export interface SelectOption {
  value: string;
  label: string;
}

export interface FieldDef {
  id: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly SelectOption[];
  placeholder?: string;
  help?: string;
  maxLength?: number;
  /**
   * Only render (and only require) this field when another field in the SAME
   * section holds one of the given values. Lets optional branches (mailing
   * address, "explain", conditional scores) stay out of the way and out of the
   * completeness math until they apply.
   */
  visibleWhen?: { field: string; in: readonly (string | boolean)[] };
  /** Render across the full width of the two-column grid. */
  wide?: boolean;
}

export interface GroupDef {
  id: string;
  title: string;
  description?: string;
  fields: readonly FieldDef[];
}

export type SectionKind = "form" | "activities" | "writing" | "courses_grades";

/** Keys of the per-section JSONB columns on common_app_forms. */
export type CommonAppDataKey =
  | "profile"
  | "family"
  | "education"
  | "testing"
  | "writing"
  | "courses_grades";

export interface SectionDef {
  /** URL slug under /dashboard/common-app/ and the data key used in the UI. */
  slug: string;
  /** Which common_app_forms JSONB column this section persists to (if any). */
  dataKey: CommonAppDataKey | null;
  /** Sidebar/label (may be cycle-renamed, e.g. "Activities and Experiences"). */
  label: string;
  /** The official Common App section name. */
  commonAppName: string;
  /** One-line description shown at the top of the section. */
  blurb: string;
  kind: SectionKind;
  /** Schema-driven groups (empty for special `kind`s that render custom UI). */
  groups: readonly GroupDef[];
}

// ─── Shared option lists ───────────────────────────────────────────────────────

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const PARENT_EDUCATION = [
  { value: "none", label: "No formal schooling" },
  { value: "some_secondary", label: "Some secondary / high school" },
  { value: "secondary", label: "Secondary / high school diploma" },
  { value: "some_college", label: "Some college" },
  { value: "associate", label: "Associate degree" },
  { value: "bachelor", label: "Bachelor's degree" },
  { value: "master", label: "Master's degree" },
  { value: "doctorate", label: "Doctorate / professional degree" },
] as const;

const DEGREE_INTENDED = [
  { value: "certificate", label: "Certificate" },
  { value: "associate", label: "Associate" },
  { value: "bachelor", label: "Bachelor's" },
  { value: "master", label: "Master's" },
  { value: "doctorate", label: "Doctorate / professional" },
  { value: "undecided", label: "Undecided" },
] as const;

// The seven first-year personal-essay prompts (unchanged for 2026–2027).
export const PERSONAL_ESSAY_PROMPTS: readonly SelectOption[] = [
  {
    value: "background",
    label:
      "Some students have a background, identity, interest, or talent so meaningful their application would be incomplete without it.",
  },
  {
    value: "challenge",
    label:
      "The lessons we take from obstacles we encounter can be fundamental to later success. Recount a time you faced a challenge, setback, or failure.",
  },
  {
    value: "belief",
    label:
      "Reflect on a time you questioned or challenged a belief or idea. What prompted your thinking? What was the outcome?",
  },
  {
    value: "gratitude",
    label:
      "Reflect on something that someone has done for you that has made you happy or thankful in a surprising way. How has this gratitude affected or motivated you?",
  },
  {
    value: "growth",
    label:
      "Discuss an accomplishment, event, or realization that sparked a period of personal growth and a new understanding of yourself or others.",
  },
  {
    value: "engaging",
    label:
      "Describe a topic, idea, or concept you find so engaging it makes you lose all track of time. Why does it captivate you?",
  },
  {
    value: "free",
    label:
      "Share an essay on any topic of your choice. It can be one you've already written, one that responds to a different prompt, or one of your own design.",
  },
] as const;

// ─── Section builders (cycle-aware where it matters) ───────────────────────────

function profileSection(): SectionDef {
  return {
    slug: "profile",
    dataKey: "profile",
    label: "Profile",
    commonAppName: "Profile",
    blurb:
      "Your legal name, contact details, address, citizenship, and demographics — the identity and eligibility information the Common App collects first.",
    kind: "form",
    groups: [
      {
        id: "personal",
        title: "Personal information",
        fields: [
          {
            id: "legalFirstName",
            label: "Legal first name",
            type: "text",
            required: true,
            maxLength: 60,
          },
          {
            id: "legalMiddleName",
            label: "Middle name",
            type: "text",
            maxLength: 60,
          },
          {
            id: "legalLastName",
            label: "Legal last name",
            type: "text",
            required: true,
            maxLength: 60,
          },
          {
            id: "suffix",
            label: "Suffix",
            type: "text",
            maxLength: 10,
            placeholder: "Jr., III…",
          },
          {
            id: "preferredName",
            label: "Preferred first name",
            type: "text",
            maxLength: 60,
            help: "The name you'd like colleges to use, if different.",
          },
          {
            id: "previousLastName",
            label: "Former last name(s)",
            type: "text",
            maxLength: 100,
          },
          {
            id: "pronouns",
            label: "Pronouns",
            type: "text",
            maxLength: 40,
            placeholder: "Optional",
          },
          {
            id: "dateOfBirth",
            label: "Date of birth",
            type: "date",
            required: true,
          },
          {
            id: "sexAssignedAtBirth",
            label: "Legal sex",
            type: "select",
            required: true,
            options: [
              { value: "female", label: "Female" },
              { value: "male", label: "Male" },
              { value: "x", label: "X or another legal sex" },
            ],
          },
          {
            id: "genderIdentity",
            label: "Gender identity",
            type: "text",
            maxLength: 60,
            placeholder: "Optional",
          },
        ],
      },
      {
        id: "address",
        title: "Permanent home address",
        fields: [
          {
            id: "country",
            label: "Country",
            type: "text",
            required: true,
            maxLength: 60,
          },
          {
            id: "addressLine1",
            label: "Address line 1",
            type: "text",
            required: true,
            maxLength: 100,
            wide: true,
          },
          {
            id: "addressLine2",
            label: "Address line 2",
            type: "text",
            maxLength: 100,
            wide: true,
          },
          {
            id: "city",
            label: "City",
            type: "text",
            required: true,
            maxLength: 60,
          },
          {
            id: "stateProvince",
            label: "State / Province",
            type: "text",
            maxLength: 60,
          },
          {
            id: "zip",
            label: "ZIP / Postal code",
            type: "text",
            maxLength: 20,
          },
          { id: "county", label: "County", type: "text", maxLength: 60 },
          {
            id: "mailingDifferent",
            label: "Is your mailing address different from your home address?",
            type: "radio",
            options: YES_NO,
            wide: true,
          },
          {
            id: "mailingAddress",
            label: "Mailing address",
            type: "textarea",
            maxLength: 300,
            wide: true,
            visibleWhen: { field: "mailingDifferent", in: ["yes"] },
          },
        ],
      },
      {
        id: "contact",
        title: "Contact details",
        fields: [
          {
            id: "email",
            label: "Email address",
            type: "email",
            required: true,
            maxLength: 120,
          },
          {
            id: "altEmail",
            label: "Alternate email",
            type: "email",
            maxLength: 120,
          },
          {
            id: "phoneType",
            label: "Preferred phone",
            type: "select",
            options: [
              { value: "mobile", label: "Mobile" },
              { value: "home", label: "Home" },
            ],
          },
          {
            id: "phoneNumber",
            label: "Phone number",
            type: "tel",
            required: true,
            maxLength: 30,
          },
        ],
      },
      {
        id: "citizenship",
        title: "Citizenship & language",
        fields: [
          {
            id: "citizenshipStatus",
            label: "Citizenship status",
            type: "select",
            required: true,
            options: [
              { value: "us_citizen", label: "U.S. citizen or U.S. national" },
              { value: "us_dual", label: "U.S. dual citizen" },
              {
                value: "us_permanent_resident",
                label: "U.S. permanent resident",
              },
              { value: "us_refugee", label: "U.S. refugee or asylee" },
              { value: "other", label: "Other (non-U.S.)" },
            ],
          },
          {
            id: "birthCountry",
            label: "Country of birth",
            type: "text",
            maxLength: 60,
          },
          {
            id: "birthCity",
            label: "City of birth",
            type: "text",
            maxLength: 60,
          },
          { id: "yearsInUS", label: "Years lived in the U.S.", type: "number" },
          {
            id: "firstLanguage",
            label: "First language",
            type: "text",
            maxLength: 60,
          },
          {
            id: "languagesSpoken",
            label: "Languages you're proficient in",
            type: "textarea",
            maxLength: 300,
            wide: true,
            help: "List each language and your proficiency (speak / read / write).",
          },
        ],
      },
      {
        id: "demographics",
        title: "Demographics (optional)",
        description:
          "Every field here is optional and never affects your AppGap analysis.",
        fields: [
          {
            id: "militaryStatus",
            label: "U.S. Armed Forces status",
            type: "select",
            options: [
              { value: "none", label: "None" },
              { value: "current", label: "Currently serving" },
              { value: "veteran", label: "Veteran" },
              { value: "dependent", label: "Dependent of a service member" },
            ],
          },
          {
            id: "religiousPreference",
            label: "Religious preference",
            type: "text",
            maxLength: 60,
          },
          {
            id: "hispanicLatino",
            label: "Are you Hispanic or Latino/a/x?",
            type: "radio",
            options: YES_NO,
          },
          {
            id: "raceEthnicity",
            label: "Which best describes your background?",
            type: "textarea",
            maxLength: 200,
            wide: true,
          },
        ],
      },
      {
        id: "feeWaiver",
        title: "Common App fee waiver",
        fields: [
          {
            id: "feeWaiverEligible",
            label:
              "Do you believe you're eligible for an application fee waiver?",
            type: "radio",
            options: [
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
              { value: "unsure", label: "I'm not sure" },
            ],
            wide: true,
          },
          {
            id: "feeWaiverReason",
            label: "Which fee-waiver indicator applies to you?",
            type: "textarea",
            maxLength: 300,
            wide: true,
            visibleWhen: { field: "feeWaiverEligible", in: ["yes"] },
          },
        ],
      },
    ],
  };
}

function familySection(cycle: CycleConfig): SectionDef {
  return {
    slug: "family",
    dataKey: "family",
    label: "Family",
    commonAppName: "Family",
    blurb: `Household, parents or guardians, and siblings. Independent applicants age ${cycle.familyIndependenceAge} or older who meet FAFSA independence criteria may leave the parent and sibling questions blank.`,
    kind: "form",
    groups: [
      {
        id: "household",
        title: "Household",
        fields: [
          {
            id: "parentsMaritalStatus",
            label: "Parents' marital status (relative to each other)",
            type: "select",
            options: [
              { value: "married", label: "Married" },
              { value: "divorced", label: "Divorced" },
              { value: "separated", label: "Separated" },
              { value: "never_married", label: "Never married" },
              { value: "widowed", label: "Widowed" },
              {
                value: "civil_union",
                label: "Civil union / domestic partnership",
              },
            ],
          },
          {
            id: "permanentHomeWith",
            label: "With whom do you make your permanent home?",
            type: "select",
            options: [
              { value: "both", label: "Both parents" },
              { value: "parent1", label: "Parent 1" },
              { value: "parent2", label: "Parent 2" },
              { value: "guardian", label: "Legal guardian" },
              { value: "other", label: "Other" },
            ],
          },
          {
            id: "numberOfSiblings",
            label: "Number of siblings",
            type: "number",
          },
          {
            id: "siblingsDetail",
            label: "Sibling details",
            type: "textarea",
            maxLength: 500,
            wide: true,
            help: "For each sibling: age and the highest level of education they've completed or are pursuing.",
          },
        ],
      },
      {
        id: "parent1",
        title: "Parent / guardian 1",
        fields: parentFields("p1"),
      },
      {
        id: "parent2",
        title: "Parent / guardian 2 (if applicable)",
        fields: parentFields("p2"),
      },
    ],
  };
}

function parentFields(prefix: string): readonly FieldDef[] {
  return [
    {
      id: `${prefix}_relationship`,
      label: "Relationship",
      type: "select",
      options: [
        { value: "mother", label: "Mother" },
        { value: "father", label: "Father" },
        { value: "guardian", label: "Legal guardian" },
        { value: "grandparent", label: "Grandparent" },
        { value: "other", label: "Other" },
      ],
    },
    {
      id: `${prefix}_isLiving`,
      label: "Is this parent living?",
      type: "radio",
      options: YES_NO,
    },
    {
      id: `${prefix}_firstName`,
      label: "First name",
      type: "text",
      maxLength: 60,
    },
    {
      id: `${prefix}_lastName`,
      label: "Last name",
      type: "text",
      maxLength: 60,
    },
    {
      id: `${prefix}_countryOfBirth`,
      label: "Country of birth",
      type: "text",
      maxLength: 60,
    },
    {
      id: `${prefix}_education`,
      label: "Education level",
      type: "select",
      options: PARENT_EDUCATION,
    },
    {
      id: `${prefix}_employmentStatus`,
      label: "Employment status",
      type: "select",
      options: [
        { value: "employed", label: "Employed" },
        { value: "self_employed", label: "Self-employed" },
        { value: "unemployed", label: "Not currently employed" },
        { value: "retired", label: "Retired" },
        { value: "deceased", label: "Deceased" },
      ],
    },
    {
      id: `${prefix}_occupation`,
      label: "Occupation",
      type: "text",
      maxLength: 100,
    },
    {
      id: `${prefix}_employer`,
      label: "Employer",
      type: "text",
      maxLength: 100,
    },
    {
      id: `${prefix}_collegeAttended`,
      label: "College/university attended",
      type: "text",
      maxLength: 120,
      wide: true,
    },
  ] as const;
}

function educationSection(cycle: CycleConfig): SectionDef {
  return {
    slug: "education",
    dataKey: "education",
    label: "Education",
    commonAppName: "Education",
    blurb:
      "Your secondary school, counselor, grades and class rank, current-year courses, and academic honors.",
    kind: "form",
    groups: [
      {
        id: "school",
        title: "Current or most recent secondary school",
        fields: [
          {
            id: "schoolName",
            label: "School name",
            type: "text",
            required: true,
            maxLength: 120,
            wide: true,
          },
          {
            id: "schoolType",
            label: "School type",
            type: "select",
            options: [
              { value: "public", label: "Public" },
              { value: "charter", label: "Charter" },
              { value: "parochial", label: "Religious / parochial" },
              { value: "independent", label: "Independent / private" },
              { value: "homeschool", label: "Home school" },
              { value: "other", label: "Other" },
            ],
          },
          {
            id: "schoolCeeb",
            label: "School CEEB / ACT code",
            type: "text",
            maxLength: 10,
            help: "The 6-digit code that identifies your high school on the Common App. Leave blank if you don't know it.",
          },
          {
            id: "schoolCity",
            label: "School city",
            type: "text",
            maxLength: 60,
          },
          {
            id: "schoolState",
            label: "School state / province",
            type: "text",
            maxLength: 60,
          },
          {
            id: "schoolCountry",
            label: "School country",
            type: "text",
            maxLength: 60,
          },
          {
            id: "graduationDate",
            label: "Graduation date",
            type: "date",
            required: true,
          },
          {
            id: "standardCurriculum",
            label: "Did you progress through a standard academic curriculum?",
            type: "radio",
            options: YES_NO,
            wide: true,
          },
          {
            id: "curriculumExplanation",
            label: "Please explain",
            type: "textarea",
            maxLength: 500,
            wide: true,
            visibleWhen: { field: "standardCurriculum", in: ["no"] },
          },
          {
            id: "otherSchools",
            label: "Other secondary schools or programs attended",
            type: "textarea",
            maxLength: 500,
            wide: true,
            help: "Include dual-enrollment colleges, summer programs, or schools you transferred from.",
          },
        ],
      },
      {
        id: "counselor",
        title: "Counselor",
        fields: [
          {
            id: "counselorFirstName",
            label: "First name",
            type: "text",
            maxLength: 60,
          },
          {
            id: "counselorLastName",
            label: "Last name",
            type: "text",
            maxLength: 60,
          },
          { id: "counselorTitle", label: "Title", type: "text", maxLength: 60 },
          {
            id: "counselorEmail",
            label: "Email",
            type: "email",
            maxLength: 120,
          },
          { id: "counselorPhone", label: "Phone", type: "tel", maxLength: 30 },
        ],
      },
      {
        id: "grades",
        title: "Grades",
        fields: [
          {
            id: "gradingScale",
            label: "Grading scale",
            type: "select",
            options: [
              { value: "gpa_4", label: "4.0 scale" },
              { value: "gpa_5", label: "5.0 scale" },
              { value: "gpa_100", label: "100-point scale" },
              { value: "letter", label: "Letter grades" },
              { value: "other", label: "Other" },
            ],
          },
          {
            id: "cumulativeGpa",
            label: "Cumulative GPA",
            type: "text",
            maxLength: 10,
          },
          {
            id: "gpaWeighting",
            label: "Is your GPA weighted or unweighted?",
            type: "select",
            options: [
              { value: "weighted", label: "Weighted" },
              { value: "unweighted", label: "Unweighted" },
            ],
          },
          {
            id: "classRankReporting",
            label: "Class rank reporting",
            type: "select",
            options: [
              { value: "exact", label: "Exact" },
              { value: "decile", label: "Decile" },
              { value: "quintile", label: "Quintile" },
              { value: "quartile", label: "Quartile" },
              { value: "none", label: "None / not reported" },
            ],
          },
          {
            id: "classRankValue",
            label: "Your class rank",
            type: "text",
            maxLength: 20,
            visibleWhen: {
              field: "classRankReporting",
              in: ["exact", "decile", "quintile", "quartile"],
            },
          },
          { id: "classSize", label: "Graduating class size", type: "number" },
        ],
      },
      {
        id: "currentCourses",
        title: "Current-year courses",
        fields: [
          {
            id: "currentYearCourses",
            label: "List your current (senior-year) courses",
            type: "textarea",
            maxLength: 1000,
            wide: true,
            help: "One per line: course title and whether it's a full-year or single-term course.",
          },
        ],
      },
      {
        id: "honors",
        title: "Academic honors",
        fields: [
          {
            id: "academicHonors",
            label: `Academic honors (up to ${cycle.maxHonors})`,
            type: "textarea",
            maxLength: 500,
            wide: true,
            help: "For each honor: title, the grade level(s) you received it, and its level of recognition (school / state / national / international).",
          },
        ],
      },
      {
        id: "communityOrgs",
        title: "Community-based organizations",
        fields: [
          {
            id: "communityOrgsUsed",
            label:
              "Did you receive help from a community-based organization with your application?",
            type: "radio",
            options: YES_NO,
            wide: true,
          },
          {
            id: "communityOrgsList",
            label: "Which organization(s)?",
            type: "textarea",
            maxLength: 300,
            wide: true,
            visibleWhen: { field: "communityOrgsUsed", in: ["yes"] },
            help: "You may list up to three (the Common App caps this section at three organizations).",
          },
        ],
      },
      {
        id: "futurePlans",
        title: "Future plans",
        fields: [
          {
            id: "careerInterest",
            label: "Career interest",
            type: "text",
            maxLength: 80,
          },
          {
            id: "highestDegreeIntended",
            label: "Highest degree you intend to earn",
            type: "select",
            options: DEGREE_INTENDED,
          },
        ],
      },
    ],
  };
}

function testingSection(): SectionDef {
  return {
    slug: "testing",
    dataKey: "testing",
    label: "Testing",
    commonAppName: "Testing",
    blurb:
      "Standardized tests you've taken or plan to take. Whether to report scores is a per-college decision — some schools require them, many are test-optional.",
    kind: "form",
    groups: [
      {
        id: "decision",
        title: "Reporting decision",
        fields: [
          {
            id: "willReportScores",
            label: "Do you plan to report test scores?",
            type: "radio",
            options: [
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
              { value: "undecided", label: "Undecided" },
            ],
            wide: true,
            help: "You can decide per college at submission time. This is just your working plan.",
          },
        ],
      },
      {
        id: "sat",
        title: "SAT",
        fields: [
          {
            id: "satTaken",
            label: "Have you taken (or will you take) the SAT?",
            type: "radio",
            options: YES_NO,
            wide: true,
          },
          {
            id: "satEbrw",
            label: "EBRW",
            type: "number",
            visibleWhen: { field: "satTaken", in: ["yes"] },
          },
          {
            id: "satMath",
            label: "Math",
            type: "number",
            visibleWhen: { field: "satTaken", in: ["yes"] },
          },
          {
            id: "satTotal",
            label: "Total",
            type: "number",
            visibleWhen: { field: "satTaken", in: ["yes"] },
          },
          {
            id: "satDate",
            label: "Test date (most recent)",
            type: "date",
            visibleWhen: { field: "satTaken", in: ["yes"] },
          },
        ],
      },
      {
        id: "act",
        title: "ACT",
        fields: [
          {
            id: "actTaken",
            label: "Have you taken (or will you take) the ACT?",
            type: "radio",
            options: YES_NO,
            wide: true,
          },
          {
            id: "actEnglish",
            label: "English",
            type: "number",
            visibleWhen: { field: "actTaken", in: ["yes"] },
          },
          {
            id: "actMath",
            label: "Math",
            type: "number",
            visibleWhen: { field: "actTaken", in: ["yes"] },
          },
          {
            id: "actReading",
            label: "Reading",
            type: "number",
            visibleWhen: { field: "actTaken", in: ["yes"] },
          },
          {
            id: "actScience",
            label: "Science",
            type: "number",
            visibleWhen: { field: "actTaken", in: ["yes"] },
          },
          {
            id: "actComposite",
            label: "Composite",
            type: "number",
            visibleWhen: { field: "actTaken", in: ["yes"] },
          },
        ],
      },
      {
        id: "other",
        title: "AP / IB and other exams",
        fields: [
          {
            id: "apScores",
            label: "AP exams & scores",
            type: "textarea",
            maxLength: 600,
            wide: true,
            help: "One per line: subject and score.",
          },
          {
            id: "ibScores",
            label: "IB exams & scores",
            type: "textarea",
            maxLength: 600,
            wide: true,
          },
        ],
      },
      {
        id: "english",
        title: "English proficiency",
        fields: [
          {
            id: "englishProficiencyTest",
            label: "English proficiency test",
            type: "select",
            options: [
              { value: "none", label: "None / not applicable" },
              { value: "toefl", label: "TOEFL" },
              { value: "ielts", label: "IELTS" },
              { value: "duolingo", label: "Duolingo English Test" },
              { value: "other", label: "Other" },
            ],
          },
          {
            id: "englishProficiencyScore",
            label: "Score",
            type: "text",
            maxLength: 20,
            visibleWhen: {
              field: "englishProficiencyTest",
              in: ["toefl", "ielts", "duolingo", "other"],
            },
          },
        ],
      },
    ],
  };
}

function activitiesSection(cycle: CycleConfig): SectionDef {
  return {
    slug: "activities",
    dataKey: null,
    label: cycle.activitiesSectionLabel,
    commonAppName: cycle.activitiesSectionLabel,
    blurb: `Up to ${cycle.maxActivities} activities and experiences, in order of importance to you. This section reads your AppGap Activities, so you maintain one list.`,
    kind: "activities",
    groups: [],
  };
}

function writingSection(): SectionDef {
  return {
    slug: "writing",
    dataKey: "writing",
    label: "Writing",
    commonAppName: "Writing",
    blurb:
      "Your personal essay and the optional Additional Information. These connect to your AppGap essay tools so you write and refine in one place.",
    kind: "writing",
    groups: [],
  };
}

function coursesGradesSection(): SectionDef {
  return {
    slug: "courses-grades",
    dataKey: "courses_grades",
    label: "Courses & Grades",
    commonAppName: "Courses & Grades",
    blurb:
      "Self-reported courses and grades for grades 9–12. Not every college requires this — AppGap checks your college list and tells you exactly who does.",
    kind: "courses_grades",
    groups: [],
  };
}

/**
 * The full ordered section list for a cycle, matching the Common App's own order.
 */
export function getSections(cycle: CycleConfig): SectionDef[] {
  return [
    profileSection(),
    familySection(cycle),
    educationSection(cycle),
    testingSection(),
    activitiesSection(cycle),
    writingSection(),
    coursesGradesSection(),
  ];
}

export const COMMON_APP_BASE = "/dashboard/common-app";

/** Build the route for a section slug ("" → the workspace overview). */
export function commonAppHref(slug: string): string {
  return slug ? `${COMMON_APP_BASE}/${slug}` : COMMON_APP_BASE;
}

/** Look up one section by slug for the given cycle. */
export function findSection(
  slug: string,
  cycle: CycleConfig,
): SectionDef | undefined {
  return getSections(cycle).find((s) => s.slug === slug);
}

// A convenience: the sections for the current cycle, for code paths that don't
// need an arbitrary cycle (most of the app targets the active one).
export { CURRENT_CYCLE };
