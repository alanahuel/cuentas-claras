import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { paths } from "../../app/routes";
import { Settings, ChevronDown, Info, LogOut } from "lucide-react";

export default function AccountMenu({ user, onLogout }) {
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const navigate = (page) => {
    setOpen(false);
    go(page);
    trigger.current?.focus();
  };
  return (
    <div
      className="account-menu"
      ref={container}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        className="account-trigger"
        ref={trigger}
        aria-label="Opciones de mi cuenta"
        aria-expanded={open}
        aria-controls="account-options"
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {user.name.slice(0, 1)}
        </span>
        <span className="account-name">{user.name}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="account-dropdown"
          id="account-options"
          role="group"
          aria-label="Opciones de mi cuenta"
        >
          <div className="account-identity">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button onClick={() => navigate(paths.account)}>
            <Settings size={18} />
            Editar perfil
          </button>
          <button onClick={() => navigate(paths.information)}>
            <Info size={18} />
            Información
          </button>
          <div className="account-divider" />
          <button
            className="danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
