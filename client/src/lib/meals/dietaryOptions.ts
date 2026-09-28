/**
 * Dietary vocabulary types + helpers.
 *
 * The vocabulary itself lives in the PocketBase `blckbx_dietary_tags` collection so
 * it can grow without a schema change or a deploy — see `useDietaryTags`. The list
 * below is only a fallback for when that collection is unreachable or empty, so the
 * pane can never render an empty preferences UI.
 */

export type DietaryGroup = "hard_constraint" | "ingredient_exclusion" | "preference";

export interface DietaryTag {
  id: string;
  key: string;
  label: string;
  group: DietaryGroup;
  sortOrder: number;
}

export const DIETARY_GROUPS: { group: DietaryGroup; heading: string }[] = [
  { group: "hard_constraint", heading: "Hard dietary constraints" },
  { group: "ingredient_exclusion", heading: "Ingredient exclusions" },
  { group: "preference", heading: "Other preferences" },
];

/** Mirrors the seeded rows of `blckbx_dietary_tags`. Keep in step with the collection. */
export const FALLBACK_DIETARY_TAGS: DietaryTag[] = [
  { id: "fallback:vegetarian", key: "vegetarian", label: "Vegetarian", group: "hard_constraint", sortOrder: 1 },
  { id: "fallback:vegan", key: "vegan", label: "Vegan", group: "hard_constraint", sortOrder: 2 },
  { id: "fallback:gluten_free", key: "gluten_free", label: "Gluten Free", group: "hard_constraint", sortOrder: 3 },
  { id: "fallback:halal", key: "halal", label: "Halal", group: "hard_constraint", sortOrder: 4 },
  { id: "fallback:nut_free", key: "nut_free", label: "Nut Free", group: "ingredient_exclusion", sortOrder: 5 },
  { id: "fallback:dairy_free", key: "dairy_free", label: "Dairy Free", group: "ingredient_exclusion", sortOrder: 6 },
  { id: "fallback:low_carb", key: "low_carb", label: "Low Carb", group: "preference", sortOrder: 7 },
  { id: "fallback:high_protein", key: "high_protein", label: "High Protein", group: "preference", sortOrder: 8 },
  { id: "fallback:keto", key: "keto", label: "Keto", group: "preference", sortOrder: 9 },
  { id: "fallback:paleo", key: "paleo", label: "Paleo", group: "preference", sortOrder: 10 },
  { id: "fallback:low_calories", key: "low_calories", label: "Low Calories", group: "preference", sortOrder: 11 },
];

export const DIETARY_GROUPS_SET = new Set<DietaryGroup>(DIETARY_GROUPS.map((entry) => entry.group));

/**
 * Unknown groups degrade to `preference` on purpose. Constraints and exclusions
 * change what gets filtered, so a mis-typed group must never silently become one;
 * `preference` is the group that only guides the brief.
 */
export function toDietaryGroup(value: unknown): DietaryGroup {
  return DIETARY_GROUPS_SET.has(value as DietaryGroup) ? (value as DietaryGroup) : "preference";
}

/** "Low Calories" -> "low_calories" — the key shape the generation workflow matches on. */
export function slugifyLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** "low_calories" -> "Low Calories", for values that have no tag to label them. */
export function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function toChipOptions(tags: DietaryTag[]): { label: string; value: string }[] {
  return tags.map((tag) => ({ label: tag.label, value: tag.key }));
}
