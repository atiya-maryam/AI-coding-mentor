export type SkillLevel = "beginner" | "intermediate" | "advanced";

export type MentorGoal = 
  | "concept" 
  | "debug" 
  | "project" 
  | "interview"
  | "other";

export interface LearnerProfile {
  language: string;
  skillLevel: SkillLevel;
  goal: MentorGoal;
  customGoal?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "mentor";
  content: string;
  codeSnippet?: string;
  createdAt: number;
}
