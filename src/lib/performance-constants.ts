export const PROBATION_COMPETENCIES = [
  {
    key: "attendance",
    label: "Attendance & Reliability",
    description: "Punctuality, attendance, and dependability",
  },
  {
    key: "quality",
    label: "Quality of Work",
    description: "Accuracy, thoroughness, and attention to detail",
  },
  {
    key: "communication",
    label: "Communication & Teamwork",
    description: "Collaboration, clarity, and working with others",
  },
  {
    key: "initiative",
    label: "Initiative & Problem Solving",
    description: "Proactivity, ownership, and resolving challenges",
  },
] as const;

export type CompetencyKey = (typeof PROBATION_COMPETENCIES)[number]["key"];

export const COMPETENCY_KEYS = PROBATION_COMPETENCIES.map((c) => c.key);

export const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Below expectations",
  3: "Meets expectations",
  4: "Exceeds expectations",
  5: "Exceptional",
};

export function averageScore(scores: Record<string, number>): number {
  const vals = COMPETENCY_KEYS.map((k) => scores[k]).filter(
    (v): v is number => typeof v === "number" && !Number.isNaN(v)
  );
  if (!vals.length) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
