// Browser-side data access. Everything goes through the signed-in Supabase client, so
// row-level security limits every read and write to the current user's own rows.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { countCompleted, parseRuleStates, type Review, type RuleStates } from "@/lib/discipline";

type ReviewRow = Tables<"daily_reviews">;
export type Profile = Tables<"profiles">;

function toReview(row: ReviewRow): Review {
  const states = parseRuleStates(row.completed_rules);
  return {
    id: row.id,
    date: row.review_date,
    states,
    completed: countCompleted(states),
    percentage: row.completion_percentage,
    reflectionWell: row.reflection_well,
    reflectionImprovement: row.reflection_improvement,
    reflectionGratitude: row.reflection_gratitude,
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
  };
}

const PAGE = 1000;

async function fetchAllReviews(): Promise<Review[]> {
  const rows: ReviewRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("daily_reviews")
      .select("*")
      .order("review_date", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows.map(toReview);
}

export const reviewsQueryOptions = queryOptions({
  queryKey: ["reviews"],
  queryFn: fetchAllReviews,
  staleTime: 30_000,
});

export const profileQueryOptions = queryOptions({
  queryKey: ["profile"],
  queryFn: async (): Promise<Profile> => {
    const { data, error } = await supabase.from("profiles").select("*").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Your profile could not be found.");
    return data;
  },
  staleTime: 30_000,
});

export interface ReviewInput {
  userId: string;
  date: string;
  states: RuleStates;
  reflectionWell: string;
  reflectionImprovement: string;
  reflectionGratitude: string;
}

/** Creates the day's review, or updates it when one already exists for that date. */
export async function saveReview(input: ReviewInput): Promise<Review> {
  const { data, error } = await supabase
    .from("daily_reviews")
    .upsert(
      {
        user_id: input.userId,
        review_date: input.date,
        completed_rules: input.states,
        reflection_well: input.reflectionWell.trim(),
        reflection_improvement: input.reflectionImprovement.trim(),
        reflection_gratitude: input.reflectionGratitude.trim(),
      },
      { onConflict: "user_id,review_date" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return toReview(data);
}

export type ProfileUpdate = Partial<
  Pick<Profile, "full_name" | "theme" | "reminder_enabled" | "reminder_time">
>;

export async function updateProfile(userId: string, changes: ProfileUpdate): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .update(changes)
    .eq("id", userId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}
