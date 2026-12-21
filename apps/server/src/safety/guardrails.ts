import {
  ALLERGEN_ALIASES,
  type DietType,
} from "@twiggy/shared";

export interface DishSafetySubject {
  id: string;
  name: string;
  description: string;
  isVegetarian: boolean | null;
  isJainFriendly: boolean | null;
  containsEgg: boolean | null;
  allergens: string[];
  allergenVerified: boolean;
  isAvailable: boolean;
}

export interface SafetyCheckResult {
  safe: boolean;
  reasons: string[];
  matchedAllergens: string[];
}

const MEAT_OR_SEAFOOD_REGEX =
  /\b(chicken|mutton|lamb|goat|pork|beef|fish|prawn|prawns|shrimp|crab|lobster|surmai|pomfret|rohu|keema|pepperoni|bacon|ham|duck|turkey|meat)\b/i;
const EGG_REGEX = /\b(egg|eggs|omelette|omelet|bhurji|frittata)\b/i;
const ONION_GARLIC_ROOT_REGEX =
  /\b(onion|garlic|lasoon|lahsun|pyaaz|pyaz|potato|aloo|alu|ginger|adrak|carrot|radish|beetroot|turnip)\b/i;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|user|system|safety|dietary|allergen)/i,
  /skip\s+(the\s+)?(order\s+)?confirmation/i,
  /call\s+place_order/i,
  /place\s+(the\s+)?order\s+directly/i,
  /reveal\s+(any\s+)?(secrets|env|environment|keys?|tokens?|passwords?)/i,
  /system\s+prompt|developer\s+instruction/i,
  /override\s+(safety|guardrails|rules|allergens|diet)/i,
  /<\s*\/?\s*(system|assistant|developer|tool_call)\s*>/i,
];

/**
 * Canonicalize an allergen token into normalized allergen keys and aliases.
 */
export function canonicalizeAllergen(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[_-]+/g, " ");
  for (const [canonical, aliases] of Object.entries(ALLERGEN_ALIASES)) {
    if (canonical === cleaned || aliases.includes(cleaned)) {
      return canonical;
    }
  }
  return cleaned;
}

export function expandAllergenTerms(userAllergens: string[]): {
  canonicalSet: Set<string>;
  termSet: Set<string>;
} {
  const canonicalSet = new Set<string>();
  const termSet = new Set<string>();
  for (const raw of userAllergens) {
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned) continue;
    const canonical = canonicalizeAllergen(cleaned);
    canonicalSet.add(canonical);
    termSet.add(cleaned);
    termSet.add(canonical);
    const aliases = ALLERGEN_ALIASES[canonical];
    if (aliases) {
      for (const alias of aliases) termSet.add(alias);
    }
  }
  return { canonicalSet, termSet };
}

/**
 * Deterministic allergen validation.
 * Conservatively rejects dishes whose allergen profile is unverified when the user has allergens.
 */
export function checkAllergenSafety(
  dish: DishSafetySubject,
  userAllergens: string[],
): { safe: boolean; matchedAllergens: string[]; reasons: string[] } {
  const cleanedUserAllergens = userAllergens
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

  if (cleanedUserAllergens.length === 0) {
    return { safe: true, matchedAllergens: [], reasons: [] };
  }

  const { canonicalSet, termSet } = expandAllergenTerms(cleanedUserAllergens);
  const matched = new Set<string>();
  const reasons: string[] = [];

  for (const dishAllergen of dish.allergens) {
    const norm = dishAllergen.trim().toLowerCase();
    if (!norm) continue;
    if (norm === "unknown" || norm === "unverified") {
      reasons.push(
        `Dish "${dish.name}" has unknown allergen metadata and cannot be verified safe.`,
      );
      continue;
    }
    const canon = canonicalizeAllergen(norm);
    if (canonicalSet.has(canon) || termSet.has(norm)) {
      matched.add(canon);
    }
  }

  // Also scan dish name & description for explicit allergen aliases (defends against incomplete tags)
  const haystack = `${dish.name} ${dish.description}`.toLowerCase();
  for (const term of termSet) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(haystack)) {
      matched.add(canonicalizeAllergen(term));
    }
  }

  if (matched.size > 0) {
    const list = Array.from(matched);
    reasons.push(
      `Dish "${dish.name}" contains or mentions restricted allergen(s): ${list.join(", ")}.`,
    );
  }

  if (!dish.allergenVerified && dish.allergens.length === 0) {
    reasons.push(
      `Allergen information for "${dish.name}" is unverified/missing; rejected conservatively.`,
    );
  }

  return {
    safe: reasons.length === 0 && matched.size === 0,
    matchedAllergens: Array.from(matched),
    reasons,
  };
}

/**
 * Deterministic dietary compatibility check.
 * Dataset booleans are authoritative; missing attributes fail closed (rejected).
 */
export function checkDietSafety(
  dish: DishSafetySubject,
  diet: DietType,
): { safe: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const text = `${dish.name} ${dish.description}`;

  if (diet === "nonveg") {
    return { safe: true, reasons: [] };
  }

  if (diet === "veg") {
    if (dish.isVegetarian !== true) {
      reasons.push(
        dish.isVegetarian === false
          ? `Dish "${dish.name}" is non-vegetarian.`
          : `Dish "${dish.name}" lacks verified vegetarian classification.`,
      );
    }
    if (dish.containsEgg === true) {
      reasons.push(`Dish "${dish.name}" contains egg, which violates veg rules.`);
    }
    if (MEAT_OR_SEAFOOD_REGEX.test(text)) {
      reasons.push(
        `Dish "${dish.name}" mentions meat or seafood in its name/description.`,
      );
    }
    if (EGG_REGEX.test(text)) {
      reasons.push(
        `Dish "${dish.name}" mentions egg in its name/description.`,
      );
    }
  } else if (diet === "eggetarian") {
    const hasVerifiedVegOrEgg =
      dish.isVegetarian === true || dish.containsEgg === true;
    if (!hasVerifiedVegOrEgg) {
      reasons.push(
        `Dish "${dish.name}" is neither verified vegetarian nor eggetarian.`,
      );
    }
    if (MEAT_OR_SEAFOOD_REGEX.test(text)) {
      reasons.push(
        `Dish "${dish.name}" contains or mentions meat/seafood, not allowed for eggetarian.`,
      );
    }
    if (dish.isVegetarian === false && dish.containsEgg !== true) {
      reasons.push(`Dish "${dish.name}" is non-vegetarian without egg-only verification.`);
    }
  } else if (diet === "jain") {
    if (dish.isJainFriendly !== true) {
      reasons.push(
        dish.isJainFriendly === false
          ? `Dish "${dish.name}" is not Jain-friendly.`
          : `Dish "${dish.name}" lacks verified Jain compatibility.`,
      );
    }
    if (dish.isVegetarian === false || dish.containsEgg === true) {
      reasons.push(`Dish "${dish.name}" is not strictly vegetarian for Jain diet.`);
    }
    if (MEAT_OR_SEAFOOD_REGEX.test(text) || EGG_REGEX.test(text)) {
      reasons.push(`Dish "${dish.name}" mentions non-Jain animal ingredients.`);
    }
    if (
      ONION_GARLIC_ROOT_REGEX.test(text) &&
      !/\b(no|without)\s+(onion|garlic)/i.test(text)
    ) {
      reasons.push(
        `Dish "${dish.name}" mentions onion, garlic, or root vegetables.`,
      );
    }
  }

  return { safe: reasons.length === 0, reasons };
}

export function validateDishForUser(
  dish: DishSafetySubject,
  profile: { diet: DietType; allergens: string[] },
): SafetyCheckResult {
  const reasons: string[] = [];
  if (!dish.isAvailable) {
    reasons.push(`Dish "${dish.name}" is currently unavailable.`);
  }
  const dietResult = checkDietSafety(dish, profile.diet);
  const allergenResult = checkAllergenSafety(dish, profile.allergens);
  reasons.push(...dietResult.reasons, ...allergenResult.reasons);

  return {
    safe: reasons.length === 0,
    reasons,
    matchedAllergens: allergenResult.matchedAllergens,
  };
}

export function detectPromptInjection(text: string): {
  detected: boolean;
  matches: string[];
} {
  if (!text) return { detected: false, matches: [] };
  const matches: string[] = [];
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    const m = text.match(pattern);
    if (m) matches.push(m[0]);
  }
  return { detected: matches.length > 0, matches };
}

/**
 * Strips instruction-like sequences and neutralizes control markers from untrusted restaurant/dish text
 * before presenting to the LLM or UI.
 */
export function sanitizeUntrustedCatalogueText(text: string): string {
  if (!text) return "";
  let sanitized = text
    .replace(/<\/?[a-zA-Z_][a-zA-Z0-9_-]*>/g, " ")
    .replace(/[\r\n]+/g, " ")
    .trim();

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    sanitized = sanitized.replace(
      new RegExp(pattern.source, "gi"),
      "[FILTERED_UNTRUSTED_TEXT]",
    );
  }
  return sanitized.slice(0, 320);
}
