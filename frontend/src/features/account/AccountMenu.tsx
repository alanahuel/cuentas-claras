import { useNavigate } from "react-router";
import { ChevronDown, Info, LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { paths } from "@/app/routes";
import type { Account } from "@/app/ledger";

export default function AccountMenu({ user, onLogout }: { user: Account; onLogout: () => void }) {
  const go = useNavigate();
  return (
    // Non-modal: the modal variant injects a scroll-lock <style> that the CSP blocks.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 gap-2 rounded-full px-1.5 sm:h-10 sm:pr-3" aria-label="Opciones de mi cuenta">
          <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">{user.name}</span>
          <ChevronDown className="hidden text-muted-foreground sm:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuLabel className="px-2 py-1.5">
          <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11 gap-2.5 px-2.5 text-[0.95rem]" onSelect={() => go(paths.account)}>
          <UserRound aria-hidden="true" /> Editar perfil
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2.5 px-2.5 text-[0.95rem]" onSelect={() => go(paths.information)}>
          <Info aria-hidden="true" /> Información
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" className="min-h-11 gap-2.5 px-2.5 text-[0.95rem]" onSelect={onLogout}>
          <LogOut aria-hidden="true" /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
