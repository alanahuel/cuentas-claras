import { useLedger } from "@/app/ledger";
import Tax from "@/features/tax/Tax";

export default function TaxPage() {
  const { periodSummary, user, period, reload } = useLedger();
  if (!periodSummary) return null;
  // Remount per period so the adjustment fields start from that period's saved values.
  return <Tax key={`${period.year}-${period.quarter}`} summary={periodSummary} user={user} year={period.year} quarter={period.quarter} reload={reload} />;
}
