// The storefront's health goal filter uses these exact product tag values
// (apps/storefront/src/lib/health-goals.ts). Plain data, so the admin can import it too.
export const HEALTH_GOALS = [
  { value: "immune-support", label: "Immune support" },
  { value: "gut-health", label: "Gut health" },
  { value: "energy-fitness", label: "Energy & fitness" },
  { value: "muscle-recovery", label: "Muscle & recovery" },
  { value: "heart-health", label: "Heart health" },
  { value: "stress-sleep", label: "Stress & sleep" },
]

export const HEALTH_GOAL_TAGS = HEALTH_GOALS.map((goal) => goal.value)
