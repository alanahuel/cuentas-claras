import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle, type LucideIcon } from "lucide-react";
export function Button({ children, icon: Icon, iconEnd: IconEnd, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; iconEnd?: LucideIcon }) {
  return (
    <button className={"button " + className} {...props}>
      {Icon && <Icon size={18} aria-hidden="true" className={Icon === LoaderCircle ? "spin" : undefined} />}
      {children}
      {IconEnd && <IconEnd size={17} aria-hidden="true" />}
    </button>
  );
}
export function Field({ label, children, hint }: {label: string; children: ReactNode; hint?: string}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function ErrorBox({ message }: {message: string}) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null;
}
