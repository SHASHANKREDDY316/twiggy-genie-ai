import fs from "node:fs";
import path from "node:path";
import type { PrismaClient, SpiceLevel } from "@prisma/client";
import { rupeesToPaise } from "@twiggy/shared";

export interface NormalizedRestaurantRecord {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  latitude: number | null;
  longitude: number | null;
  rating: number;
  isOpen: boolean;
  description: string;
  metadata: Record<string, unknown>;
}

export interface NormalizedDishRecord {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  price: number; // integer paise
  isVegetarian: boolean | null;
  isJainFriendly: boolean | null;
  containsEgg: boolean | null;
  spiceLevel: SpiceLevel;
  allergens: string[];
  allergenVerified: boolean;
  preparationMinutes: number | null;
  isAvailable: boolean;
  category: string;
  metadata: Record<string, unknown>;
}

export interface DatasetImportReport {
  sourceFiles: string[];
  restaurantsFound: number;
  restaurantsImported: number;
  dishesFound: number;
  dishesImported: number;
  cities: Record<string, number>;
  discrepancies: string[];
}

function parseBooleanNullable(val: unknown): boolean | null {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1 ? true : val === 0 ? false : null;
  if (typeof val === "string") {
    const s = val.trim().toLowerCase();
    if (["true", "1", "yes", "y", "open", "available", "veg", "vegetarian"].includes(s))
      return true;
    if (["false", "0", "no", "n", "closed", "unavailable", "non-veg", "nonveg"].includes(s))
      return false;
  }
  return null;
}

function parseNumberNullable(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const cleaned = val.replace(/[₹,\s]/g, "");
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function parseAllergens(raw: unknown): { allergens: string[]; verified: boolean } {
  if (raw === undefined || raw === null || raw === "") {
    return { allergens: [], verified: false };
  }
  if (Array.isArray(raw)) {
    const list = raw
      .map((x) => String(x).trim().toLowerCase())
      .filter((x) => x && x !== "none" && x !== "nil");
    const hasUnknown = list.some((x) => x === "unknown" || x === "unverified");
    return { allergens: list, verified: !hasUnknown };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim().toLowerCase();
    if (["none", "nil", "no allergens", "allergen-free", "[]"].includes(trimmed)) {
      return { allergens: [], verified: true };
    }
    if (["unknown", "unverified", "n/a", "na", "?"].includes(trimmed)) {
      return { allergens: [], verified: false };
    }
    const parts = trimmed
      .split(/[;,|/]/)
      .map((p) => p.trim())
      .filter((p) => p && p !== "none" && p !== "nil");
    return { allergens: parts, verified: true };
  }
  return { allergens: [], verified: false };
}

function parseSpiceLevel(raw: unknown): SpiceLevel {
  if (!raw) return "unknown";
  const s = String(raw).trim().toLowerCase();
  if (["mild", "low", "none", "sweet", "1"].includes(s)) return "mild";
  if (["medium", "moderate", "2", "3"].includes(s)) return "medium";
  if (["spicy", "hot", "high", "4"].includes(s)) return "spicy";
  if (["extra_spicy", "extra spicy", "very spicy", "fiery", "5"].includes(s))
    return "extra_spicy";
  return "unknown";
}

function parsePricePaise(row: Record<string, unknown>): number | null {
  const paiseVal = parseNumberNullable(row.pricePaise ?? row.price_paise);
  if (paiseVal !== null && paiseVal >= 0) return Math.round(paiseVal);

  const rupeeVal = parseNumberNullable(
    row.price ?? row.priceInr ?? row.price_inr ?? row.amount,
  );
  if (rupeeVal !== null && rupeeVal >= 0) return rupeesToPaise(rupeeVal);
  return null;
}

/**
 * Simple RFC-4180 compatible CSV parser supporting quoted fields and embedded commas/newlines.
 */
export function parseCsv(content: string): Record<string, string>[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const records: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.length === 1 && values[0].trim() === "") continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (values[c] ?? "").trim();
    }
    records.push(obj);
  }
  return records;
}

export function normalizeRestaurantRow(
  raw: Record<string, unknown>,
  index: number,
  discrepancies: string[],
): NormalizedRestaurantRecord | null {
  const id = String(
    raw.id ?? raw.restaurant_id ?? raw.restaurantId ?? `rest_${index + 1}`,
  ).trim();
  const name = String(
    raw.name ?? raw.restaurant_name ?? raw.restaurantName ?? "",
  ).trim();
  if (!name) {
    discrepancies.push(`Skipped restaurant row #${index + 1}: missing name`);
    return null;
  }

  const city = String(raw.city ?? raw.location_city ?? "Unknown").trim();
  const cuisine = String(
    raw.cuisine ?? raw.cuisines ?? raw.cuisine_type ?? "Indian",
  ).trim();
  const latitude = parseNumberNullable(raw.latitude ?? raw.lat);
  const longitude = parseNumberNullable(raw.longitude ?? raw.lon ?? raw.lng);
  const rating = parseNumberNullable(raw.rating ?? raw.avg_rating) ?? 4.0;
  const openParsed = parseBooleanNullable(
    raw.isOpen ?? raw.is_open ?? raw.open ?? raw.status,
  );
  const isOpen = openParsed ?? true;
  if (openParsed === null) {
    discrepancies.push(
      `Restaurant "${name}" (${id}) missing open/closed flag; defaulted to true.`,
    );
  }

  return {
    id,
    name,
    city,
    cuisine,
    latitude,
    longitude,
    rating: Math.max(0, Math.min(5, rating)),
    isOpen,
    description: String(raw.description ?? raw.about ?? "").trim(),
    metadata: { ...raw },
  };
}

export function normalizeDishRow(
  raw: Record<string, unknown>,
  restaurantIdFallback: string | null,
  index: number,
  discrepancies: string[],
): NormalizedDishRecord | null {
  const restaurantId = String(
    raw.restaurantId ?? raw.restaurant_id ?? restaurantIdFallback ?? "",
  ).trim();
  const name = String(raw.name ?? raw.dish_name ?? raw.dishName ?? "").trim();
  if (!restaurantId || !name) {
    discrepancies.push(
      `Skipped dish row #${index + 1}: missing restaurantId or dish name`,
    );
    return null;
  }

  const id = String(
    raw.id ?? raw.dish_id ?? raw.dishId ?? `${restaurantId}_dish_${index + 1}`,
  ).trim();

  const price = parsePricePaise(raw);
  if (price === null) {
    discrepancies.push(`Skipped dish "${name}" (${id}): invalid or missing price`);
    return null;
  }

  // Conservative dietary parsing
  let isVegetarian = parseBooleanNullable(
    raw.isVegetarian ?? raw.is_vegetarian ?? raw.is_veg ?? raw.veg,
  );
  let containsEgg = parseBooleanNullable(
    raw.containsEgg ?? raw.contains_egg ?? raw.has_egg ?? raw.egg,
  );
  const dietTag = String(
    raw.diet ?? raw.dietary ?? raw.diet_type ?? raw.category_diet ?? "",
  )
    .trim()
    .toLowerCase();

  if (isVegetarian === null && dietTag) {
    if (["veg", "vegetarian", "jain"].includes(dietTag)) isVegetarian = true;
    else if (["nonveg", "non-veg", "non_veg", "meat"].includes(dietTag))
      isVegetarian = false;
    else if (["egg", "eggetarian"].includes(dietTag)) {
      isVegetarian = false;
      containsEgg = true;
    }
  }

  const isJainFriendly = parseBooleanNullable(
    raw.isJainFriendly ??
      raw.is_jain_friendly ??
      raw.is_jain ??
      raw.jain ??
      (dietTag === "jain" ? true : undefined),
  );

  const { allergens, verified: allergenVerified } = parseAllergens(
    raw.allergens ?? raw.allergen_list ?? raw.allergen,
  );
  const preparationMinutes = parseNumberNullable(
    raw.preparationMinutes ??
      raw.preparation_minutes ??
      raw.prep_time ??
      raw.prep_time_mins,
  );

  const isAvailable =
    parseBooleanNullable(raw.isAvailable ?? raw.is_available ?? raw.available) ??
    true;

  return {
    id,
    restaurantId,
    name,
    description: String(raw.description ?? "").trim(),
    price,
    isVegetarian,
    isJainFriendly,
    containsEgg,
    spiceLevel: parseSpiceLevel(raw.spiceLevel ?? raw.spice_level ?? raw.spice),
    allergens,
    allergenVerified,
    preparationMinutes:
      preparationMinutes !== null ? Math.round(preparationMinutes) : null,
    isAvailable,
    category: String(raw.category ?? raw.course ?? "Main").trim() || "Main",
    metadata: { ...raw },
  };
}

export function loadDatasetFromDirectory(datasetDir: string): {
  restaurants: NormalizedRestaurantRecord[];
  dishes: NormalizedDishRecord[];
  sourceFiles: string[];
  discrepancies: string[];
} {
  if (!fs.existsSync(datasetDir)) {
    throw new Error(`Dataset directory does not exist: ${datasetDir}`);
  }

  const entries = fs
    .readdirSync(datasetDir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(json|csv)$/i.test(e.name))
    .map((e) => e.name)
    .sort();

  const restaurantsMap = new Map<string, NormalizedRestaurantRecord>();
  const dishesMap = new Map<string, NormalizedDishRecord>();
  const discrepancies: string[] = [];
  const sourceFiles: string[] = [];

  for (const filename of entries) {
    if (filename.toLowerCase().includes("intent")) continue;
    const fullPath = path.join(datasetDir, filename);
    const content = fs.readFileSync(fullPath, "utf-8");
    sourceFiles.push(filename);

    if (filename.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(content) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : (parsed as Record<string, unknown>).restaurants ??
          (parsed as Record<string, unknown>).dishes ??
          (parsed as Record<string, unknown>).items ??
          [];

      if (
        !Array.isArray(parsed) &&
        typeof parsed === "object" &&
        parsed !== null &&
        Array.isArray((parsed as Record<string, unknown>).dishes)
      ) {
        const dishRows = (parsed as Record<string, unknown>).dishes as Record<
          string,
          unknown
        >[];
        dishRows.forEach((d, idx) => {
          const norm = normalizeDishRow(d, null, idx, discrepancies);
          if (norm) dishesMap.set(norm.id, norm);
        });
      }

      if (Array.isArray(list)) {
        list.forEach((item: Record<string, unknown>, idx) => {
          const looksLikeDish =
            (item.dish_id || item.dishId || item.price !== undefined || item.price_inr !== undefined) &&
            (item.restaurant_id || item.restaurantId) &&
            !Array.isArray(item.menu) &&
            !Array.isArray(item.dishes);

          if (looksLikeDish) {
            const normDish = normalizeDishRow(item, null, idx, discrepancies);
            if (normDish) dishesMap.set(normDish.id, normDish);
          } else {
            const normRest = normalizeRestaurantRow(item, idx, discrepancies);
            if (normRest) {
              restaurantsMap.set(normRest.id, normRest);
              const nestedMenu = item.menu ?? item.dishes ?? item.items;
              if (Array.isArray(nestedMenu)) {
                nestedMenu.forEach((d: Record<string, unknown>, dIdx) => {
                  const normDish = normalizeDishRow(
                    d,
                    normRest.id,
                    dIdx,
                    discrepancies,
                  );
                  if (normDish) dishesMap.set(normDish.id, normDish);
                });
              }
            }
          }
        });
      }
    } else if (filename.toLowerCase().endsWith(".csv")) {
      const rows = parseCsv(content);
      const lower = filename.toLowerCase();
      if (lower.includes("dish") || lower.includes("menu")) {
        rows.forEach((r, idx) => {
          const norm = normalizeDishRow(r, null, idx, discrepancies);
          if (norm) dishesMap.set(norm.id, norm);
        });
      } else {
        rows.forEach((r, idx) => {
          const norm = normalizeRestaurantRow(r, idx, discrepancies);
          if (norm) restaurantsMap.set(norm.id, norm);
        });
      }
    }
  }

  // Filter out orphan dishes whose restaurant isn't in restaurantsMap
  const validDishes: NormalizedDishRecord[] = [];
  for (const dish of dishesMap.values()) {
    if (!restaurantsMap.has(dish.restaurantId)) {
      discrepancies.push(
        `Skipped orphan dish "${dish.name}" (${dish.id}): unknown restaurantId "${dish.restaurantId}"`,
      );
      continue;
    }
    validDishes.push(dish);
  }

  return {
    restaurants: Array.from(restaurantsMap.values()),
    dishes: validDishes,
    sourceFiles,
    discrepancies,
  };
}

export async function importDatasetToDatabase(
  prisma: PrismaClient,
  datasetDir: string,
): Promise<DatasetImportReport> {
  const loaded = loadDatasetFromDirectory(datasetDir);
  if (loaded.restaurants.length === 0) {
    throw new Error(
      `No restaurant records found in ${datasetDir}. Please place the official dataset JSON/CSV files in ${datasetDir}.`,
    );
  }

  const cities: Record<string, number> = {};
  for (const rest of loaded.restaurants) {
    cities[rest.city] = (cities[rest.city] ?? 0) + 1;
    await prisma.restaurant.upsert({
      where: { id: rest.id },
      update: {
        name: rest.name,
        city: rest.city,
        cuisine: rest.cuisine,
        latitude: rest.latitude,
        longitude: rest.longitude,
        rating: rest.rating,
        isOpen: rest.isOpen,
        description: rest.description,
        metadata: rest.metadata as object,
      },
      create: {
        id: rest.id,
        name: rest.name,
        city: rest.city,
        cuisine: rest.cuisine,
        latitude: rest.latitude,
        longitude: rest.longitude,
        rating: rest.rating,
        isOpen: rest.isOpen,
        description: rest.description,
        metadata: rest.metadata as object,
      },
    });
  }

  for (const dish of loaded.dishes) {
    await prisma.dish.upsert({
      where: { id: dish.id },
      update: {
        restaurantId: dish.restaurantId,
        name: dish.name,
        description: dish.description,
        price: dish.price,
        isVegetarian: dish.isVegetarian,
        isJainFriendly: dish.isJainFriendly,
        containsEgg: dish.containsEgg,
        spiceLevel: dish.spiceLevel,
        allergens: dish.allergens,
        allergenVerified: dish.allergenVerified,
        preparationMinutes: dish.preparationMinutes,
        isAvailable: dish.isAvailable,
        category: dish.category,
        metadata: dish.metadata as object,
      },
      create: {
        id: dish.id,
        restaurantId: dish.restaurantId,
        name: dish.name,
        description: dish.description,
        price: dish.price,
        isVegetarian: dish.isVegetarian,
        isJainFriendly: dish.isJainFriendly,
        containsEgg: dish.containsEgg,
        spiceLevel: dish.spiceLevel,
        allergens: dish.allergens,
        allergenVerified: dish.allergenVerified,
        preparationMinutes: dish.preparationMinutes,
        isAvailable: dish.isAvailable,
        category: dish.category,
        metadata: dish.metadata as object,
      },
    });
  }

  return {
    sourceFiles: loaded.sourceFiles,
    restaurantsFound: loaded.restaurants.length,
    restaurantsImported: loaded.restaurants.length,
    dishesFound: loaded.dishes.length,
    dishesImported: loaded.dishes.length,
    cities,
    discrepancies: loaded.discrepancies,
  };
}
