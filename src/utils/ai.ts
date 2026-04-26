import type { AiSuggestion, ExpenseItem } from "@/types/expense";
import { TripIntelligence } from "@/utils/trip-intelligence";

// Replace with your Railway URL
const BACKEND_URL = "https://api-pk4mwk6yna-uc.a.run.app";

export async function generateTripInsights(params: {
  budget: number;
  totalSpent: number;
  locationLabel: string;
  country: string;
  visitPurpose: string;
  tripDays: number;
  tripStartDate: string;
  spendingMode: "save" | "balanced" | "enjoy";
  tripIntel: TripIntelligence;
  expenses: ExpenseItem[];
}): Promise<AiSuggestion[]> {
  try {
    console.log("[AI] Sending trip insights request with params:", params);
    const response = await fetch(`${BACKEND_URL}/insights`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      console.error("[AI] Backend error:", response.status, await response.text());
      return getFallbackSuggestions();
    }

    const data = await response.json();
    return data.suggestions;

  } catch (error) {
    console.error("[AI] Request failed:", error instanceof Error ? error.message : String(error));
    return getFallbackSuggestions();
  }
}

function getFallbackSuggestions(): AiSuggestion[] {
  return [
    {
      id: "fallback-1",
      title: "Reduce food spending",
      description:
        "Try local cafeterias or supermarkets for cheaper meals instead of restaurants.",
      priority: "save_now",
    },
    {
      id: "fallback-2",
      title: "Use public transport",
      description:
        "Metro or bus passes are usually much cheaper than taxis or ride-sharing.",
      priority: "good_option",
    },
    {
      id: "fallback-3",
      title: "Balance paid and free activities",
      description:
        "Mix free attractions with occasional paid experiences to stay within budget.",
      priority: "watch",
    },
  ];
}

export async function sendChatMessage(params: {
  messages: { role: string; content: string }[];
  budget: number;
  totalSpent: number;
  currency: string;
  expenses: any[];
  settings: any;
  tripIntel: TripIntelligence;
}): Promise<string> {
  try {
    const response = await fetch(`${BACKEND_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      console.error("[AI Chat] Backend error:", response.status);
      return "Network error. Please try again later.";
    }

    const data = await response.json();
    return data.reply;
  } catch (error) {
    console.error("[AI Chat] Request failed:", error);
    return "Network error. Please check your connection.";
  }
}