import {
  BookOpen,
  BookOpenText,
  Droplets,
  Dumbbell,
  EyeOff,
  Footprints,
  MoonStar,
  Salad,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

import type { RuleId } from "@/lib/discipline";

export const RULE_ICONS: Record<RuleId, LucideIcon> = {
  no_pornography: EyeOff,
  no_masturbation: ShieldCheck,
  no_social_scrolling: Smartphone,
  daily_exercise: Dumbbell,
  walk_30_min: Footprints,
  drink_water: Droplets,
  eat_healthy: Salad,
  daily_prayers: MoonStar,
  read_quran: BookOpenText,
  read_20_min: BookOpen,
};
