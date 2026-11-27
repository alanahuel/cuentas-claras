import React from "react";
import { useNavigate } from "react-router";
import { useLedger } from "../app/ledger";
import { paths } from "../app/routes";
import Tax from "../features/tax/Tax";

export default function TaxPage() {
  const go = useNavigate();
  const { periodSummary, user, period, reload } = useLedger();
  if (!periodSummary) return null;
  return <Tax summary={periodSummary} user={user} year={period.year} quarter={period.quarter} reload={reload} onSettings={() => go(paths.account)} />;
}
