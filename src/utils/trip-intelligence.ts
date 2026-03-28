import type { ExpenseItem } from "@/types/expense"

export interface TripIntelligence {
  daysPassed: number
  daysRemaining: number
  totalDays: number

  spent: number
  remaining: number

  idealDailyBudget: number
  actualDailySpend: number

  burnRate: number
  riskLevel: "safe" | "warning" | "danger"
}

export function calculateTripIntelligence(params: {
  budget: number
  tripDays: number
  tripStartDate: string
  expenses: ExpenseItem[]
  spendingMode?: "save" | "balanced" | "enjoy"
}): TripIntelligence {

  console.log("[Trip Intelligence] Calculating with params:", params)
  const now = new Date()
  const startDate = params.tripStartDate
    ? new Date(params.tripStartDate)
    : now

  const MS_PER_DAY = 1000 * 60 * 60 * 24

  const daysPassed = Math.max(
    1,
    Math.floor((now.getTime() - startDate.getTime()) / MS_PER_DAY) + 1
  )

  const totalDays = Math.max(params.tripDays, 1)

  const daysRemaining = Math.max(totalDays - daysPassed, 0)

  const spent = params.expenses.reduce(
    (sum, e) => sum + e.amount,
    0
  )

  const remaining = Math.max(params.budget - spent, 0)

  const idealDailyBudget = params.budget / totalDays

  const actualDailySpend = spent / daysPassed

  const burnRate =
    idealDailyBudget === 0
      ? 0
      : actualDailySpend / idealDailyBudget

  let riskLevel: TripIntelligence["riskLevel"] = "safe"

  if (burnRate > 1.3) riskLevel = "danger"
  else if (burnRate > 1.1) riskLevel = "warning"

  return {
    daysPassed,
    daysRemaining,
    totalDays,
    spent,
    remaining,
    idealDailyBudget,
    actualDailySpend,
    burnRate,
    riskLevel
  }
}