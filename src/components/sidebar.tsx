"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  IconDashboard,
  IconLogout,
  IconPanelLeft,
  IconTicket,
  IconZap,
} from "./icons";

const links = [
  { href: "/admin", label: "Engine Overview", icon: IconDashboard },
  { href: "/admin/vouchers", label: "Program Voucher", icon: IconTicket },
  { href: "/admin/redeem", label: "Test Redeem", icon: IconZap },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export function Sidebar({ collapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // tetap arahkan ke halaman login
    } finally {
      router.replace("/login");
      router.refresh();
      setLoggingOut(false);
    }
  }

  return (
    <aside className={`sidebar${collapsed ? " collapsed" : ""}`}>
      <div className="brand">
        <div className="brand-mark">
          <IconTicket size={17} />
        </div>
        {!collapsed && (
          <div className="brand-name">
            Voucher Engine
            <small>BBM Core Control</small>
          </div>
        )}
        {onToggle && (
          <button
            type="button"
            className="sidebar-toggle"
            onClick={onToggle}
            aria-label={collapsed ? "Buka sidebar" : "Tutup sidebar"}
            title={collapsed ? "Buka sidebar" : "Tutup sidebar"}
          >
            <IconPanelLeft size={16} />
          </button>
        )}
      </div>

      <nav className="nav">
        {!collapsed && <div className="nav-section">ENGINE</div>}
        {links.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={active ? "active" : ""}
              title={collapsed ? label : undefined}
              aria-label={label}
            >
              <Icon size={17} />
              <span className="nav-label">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        {!collapsed && (
          <div className="engine-node-card">
            <div className="engine-node-row">
              <span className="pulse-dot" />
              <span className="engine-node-title">Core Engine</span>
              <span className="engine-node-badge">WAL</span>
            </div>
            <div className="engine-node-meta">SQLite Local · Asia/Jakarta</div>
          </div>
        )}

        <div className="side-user">
          {!collapsed && (
            <>
              <div className="avatar">A</div>
              <span>Admin</span>
            </>
          )}
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            aria-label="Keluar"
            title="Keluar"
          >
            <IconLogout size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
