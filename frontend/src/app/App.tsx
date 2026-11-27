import { Navigate, Route, Routes } from "react-router";
import { LoaderCircle } from "lucide-react";
import Login from "../auth/Login";
import { useSession } from "../auth/useSession";
import { LedgerProvider } from "./ledger";
import AppShell from "./AppShell";
import { paths } from "./routes";
import HomePage from "../pages/HomePage";
import InvoicesPage from "../pages/InvoicesPage";
import PendingPage from "../pages/PendingPage";
import TaxPage from "../pages/TaxPage";
import AccountPage from "../pages/AccountPage";
import InformationPage from "../pages/InformationPage";

export default function App() {
  const { user, setUser, loading, signIn, signOut, endSession } = useSession({});
  if (loading)
    return (
      <div className="loading" role="status">
        <LoaderCircle className="spin" aria-hidden="true" /> Abriendo tu espacio…
      </div>
    );
  if (!user) return <Login onLogin={signIn} online={navigator.onLine} />;
  const account = user;
  // Errors propagate to the shell, which shows them without leaving the app.
  const logout = () => signOut(account.id);
  return (
    // Remount all signed-in state when the account changes.
    <LedgerProvider key={account.id} user={account} setUser={setUser} endSession={endSession}>
      <Routes>
        <Route element={<AppShell onLogout={logout} />}>
          <Route index element={<HomePage />} />
          <Route path={paths.invoices} element={<InvoicesPage />} />
          <Route path={paths.pending} element={<PendingPage />} />
          <Route path={paths.tax} element={<TaxPage />} />
          <Route path={paths.account} element={<AccountPage />} />
          <Route path={paths.information} element={<InformationPage />} />
          <Route path="*" element={<Navigate to={paths.home} replace />} />
        </Route>
      </Routes>
    </LedgerProvider>
  );
}
