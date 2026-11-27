import React from "react";
import { useLedger } from "../app/ledger";
import AccountInformation from "../features/account/AccountInformation";
import ActivityHistory from "../features/account/ActivityHistory";
import InstallApp from "../features/account/InstallApp";

export default function InformationPage() {
  const { user } = useLedger();
  return (
    <>
      <AccountInformation user={user} />
      <ActivityHistory />
      <InstallApp />
    </>
  );
}
