import {
  Baby,
  Briefcase,
  Car,
  Dumbbell,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  Receipt,
  ShoppingBag,
  Tag,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

const CATEGORY_STYLE_RULES = [
  { match: ["shop", "retail", "cloth", "fashion"], icon: ShoppingBag, color: "#2864F0" },
  { match: ["home", "house", "rent", "housing"], icon: Home, color: "#10B981" },
  { match: ["food", "drink", "dining", "grocer", "restaurant", "cafe"], icon: UtensilsCrossed, color: "#F97316" },
  { match: ["trip", "travel", "flight", "vacation", "hotel"], icon: Plane, color: "#9847E8" },
  { match: ["transport", "commute", "fuel", "cab", "uber", "metro", "auto"], icon: Car, color: "#F2B51D" },
  { match: ["health", "beauty", "medical", "pharma", "doctor", "care"], icon: HeartPulse, color: "#16A34A" },
  { match: ["sport", "fitness", "gym"], icon: Dumbbell, color: "#39BBD6" },
  { match: ["kid", "child", "baby", "family"], icon: Baby, color: "#4B5563" },
  { match: ["educat", "school", "course", "book", "tuition"], icon: GraduationCap, color: "#6366F1" },
  { match: ["entertain", "movie", "music", "stream", "game"], icon: Film, color: "#EC4899" },
  { match: ["bill", "utilit", "electric", "water", "internet", "phone"], icon: Receipt, color: "#0EA5E9" },
  { match: ["salary", "payroll", "wage"], icon: Wallet, color: "#10B981" },
  { match: ["freelance", "business", "consult"], icon: Briefcase, color: "#2864F0" },
  { match: ["invest", "dividend", "interest", "return"], icon: TrendingUp, color: "#10B981" },
];

export function resolveCategoryMeta(name = "", customColor = null) {
  const lower = String(name || "").toLowerCase();
  const matched = CATEGORY_STYLE_RULES.find((rule) =>
    rule.match.some((keyword) => lower.includes(keyword))
  );

  return {
    Icon: matched?.icon || Tag,
    color: customColor || matched?.color || "#64748B",
  };
}

const SIZE_CLASSES = {
  xs: { box: "h-5 w-5 rounded-md", icon: "h-3 w-3" },
  sm: { box: "h-8 w-8 rounded-xl", icon: "h-4 w-4" },
  md: { box: "h-10 w-10 rounded-xl", icon: "h-5 w-5" },
  lg: { box: "h-12 w-12 rounded-2xl", icon: "h-6 w-6" },
};

export default function CategoryIcon({
  name,
  color,
  size = "md",
  variant = "solid",
  className = "",
}) {
  const { Icon, color: resolvedColor } = resolveCategoryMeta(name, color);
  const sizes = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const style =
    variant === "soft"
      ? { backgroundColor: `${resolvedColor}1A`, color: resolvedColor }
      : { backgroundColor: resolvedColor, color: "#FFFFFF" };

  return (
    <div
      style={style}
      className={`inline-flex shrink-0 items-center justify-center shadow-xs ${sizes.box} ${className}`.trim()}
      aria-hidden="true"
    >
      <Icon className={sizes.icon} strokeWidth={2.1} />
    </div>
  );
}
