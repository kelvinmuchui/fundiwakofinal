"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BriefcaseBusiness,
  CircleDollarSign,
  FileText,
  Hammer,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Search,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { isWorkspaceDestination } from "./workspaceRoutes";

type DashboardRole = "client" | "fundi";

type WorkspaceLink = {
  label: string;
  href: string;
  icon: LucideIcon;
  group: string;
};

const linksByRole: Record<DashboardRole, WorkspaceLink[]> = {
  client: [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Discover" },
    { label: "Find a fundi", href: "/search", icon: Search, group: "Discover" },
    { label: "My bookings", href: "/dashboard#bookings", icon: BriefcaseBusiness, group: "My activity" },
    { label: "Messages", href: "/messages", icon: Mail, group: "My activity" },
    { label: "My jobs", href: "/jobs", icon: Hammer, group: "My activity" },
    { label: "Payments", href: "/payments", icon: CircleDollarSign, group: "Payments" },
    { label: "Contracts", href: "/contracts", icon: FileText, group: "Payments" },
    { label: "My profile", href: "/profile", icon: UserRound, group: "Account" },
  ],
  fundi: [
    { label: "Overview", href: "/fundi/dashboard", icon: LayoutDashboard, group: "Workspace" },
    { label: "Bookings", href: "/fundi/dashboard#bookings", icon: BriefcaseBusiness, group: "Workspace" },
    { label: "Messages", href: "/messages", icon: Mail, group: "Workspace" },
    { label: "Portfolio", href: "/fundi/dashboard#portfolio", icon: FileText, group: "Business" },
    { label: "Certificates", href: "/fundi/dashboard#certificates", icon: ShieldCheck, group: "Business" },
    { label: "Payments", href: "/payments", icon: CircleDollarSign, group: "Business" },
    { label: "Find work", href: "/jobs", icon: Hammer, group: "Opportunities" },
    { label: "Internships", href: "/internship", icon: BriefcaseBusiness, group: "Opportunities" },
    { label: "My profile", href: "/fundi/profile", icon: UserRound, group: "Account" },
    { label: "Settings", href: "/profile", icon: UserRound, group: "Account" },
    { label: "Help & support", href: "/faq", icon: Bell, group: "Account" },
  ],
};

const groupsByRole: Record<DashboardRole, string[]> = {
  client: ["Discover", "My activity", "Payments", "Account"],
  fundi: ["Workspace", "Business", "Opportunities", "Account"],
};

export default function WorkspaceRouteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const [mobileNavPath, setMobileNavPath] = useState<string | null>(null);
  const mobileNavOpen = mobileNavPath === pathname;

  if (!isWorkspaceDestination(pathname, role) || (role !== "client" && role !== "fundi")) return children;

  const dashboardRole: DashboardRole = role;
  const homeHref = dashboardRole === "fundi" ? "/fundi/dashboard" : "/dashboard";
  const links = linksByRole[dashboardRole];
  const groups = groupsByRole[dashboardRole];

  return (
    <div className="workspace-route-shell flex min-h-screen bg-neutral-50 text-secondary-900">
      {mobileNavOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-secondary-950/60 lg:hidden"
          onClick={() => setMobileNavPath(null)}
          aria-label="Close dashboard navigation"
        />
      )}
      <aside className={`${mobileNavOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex h-dvh w-72 flex-col overflow-hidden bg-secondary-950 px-4 py-5 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:translate-x-0`}>
        <Link href={homeHref} className="mb-8 flex items-center gap-3 px-2">
          <span className="gradient-primary flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/20"><Hammer size={22} /></span>
          <span className="font-heading text-xl font-extrabold tracking-tight">Fundi<span className="text-primary-400">Wako</span><span className="mt-0.5 block text-[10px] font-medium tracking-[0.18em] text-white/55">CONNECT · WORK · GROW</span></span>
        </Link>
        <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Your workspace</p>
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
          {groups.map((group) => (
            <div key={group}>
              <p className="px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">{group}</p>
              <div className="space-y-1">
                {links.filter((item) => item.group === group).map(({ label, href, icon: Icon }) => {
                  const destination = href.split("#")[0];
                  const isActive = pathname === destination || pathname.startsWith(`${destination}/`);
                  return (
                    <Link
                      key={label}
                      href={href}
                      onClick={() => setMobileNavPath(null)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? "bg-primary-600 text-white shadow-md shadow-black/20" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
                    >
                      <Icon size={18} />
                      <span className="flex-1">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto shrink-0">
          <div className="mb-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-primary-400"><ShieldCheck size={17} /><span className="text-xs font-bold">{dashboardRole === "fundi" ? "Grow your business" : "Payments protected"}</span></div>
            <p className="mt-2 text-xs leading-5 text-white/60">{dashboardRole === "fundi" ? "Manage your work, profile, and client bookings from one place." : "Track bookings and manage secure payments from one place."}</p>
            <Link href={dashboardRole === "fundi" ? "/fundi/profile" : "/payments"} className="mt-3 inline-flex text-xs font-bold text-white hover:text-primary-400">{dashboardRole === "fundi" ? "Update profile" : "View payments"} →</Link>
          </div>
          <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex h-14 items-center border-b border-neutral-200 bg-white px-4 lg:hidden">
          <button type="button" onClick={() => setMobileNavPath(pathname)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-secondary-700" aria-label="Open dashboard navigation">
            <Menu size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
