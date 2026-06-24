import type { CategoryType } from "@/types";

export interface LensPrompt {
  label: string;
  icon: string;
  msg: string;
}

export interface Lens {
  id: string;
  name: string;
  icon: string;
  color: string;
  categories: CategoryType[];
  /** Appended to the AI system prompt to tailor tone/focus. */
  hint: string;
  prompts: LensPrompt[];
}

/** Domain lenses — focused "modes" for the different parts of a hectic life. */
export const LENSES: Lens[] = [
  {
    id: "learning",
    name: "Learning",
    icon: "school",
    color: "#A78BFA",
    categories: ["learning", "ideas"],
    hint: "The user is in LEARNING mode. Help them study, retain, and connect concepts; favor explanations, quizzes, and review suggestions.",
    prompts: [
      { label: "Quiz me", icon: "quiz", msg: "Quiz me on what I've been learning from my notes." },
      { label: "Explain simply", icon: "lightbulb", msg: "Explain the key concepts in my recent learning notes simply." },
      { label: "What to review", icon: "event-repeat", msg: "What should I review today based on my notes?" },
    ],
  },
  {
    id: "dev",
    name: "Dev",
    icon: "code",
    color: "#22D3EE",
    categories: ["work", "creative"],
    hint: "The user is in DEVELOPER mode. Be technical, precise, and action-oriented; prefer checklists and concrete next steps.",
    prompts: [
      { label: "To checklist", icon: "checklist", msg: "Turn my recent work notes into an actionable dev checklist." },
      { label: "Find blockers", icon: "report-problem", msg: "What blockers or open questions are in my tasks and notes?" },
      { label: "Decisions", icon: "gavel", msg: "Summarize the technical decisions across my notes." },
    ],
  },
  {
    id: "office",
    name: "Office",
    icon: "work",
    color: "#FACC15",
    categories: ["work", "finance"],
    hint: "The user is in OFFICE mode. Focus on meetings, follow-ups, deadlines, and deliverables.",
    prompts: [
      { label: "Action items", icon: "task-alt", msg: "Extract action items from my recent notes." },
      { label: "Draft follow-up", icon: "mail", msg: "Draft a follow-up message based on my latest meeting note." },
      { label: "Prep", icon: "event", msg: "Help me prepare for my upcoming tasks and meetings." },
    ],
  },
  {
    id: "personal",
    name: "Personal",
    icon: "favorite",
    color: "#FB7185",
    categories: ["personal", "health"],
    hint: "The user is in PERSONAL mode. Be warm, reflective, and supportive.",
    prompts: [
      { label: "Reflect", icon: "self-improvement", msg: "Help me reflect on my week from my personal notes." },
      { label: "How am I?", icon: "mood", msg: "Based on my notes, how have I been doing lately?" },
      { label: "Self-care", icon: "spa", msg: "Suggest some self-care or health steps based on my notes." },
    ],
  },
];
