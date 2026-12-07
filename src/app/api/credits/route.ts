import { requireOwner } from "@/lib/auth";
import { falBalance } from "@/lib/fal";
import { jsonError } from "@/lib/guest";
import { db } from "@/lib/supabase";
import type { CreditsInfo } from "@/lib/types";

/**
 * GET /api/credits: fal credit balance (when the key can read billing) and
 * this owner's total generation spend.
 */
export async function GET() {
  try {
    const owner = await requireOwner();
    const [balance, spend] = await Promise.all([falBalance(), db().spendSummary(owner)]);
    const body: CreditsInfo = {
      balance: balance.ok ? { amount: balance.amount, currency: balance.currency } : null,
      balanceNote: balance.ok ? null : balance.note,
      spent: spend.spent,
      runs: spend.runs,
    };
    return Response.json(body);
  } catch (err) {
    return jsonError(err);
  }
}
