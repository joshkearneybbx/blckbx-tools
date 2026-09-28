import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RecordModel } from "pocketbase";
import { pb } from "@/lib/pocketbase";
import {
  FALLBACK_DIETARY_TAGS,
  slugifyLabel,
  toDietaryGroup,
  type DietaryGroup,
  type DietaryTag,
} from "@/lib/meals/dietaryOptions";

/**
 * The dietary vocabulary lives in PocketBase data rather than a select-field enum,
 * so a new preference is a row insert — no schema change, no deploy, and the client
 * can read it (collection *records* can be public; collection *schema* needs superuser).
 */
export const DIETARY_TAGS_COLLECTION = "blckbx_dietary_tags";
export const DIETARY_TAGS_QUERY_KEY = ["mealcraft-dietary-tags"];

function mapTag(record: RecordModel): DietaryTag {
  const key = String(record.key ?? "").trim();
  return {
    id: String(record.id),
    key,
    label: String(record.label ?? "").trim() || key,
    group: toDietaryGroup(record.group),
    sortOrder: Number(record.sort_order ?? 0),
  };
}

export function useDietaryTags() {
  const query = useQuery<DietaryTag[]>({
    queryKey: DIETARY_TAGS_QUERY_KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const records = await pb.collection(DIETARY_TAGS_COLLECTION).getFullList({
        filter: "active = true",
        sort: "sort_order,label",
        fields: "id,key,label,group,sort_order",
      });
      // A row without a key would be unmatchable by the workflow, so drop it.
      return records.map(mapTag).filter((tag) => tag.key.length > 0);
    },
  });

  const tags = query.data && query.data.length > 0 ? query.data : FALLBACK_DIETARY_TAGS;

  const tagsByGroup = useMemo(() => {
    const grouped: Record<DietaryGroup, DietaryTag[]> = {
      hard_constraint: [],
      ingredient_exclusion: [],
      preference: [],
    };
    for (const tag of tags) grouped[tag.group].push(tag);
    return grouped;
  }, [tags]);

  return {
    tags,
    tagsByGroup,
    /** True when the collection could not be read, so the built-in list is showing. */
    isFallback: tags === FALLBACK_DIETARY_TAGS,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export interface CreateDietaryTagInput {
  label: string;
  group: DietaryGroup;
  sortOrder: number;
}

/** Adds a tag to the vocabulary. Requires the collection's Create rule to allow it. */
export function useCreateDietaryTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ label, group, sortOrder }: CreateDietaryTagInput) => {
      const record = await pb.collection(DIETARY_TAGS_COLLECTION).create({
        // `key` is required and unique — it is what the generation workflow matches on.
        key: slugifyLabel(label),
        label: label.trim(),
        group,
        sort_order: sortOrder,
        active: true,
      });
      return mapTag(record);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DIETARY_TAGS_QUERY_KEY });
    },
  });
}
