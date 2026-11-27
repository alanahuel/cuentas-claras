import { useLedger } from "@/app/ledger";
import { AccountInformation, ActivityHistory, InstallApp } from "@/features/account/Information";

export default function InformationPage() {
  const { user } = useLedger();
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AccountInformation user={user} />
      <InstallApp />
      <ActivityHistory />
    </div>
  );
}
