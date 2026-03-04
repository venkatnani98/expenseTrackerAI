import { z } from "zod";
import { generateObject } from "@rork-ai/toolkit-sdk";

import type { AiSuggestion, ExpenseItem } from "@/types/expense";

// Initialize with OpenAI API key
const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

const suggestionSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      priority: z.enum(["save_now", "good_option", "watch"]),
    }),
  ),
});

export async function generateSavingsSuggestions(params: {
  budget: number;
  totalSpent: number;
  locationLabel: string;
  expenses: ExpenseItem[];
}): Promise<AiSuggestion[]> {
  if (!OPENAI_API_KEY) {
    console.log("[AI] OpenAI API key not configured");
    return getFallbackSuggestions();
  }

  try {
    const topExpenses = params.expenses.slice(0, 15).map((expense) => ({
      amount: expense.amount,
      category: expense.category,
      note: expense.note,
      locationLabel: expense.locationLabel,
    }));

    const response = await generateObject({
      messages: [
        {
          role: "user",
          content: `You are a travel budget assistant. Use this data: ${JSON.stringify({
            budget: params.budget,
            totalSpent: params.totalSpent,
            locationLabel: params.locationLabel,
            topExpenses,
          })}. Return exactly 3 short suggestions to save money on food, activity, or transport near this location.`,
        },
      ],
      schema: suggestionSchema,
    });

    return response.suggestions.map((item, index) => ({
      id: `${Date.now()}-${index}`,
      title: item.title,
      description: item.description,
      priority: item.priority,
    }));
  } catch (error) {
    console.log("[AI] suggestion generation failed", error);
    return getFallbackSuggestions();
  }
}

function getFallbackSuggestions(): AiSuggestion[] {
  return [
      {
        id: "fallback-1",
        title: "Watch food spending",
        description: "Choose local markets for breakfast and lunch to cut daily food costs.",
        priority: "save_now",
      },
      {
        id: "fallback-2",
        title: "Use public transport pass",
        description: "A daily or weekly transit pass often costs less than multiple single rides.",
        priority: "good_option",
      },
      {
        id: "fallback-3",
        title: "Bundle activities",
        description: "Pick free city walks and one paid highlight activity to balance your budget.",
        priority: "watch",
      },
    ];
}
