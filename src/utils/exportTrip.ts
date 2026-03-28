// src/utils/exportTrip.ts
// Uses only React Native's built-in Share API — no react-native-fs needed.
// On iOS the share sheet lets users save to Files, Mail, Notes, etc.
// On Android they can share to Drive, Gmail, WhatsApp, etc.

import { Share } from 'react-native';
import type { ExpenseItem } from '../types/expense';

export interface ExportOptions {
  tripName: string;
  expenses: ExpenseItem[];
  budget: number;
  currency: string;
  budgetSources?: Array<{ label: string; amount: number; addedAt: string }>;
}

// Escape a CSV field (wrap in quotes if it contains commas, quotes or newlines)
function csvField(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCSV({
  tripName,
  expenses,
  budget,
  currency,
  budgetSources = [],
}: ExportOptions): string {
  const lines: string[] = [];

  // ── Trip summary header ──────────────────────────────────────────────────
  lines.push(`Trip Name,${csvField(tripName)}`);
  lines.push(`Currency,${csvField(currency)}`);
  lines.push(`Total Budget,${budget.toFixed(2)}`);
  lines.push(`Total Spent,${expenses.reduce((s, e) => s + e.amount, 0).toFixed(2)}`);
  lines.push(`Expense Count,${expenses.length}`);
  lines.push(`Exported On,${new Date().toLocaleString()}`);
  lines.push('');

  // ── Budget sources (if any) ──────────────────────────────────────────────
  if (budgetSources.length > 0) {
    lines.push('BUDGET SOURCES');
    lines.push('Date,Label,Amount');
    budgetSources.forEach((s) => {
      lines.push(
        [
          csvField(new Date(s.addedAt).toLocaleDateString()),
          csvField(s.label),
          s.amount.toFixed(2),
        ].join(','),
      );
    });
    lines.push('');
  }

  // ── Expense rows ─────────────────────────────────────────────────────────
  lines.push('EXPENSES');
  lines.push('Date,Time,Amount,Category,Note,Location');

  const sorted = [...expenses].sort((a, b) => {
    const tA = a.date ? new Date(a.date).getTime() : new Date(a.createdAt).getTime();
    const tB = b.date ? new Date(b.date).getTime() : new Date(b.createdAt).getTime();
    return tA - tB;
  });

  sorted.forEach((e) => {
    const dt = new Date(e.date ?? e.createdAt);
    lines.push(
      [
        csvField(dt.toLocaleDateString()),
        csvField(dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
        e.amount.toFixed(2),
        csvField(e.category),
        csvField(e.note),
        csvField(e.locationLabel ?? 'Unknown'),
      ].join(','),
    );
  });

  // ── Category totals summary ──────────────────────────────────────────────
  lines.push('');
  lines.push('CATEGORY TOTALS');
  lines.push('Category,Total');
  const catMap: Record<string, number> = {};
  expenses.forEach((e) => {
    catMap[e.category] = (catMap[e.category] ?? 0) + e.amount;
  });
  Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, total]) => {
      lines.push(`${csvField(cat)},${total.toFixed(2)}`);
    });

  return lines.join('\n');
}

export async function exportTripToCSV(options: ExportOptions): Promise<void> {
  const csv = buildCSV(options);
  const title = `${options.tripName} Expenses`;

  await Share.share({
    title,
    // `message` is used on Android; on iOS `message` appears as body text
    // in the share sheet so the user can paste it into a file if needed.
    message: csv,
  });
}