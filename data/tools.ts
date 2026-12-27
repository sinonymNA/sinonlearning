import type { LucideIcon } from "lucide-react";
import { Users, QrCode, Rocket, Gamepad2, Joystick, BookOpenText, ClipboardCheck, Trophy, Globe } from "lucide-react";

export type ToolStatus = "Live" | "Prototype" | "Planned" | "Coming Later";

export interface Tool {
  name: string;
  status: ToolStatus;
  description: string;
  icon: LucideIcon;
  href?: string;
}

export const tools: Tool[] = [
  {
    name: "AP World History: study guides and print room",
    status: "Live",
    description:
      "Study guides for all nine units, and a print room open to everyone: 1,000 multiple-choice questions on sources, short answers, document questions and long essays, printed as versions A and B with an answer sheet. The key opens with the teacher words.",
    icon: Globe,
    href: "/apworld",
  },
  {
    name: "Bracketology",
    status: "Live",
    description:
      "A big-screen pixel bracket game for class warm-ups. Pick between two big choices round after round (cartoons, anime, foods, candy and more) until one champion is left.",
    icon: Trophy,
    href: "/bracket",
  },
  {
    name: "Final Exam Review: Economics & Personal Finance",
    status: "Live",
    description:
      "A 50-question diagnostic matched to the district final blueprint, then a personal review plan with stories, worked examples, guided practice and fresh questions. Students return with a four-digit code; teachers see what the class needs.",
    icon: ClipboardCheck,
    href: "/final-review",
  },
  {
    name: "Pacer",
    status: "Live",
    description:
      "Open any PDF or EPUB and read it at a pace you choose: one word at a time, a moving highlight, or a smooth auto-scroll. Train your speed with recall check-ins. Files never leave your device. Includes Pacer Walk: interval walking with tone cues while your book is read aloud.",
    icon: BookOpenText,
    href: "/pacer",
  },
  {
    name: "Classroom Arcade",
    status: "Live",
    description:
      "Five original multiplayer party games for up to 40 students: Hot Potato, Quick Draw, Last One Standing, Telephone, and Imposter. Host with a room code, play on any device.",
    icon: Joystick,
    href: "/arcade",
  },
  {
    name: "Game Show Generator",
    status: "Live",
    description:
      "Turn any vocab list, study guide, or set of standards into a trivia grid, mystery wheel, answers showdown, and more—ready to project in minutes.",
    icon: Gamepad2,
    href: "/game-shows",
  },
  {
    name: "Group Maker",
    status: "Planned",
    description: "Build balanced groups or pairs in seconds, no spreadsheets needed.",
    icon: Users,
  },
  {
    name: "QR Code Generator",
    status: "Coming Later",
    description: "Generate a classroom QR code for any link in one click.",
    icon: QrCode,
  },
  {
    name: "Lesson Launcher",
    status: "Coming Later",
    description: "Open everything you need for class from one clean screen.",
    icon: Rocket,
  },
];
