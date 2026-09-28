export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export const MEAL_TYPE_ORDER: Record<MealType, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
};

export function sortMealsByType(meals: MealPlanItem[]): MealPlanItem[] {
  return [...meals].sort((a, b) => (MEAL_TYPE_ORDER[a.meal_type] ?? 99) - (MEAL_TYPE_ORDER[b.meal_type] ?? 99));
}

/**
 * `dietary` is a PocketBase JSON field (string[]), but `dislikes` is a plain text
 * field held as a comma-separated string. These two helpers normalise both ends so
 * the client model stays a string[] regardless of which shape the record uses.
 */
export function parseTagList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") return value.split(",").map((item) => item.trim()).filter(Boolean);
  return [];
}

export function serializeTagList(values: readonly string[]): string {
  return values.map((value) => value.trim()).filter(Boolean).join(", ");
}

export interface MealCraftClient {
  id: string;
  name: string;
  dietary?: string[];
  dislikes?: string[];
  household_size?: number;
  notes?: string;
}

export interface MealCraftRecipe {
  id: string;
  title: string;
  source?: string;
  source_url?: string;
  image_url?: string;
  cook_time?: number;
  prep_time?: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  servings?: number;
  ingredients?: string[];
  instructions?: string[];
  meal_type?: MealType[];
}

export type MealItemOrigin = "generated" | "reused" | "manual";

export interface MealPlanItem {
  id: string;
  meal_plan_item_id?: string;
  recipe_id?: string;
  image_url?: string;
  day_number: number;
  meal_type: MealType;
  feedback?: "liked" | "disliked" | null;
  recipe?: MealCraftRecipe;
  title?: string;
  source?: string;
  source_url?: string;
  ingredients?: string[];
  instructions?: string[];
  cook_time?: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  servings?: number;
  origin?: MealItemOrigin;
  was_favourite?: boolean;
}

export function mealRecipeId(item: MealPlanItem): string | undefined {
  const id = item.recipe_id ?? item.recipe?.id;
  return id ? String(id) : undefined;
}

/**
 * Recipe identity from a raw PocketBase meal_plan_items record.
 * Prefer the relation field, then the expanded recipe id.
 * Order matches mealRecipeId(item.recipe_id ?? item.recipe?.id).
 */
export function pocketbaseRecipeId(
  item: { recipe?: unknown },
  expandedRecipe?: { id?: unknown } | null,
): string | undefined {
  const relationId = item.recipe != null && item.recipe !== "" ? String(item.recipe) : "";
  if (relationId) return relationId;
  const expandedId = expandedRecipe?.id != null && expandedRecipe.id !== "" ? String(expandedRecipe.id) : "";
  return expandedId || undefined;
}

export function mealItemOrigin(value: unknown): MealItemOrigin | undefined {
  if (value === "generated" || value === "reused" || value === "manual") return value;
  return undefined;
}

export interface MealPlanDay {
  day_number: number;
  label?: string;
  meals: MealPlanItem[];
  calories?: number;
  protein?: number;
}

export type ShoppingList = Record<string, string[]>;

export interface MealPlanStats {
  recipesCount: number;
  ingredientsCount: number;
  totalCookTimeMinutes: number;
  estimatedCost: string;
}

export interface MacroOverride {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export type MealPlanWarningType =
  | "recent_repeat"
  | "selection_excluded"
  | "favourite_excluded";

export interface MealPlanWarning {
  type: MealPlanWarningType;
  recipe_id?: string;
  message: string;
}

export interface MealPlanResult {
  meal_plan_id: string;
  generation_id?: string;
  idempotent_replay?: boolean;
  reused_recipe_ids?: string[];
  favourite_recipe_ids_used?: string[];
  title?: string;
  status?: "draft" | "active" | "completed" | "archived";
  num_days?: number;
  meals_per_day?: number;
  plan: MealPlanDay[];
  daily_summary?: Array<{ day_number: number; calories?: number; protein?: number }>;
  shopping_list: ShoppingList;
  warnings?: MealPlanWarning[];
  shopping_overlap_notes?: string;
  stats: MealPlanStats;
  macroOverrides?: Record<string, MacroOverride>;
  noteOverrides?: Record<string, string>;
  document_url?: string;
  document_generated_at?: string;
}

export interface PlanReuseConfig {
  include_favourites: boolean;
  avoid_recent: boolean;
  avoid_recent_days?: number;
  selected_recipe_ids?: string[];
  // Not yet consumed by the Save/Generate n8n workflow; still sent for forward compatibility.
  source_plan_id?: string;
}

export interface GenerateMealPlanPayload {
  client_id: string;
  generation_id: string;
  reuse?: PlanReuseConfig;
  num_days: number;
  meals_per_day: number;
  meal_types: MealType[];
  focus_tags: string[];
  free_prompt: string;
}

export interface SwapMealPayload {
  meal_plan_id: string;
  meal_plan_item_id: string;
  mode: "suggest" | "specific";
  reason?: string;
  replacement_recipe_id?: string;
}

export interface SwapMealResult {
  meal_plan_id: string;
  swapped: {
    meal_plan_item_id: string;
    new_recipe_id: string;
    new_title: string;
    reasoning: string;
  };
  shopping_list: ShoppingList;
}

const GENERATE_TIMEOUT_MS = 180_000;
const SWAP_TIMEOUT_MS = 120_000;

export class MealCraftHttpError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body: unknown = undefined) {
    super(message);
    this.name = "MealCraftHttpError";
    this.status = status;
    this.body = body;
  }
}

function withTimeout(ms: number): AbortSignal {
  return AbortSignal.timeout(ms);
}

function messageFromErrorBody(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) {
      return record.message.trim();
    }
    if (typeof record.error === "string" && record.error.trim()) {
      return record.error.trim();
    }
  }
  if (typeof body === "string" && body.trim()) {
    return body.trim();
  }
  return fallback;
}

async function postJson<T>(url: string, body: unknown, timeoutMs: number): Promise<T> {
  if (!url) {
    throw new Error("MealCraft webhook URL is missing from environment variables.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: withTimeout(timeoutMs),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    let parsedBody: unknown = undefined;
    if (errorText) {
      try {
        parsedBody = JSON.parse(errorText);
      } catch {
        parsedBody = errorText;
      }
    }
    const fallback = errorText || `MealCraft request failed with status ${response.status}.`;
    throw new MealCraftHttpError(
      response.status,
      messageFromErrorBody(parsedBody, fallback),
      parsedBody,
    );
  }

  return response.json() as Promise<T>;
}

function asArrayString(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v)).filter(Boolean);
  }
  return [];
}

/** Turn a shopping-list entry into a display string, preserving buy qty. */
export function shopEntryToString(item: unknown): string {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    const name = String(record.name ?? record.item ?? record.title ?? "").trim();
    const qty = String(record.qty ?? record.quantity ?? record.amount ?? record.buy ?? "").trim();
    if (name && qty) return `${name} — ${qty}`;
    return name || qty;
  }
  return "";
}

function asShopItemStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(shopEntryToString).filter(Boolean);
}

const MEAL_PLAN_WARNING_TYPES = new Set<MealPlanWarningType>([
  "recent_repeat",
  "selection_excluded",
  "favourite_excluded",
]);

function normalizeWarnings(value: unknown): MealPlanWarning[] {
  if (!Array.isArray(value)) return [];

  const warnings: MealPlanWarning[] = [];

  value.forEach((entry) => {
    if (!entry || typeof entry !== "object") return;

    const record = entry as Record<string, unknown>;
    const type = record.type;
    const message = typeof record.message === "string" ? record.message.trim() : "";

    if (typeof type !== "string" || !MEAL_PLAN_WARNING_TYPES.has(type as MealPlanWarningType)) return;
    if (!message) return;

    const recipeId = typeof record.recipe_id === "string" ? record.recipe_id.trim() : "";
    warnings.push({
      type: type as MealPlanWarningType,
      message,
      ...(recipeId ? { recipe_id: recipeId } : {}),
    });
  });

  return warnings;
}

function toNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toPositiveNumber(value: unknown): number | undefined {
  const parsed = toNumber(value);
  return typeof parsed === "number" && parsed > 0 ? parsed : undefined;
}

function pickImageUrl(...values: unknown[]): string {
  const match = values.find((value) => typeof value === "string" && value.trim().length > 0) as string | undefined;
  return match ? enhanceImageUrl(match.trim()) : "";
}

export function enhanceImageUrl(url: string, width = 800, height = 600): string {
  if (!url) return url;
  if (url.includes("scene7.com")) {
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}wid=${width}&hei=${height}`;
  }
  return url;
}

export function computeMealPlanStats(days: MealPlanDay[]): MealPlanStats {
  const meals = days.flatMap((day) => day.meals);
  const recipeIds = new Set<string>();
  let totalCookTimeMinutes = 0;
  let ingredientsCount = 0;

  meals.forEach((meal) => {
    if (meal.recipe?.id) {
      recipeIds.add(meal.recipe.id);
    } else if (meal.recipe_id) {
      recipeIds.add(meal.recipe_id);
    } else if (meal.meal_plan_item_id) {
      recipeIds.add(meal.meal_plan_item_id);
    }

    totalCookTimeMinutes += meal.cook_time ?? meal.recipe?.cook_time ?? 0;
    ingredientsCount += (meal.ingredients ?? meal.recipe?.ingredients ?? []).length;
  });

  const costEstimate = Math.max(18, Math.round(ingredientsCount * 0.7));

  return {
    recipesCount: recipeIds.size || meals.length,
    ingredientsCount,
    totalCookTimeMinutes,
    estimatedCost: `~£${costEstimate}`,
  };
}

export function getMealPlanItemKey(meal: Pick<MealPlanItem, "id" | "meal_plan_item_id">): string {
  return meal.meal_plan_item_id ?? meal.id;
}

export function getMealMacros(
  meal: MealPlanItem,
  macroOverrides?: Record<string, MacroOverride>
): MacroOverride {
  const mealKey = getMealPlanItemKey(meal);
  const override = macroOverrides?.[mealKey];

  if (override) {
    return {
      calories: toPositiveNumber(override.calories),
      protein: toPositiveNumber(override.protein),
      carbs: toPositiveNumber(override.carbs),
      fat: toPositiveNumber(override.fat),
    };
  }

  return {
    calories: toPositiveNumber(meal.calories ?? meal.recipe?.calories),
    protein: toPositiveNumber(meal.protein ?? meal.recipe?.protein),
    carbs: toPositiveNumber(meal.carbs ?? meal.recipe?.carbs),
    fat: toPositiveNumber(meal.fat ?? meal.recipe?.fat),
  };
}

export function getMealNote(
  meal: Pick<MealPlanItem, "id" | "meal_plan_item_id">,
  noteOverrides?: Record<string, string>
): string {
  const mealKey = getMealPlanItemKey(meal);
  return (noteOverrides?.[mealKey] ?? "").trim();
}

function normalizeMeal(rawMeal: any, dayNumber: number): MealPlanItem {
  const recipe = rawMeal.recipe
    ? {
        id: String(rawMeal.recipe.id ?? rawMeal.recipe.recipe_id ?? rawMeal.recipe.title ?? crypto.randomUUID()),
        title: String(rawMeal.recipe.title ?? rawMeal.title ?? "Untitled meal"),
        source: rawMeal.recipe.source,
        source_url: rawMeal.recipe.source_url,
        image_url: pickImageUrl(rawMeal.recipe.image_url, rawMeal.recipe.imageUrl, rawMeal.recipe.image),
        cook_time: toNumber(rawMeal.recipe.cook_time),
        prep_time: toNumber(rawMeal.recipe.prep_time),
        calories: toNumber(rawMeal.recipe.calories),
        protein: toNumber(rawMeal.recipe.protein),
        carbs: toNumber(rawMeal.recipe.carbs),
        fat: toNumber(rawMeal.recipe.fat),
        servings: toNumber(rawMeal.recipe.servings),
        ingredients: asArrayString(rawMeal.recipe.ingredients),
        instructions: asArrayString(rawMeal.recipe.instructions),
      }
    : undefined;

  const mealType = String(rawMeal.meal_type ?? rawMeal.type ?? "dinner") as MealType;

  const origin = mealItemOrigin(rawMeal.origin);
  const wasFavourite = typeof rawMeal.was_favourite === "boolean" ? rawMeal.was_favourite : undefined;
  const resolvedRecipeId = rawMeal.recipe_id
    ? String(rawMeal.recipe_id)
    : recipe?.id
      ? String(recipe.id)
      : undefined;

  return {
    id: String(rawMeal.id ?? rawMeal.meal_plan_item_id ?? crypto.randomUUID()),
    meal_plan_item_id: rawMeal.meal_plan_item_id ? String(rawMeal.meal_plan_item_id) : undefined,
    recipe_id: resolvedRecipeId,
    day_number: toNumber(rawMeal.day_number) ?? dayNumber,
    meal_type: mealType,
    feedback: rawMeal.feedback ?? null,
    recipe,
    title: String(rawMeal.title ?? recipe?.title ?? "Untitled meal"),
    source: String(rawMeal.source ?? recipe?.source ?? ""),
    source_url: String(rawMeal.source_url ?? recipe?.source_url ?? ""),
    image_url: pickImageUrl(rawMeal.image_url, rawMeal.imageUrl, rawMeal.image, recipe?.image_url),
    ingredients: asArrayString(rawMeal.ingredients).length
      ? asArrayString(rawMeal.ingredients)
      : recipe?.ingredients,
    instructions: asArrayString(rawMeal.instructions).length
      ? asArrayString(rawMeal.instructions)
      : recipe?.instructions,
    cook_time: toNumber(rawMeal.cook_time) ?? recipe?.cook_time,
    calories: toNumber(rawMeal.calories) ?? recipe?.calories,
    protein: toNumber(rawMeal.protein) ?? recipe?.protein,
    carbs: toNumber(rawMeal.carbs) ?? recipe?.carbs,
    fat: toNumber(rawMeal.fat) ?? recipe?.fat,
    servings: toNumber(rawMeal.servings) ?? recipe?.servings,
    ...(origin ? { origin } : {}),
    ...(typeof wasFavourite === "boolean" ? { was_favourite: wasFavourite } : {}),
  };
}

function normalizePlanResponse(raw: any): MealPlanResult {
  const rawPlan = Array.isArray(raw?.plan) ? raw.plan : [];

  const plan = rawPlan.map((rawDay: any, index: number) => {
    const dayNumber = toNumber(rawDay.day_number) ?? index + 1;
    const rawMeals = Array.isArray(rawDay.meals) ? rawDay.meals : [];

    return {
      day_number: dayNumber,
      label: rawDay.label ? String(rawDay.label) : `Day ${dayNumber}`,
      calories: toNumber(rawDay.calories),
      protein: toNumber(rawDay.protein),
      meals: sortMealsByType(rawMeals.map((meal: any) => normalizeMeal(meal, dayNumber))),
    } satisfies MealPlanDay;
  }).sort((a: MealPlanDay, b: MealPlanDay) => a.day_number - b.day_number);

  const dailySummary = Array.isArray(raw?.daily_summary)
    ? raw.daily_summary.map((s: any) => ({
        day_number: toNumber(s.day_number) ?? 0,
        calories: toNumber(s.calories),
        protein: toNumber(s.protein),
      }))
    : undefined;

  const shoppingList = raw?.shopping_list && typeof raw.shopping_list === "object"
    ? (Object.entries(raw.shopping_list).reduce<ShoppingList>((acc, [key, value]) => {
        acc[key] = asArrayString(value);
        return acc;
      }, {}))
    : {};

  return {
    meal_plan_id: String(raw?.meal_plan_id ?? ""),
    generation_id: typeof raw?.generation_id === "string" && raw.generation_id ? String(raw.generation_id) : undefined,
    idempotent_replay: typeof raw?.idempotent_replay === "boolean" ? raw.idempotent_replay : undefined,
    reused_recipe_ids: asArrayString(raw?.reused_recipe_ids),
    favourite_recipe_ids_used: asArrayString(raw?.favourite_recipe_ids_used),
    plan,
    daily_summary: dailySummary,
    shopping_list: shoppingList,
    warnings: normalizeWarnings(raw?.warnings),
    shopping_overlap_notes: raw?.shopping_overlap_notes ? String(raw.shopping_overlap_notes) : undefined,
    stats: computeMealPlanStats(plan),
    macroOverrides: {},
    noteOverrides: {},
  };
}

export function normalizeShoppingList(rawShoppingList: unknown): ShoppingList {
  if (!rawShoppingList || typeof rawShoppingList !== "object") {
    return {};
  }

  return Object.entries(rawShoppingList as Record<string, unknown>).reduce<ShoppingList>((acc, [key, value]) => {
    acc[key] = asShopItemStrings(value);
    return acc;
  }, {});
}

export async function generateMealPlan(payload: GenerateMealPlanPayload): Promise<MealPlanResult> {
  const raw = await postJson<any>(import.meta.env.VITE_MEALCRAFT_GENERATE_WEBHOOK, payload, GENERATE_TIMEOUT_MS);
  return normalizePlanResponse(raw);
}

export async function swapMeal(payload: SwapMealPayload): Promise<SwapMealResult> {
  const raw = await postJson<any>(import.meta.env.VITE_MEALCRAFT_SWAP_WEBHOOK, payload, SWAP_TIMEOUT_MS);

  return {
    meal_plan_id: String(raw?.meal_plan_id ?? ""),
    swapped: {
      meal_plan_item_id: String(raw?.swapped?.meal_plan_item_id ?? ""),
      new_recipe_id: String(raw?.swapped?.new_recipe_id ?? ""),
      new_title: String(raw?.swapped?.new_title ?? ""),
      reasoning: String(raw?.swapped?.reasoning ?? ""),
    },
    shopping_list: normalizeShoppingList(raw?.shopping_list),
  };
}
