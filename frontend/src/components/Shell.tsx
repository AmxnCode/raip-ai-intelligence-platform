"use client";

import { useAuth } from "@/lib/auth";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, MessageSquare, Upload, Microscope, Megaphone,
  BarChart3, Briefcase, MessagesSquare, FileText, CheckCircle2, LogOut,
} from "lucide-react";

const navItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Query", href: "/query", icon: MessageSquare },
  { name: "Data Upload", href: "/upload", icon: Upload },
  { name: "R&D Intel", href: "/departments/rd", icon: Microscope },
  { name: "Marketing", href: "/departments/marketing", icon: Megaphone },
  { name: "Sales", href: "/departments/sales", icon: BarChart3 },
  { name: "Executive", href: "/departments/executive", icon: Briefcase },
  { name: "Social Listening", href: "/departments/social", icon: MessagesSquare },
  { name: "Prompts", href: "/prompts", icon: FileText },
  { name: "Evaluation", href: "/evaluation", icon: CheckCircle2 },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-page">
      <aside className="w-64 border-r border-border-hairline p-4 flex flex-col">
        <div className="mb-8 px-2 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-brand flex items-center justify-center text-black font-bold text-sm">
            R
          </div>
          <div>
            <h1 className="text-base font-bold text-ink-primary tracking-tight leading-none">RAIP</h1>
            <p className="text-[11px] text-ink-muted mt-0.5">AI Intelligence</p>
          </div>
        </div>
        <nav className="space-y-0.5 flex-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <a
                key={item.name}
                href={item.href}
                className={`relative flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors ${
                  active
                    ? "bg-surface2 text-ink-primary font-medium"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-surface"
                }`}
              >
                {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-brand" />}
                <Icon size={16} strokeWidth={2} className={active ? "text-brand" : "text-ink-muted"} />
                {item.name}
              </a>
            );
          })}
        </nav>
        <div className="border-t border-border-hairline pt-4 mt-4">
          <p className="text-xs text-ink-muted truncate px-1">{user?.email}</p>
          <button
            onClick={() => { logout(); window.location.href = "/login"; }}
            className="flex items-center gap-1.5 text-xs text-status-critical hover:opacity-80 mt-2 px-1"
          >
            <LogOut size={13} /> Logout
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8 overflow-auto bg-page">{children}</main>
    </div>
  );
}
