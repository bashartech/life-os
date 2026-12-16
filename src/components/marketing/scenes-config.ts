export type SceneShapeKey = "orb" | "tree" | "constellation" | "cube" | "unified_orb";

export type FeatureCardItem = {
  id: string;
  title: string;
  description: string;
  tag: string;
};

export type HeroSceneConfig = {
  id: string;
  indexLabel: string;
  shapeKey: SceneShapeKey;
  eyebrow: string;
  heading: string;
  copy: string;
  chips?: string[];
  cards?: FeatureCardItem[];
  showPrimaryCta?: boolean;
};

export const PARTICLE_PALETTE = {
  spaceBlack: "#050608",
  deepBg: "#0B0D12",
  electricBlue: "#246BFD",
  brightBlue: "#1E8BFF",
  cyan: "#00D5FF",
  cyanSoft: "#4FD1FF",
  violet: "#6B4DFF",
  violetSoft: "#8A5CFF",
} as const;

export const HERO_SCENES: HeroSceneConfig[] = [
  {
    id: "potential",
    indexLabel: "01",
    shapeKey: "orb",
    eyebrow: "01 · Potential",
    heading: "Your Life. One Operating System.",
    copy: "LifeOS brings tasks, goals, milestones, your schedule, and an approval-first assistant into one connected personal system.",
    showPrimaryCta: true,
  },
  {
    id: "growth",
    indexLabel: "02",
    shapeKey: "tree",
    eyebrow: "02 · Growth",
    heading: "Grow Your Life, On Purpose.",
    copy: "Goals establish direction, milestones mark real progress, and editable roadmap drafts turn long-term ambition into steady work.",
  },
  {
    id: "execution",
    indexLabel: "03",
    shapeKey: "constellation",
    eyebrow: "03 · Execution",
    heading: "Everything You Use, Connected.",
    copy: "Move cleanly across Tasks, Goals, Milestones, Calendar, Roadmap, and AI—each piece grounded in your real commitments and timezone.",
    chips: ["Tasks", "Goals", "Milestones", "Calendar", "Roadmap", "AI"],
  },
  {
    id: "intelligence",
    indexLabel: "04",
    shapeKey: "cube",
    eyebrow: "04 · Intelligence",
    heading: "Intelligence With Purpose.",
    copy: "Chat prepares task actions as clear proposals and builds editable roadmap drafts. Nothing changes in your workspace until you review and approve.",
    cards: [
      {
        id: "smart-tasks",
        tag: "Execution",
        title: "Smart Tasks",
        description: "Priorities, categories, due dates, reminders, and recurring series in one clear list.",
      },
      {
        id: "goal-tracking",
        tag: "Direction",
        title: "Goal Tracking",
        description: "Automatic progress rollups driven by linked tasks and completed milestones.",
      },
      {
        id: "milestone-roadmap",
        tag: "Planning",
        title: "Milestone Roadmap",
        description: "Generate structured roadmap drafts, adjust dates and hours, then save as real goals.",
      },
      {
        id: "ai-assistant",
        tag: "Review-First AI",
        title: "AI Assistant",
        description: "Suggests task creation, updates, completion, or removal as proposals for your approval.",
      },
    ],
  },
  {
    id: "unified",
    indexLabel: "05",
    shapeKey: "unified_orb",
    eyebrow: "05 · Unified System",
    heading: "Start Operating Your Life Differently.",
    copy: "Step into a calmer workspace built for clarity, follow-through, and deliberate control.",
    showPrimaryCta: true,
  },
];
