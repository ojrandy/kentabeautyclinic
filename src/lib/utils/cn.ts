import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teaches tailwind-merge our token names, so `rounded-panel` replaces `rounded-control`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["control", "panel"],
      shadow: ["soft", "raised", "overlay"],
      ease: ["enter", "exit", "move"],
    },
    classGroups: {
      duration: [{ duration: ["fast", "base", "slow", "focus"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
