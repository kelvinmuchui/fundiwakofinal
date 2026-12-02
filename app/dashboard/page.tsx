"use client";

import { signOut, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  FileText,
  Hammer,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  UserRound,
  Wrench,
  Zap,
  Paintbrush,
  Sparkles,
} from "lucide-react";
import ClientReviewForm from "@/app/components/ClientReviewForm";

type DashboardService = {
  title: string;
  fundiCount: number;
  iconName?: string;
};

type DashboardTransaction = {
  amount: number;
  status: string;
};

const serviceIcons = {
  plumbing: Wrench,
  electrical: Zap,
  carpentry: Hammer,
  painting: Paintbrush,
  cleaning: Sparkles,
} satisfies Record<string, typeof Wrench>;

interface Booking {
  _id: string;
  fundiId: string;
  serviceType: string;
  description: string;
  preferredDate: string;
  preferredTime: string;
  location: string;
  status: string;
  paymentStatus?: string;
  createdAt: string;
  quoteAmount?: number;
  fundi: {
    _id: string;
    name: string;
    skill: string;
    photoURL?: string;
  } | null;
}

type BookingFilter = "all" | "active" | "completed";

const statusStyles: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  accepted: "bg-primary-50 text-primary-700",
  in_progress: "bg-sky-50 text-sky-700",
  completion_requested: "bg-orange-50 text-orange-700",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-rose-50 text-rose-700",
  declined: "bg-rose-50 text-rose-700",
  "awaiting quote": "bg-orange-50 text-orange-700",
};

const isActiveBooking = (booking: Booking) =>
  !["completed", "cancelled", "declined"].includes(booking.status);

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const userRole = (session?.user as { role?: string } | undefined)?.role;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [filter, setFilter] = useState<BookingFilter>("all");
  const [searchValue, setSearchValue] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [services, setServices] = useState<DashboardService[]>([]);
  const [servicesError, setServicesError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [totalSpent, setTotalSpent] = useState<number | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoadError("");
    try {
      const response = await fetch("/api/bookings", { cache: "no-store" });
      if (!response.ok) throw new Error(`Unable to load bookings (${response.status})`);
      const json: { data?: Booking[] } = await response.json();
      setBookings(Array.isArray(json.data) ? json.data : []);
    } catch (error) {
      console.error("Error fetching bookings:", error);
      setLoadError("Your requests could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") void fetchBookings();
    if (status === "unauthenticated") setLoading(false);
  }, [status, fetchBookings]);

  useEffect(() => {
    if (status !== "authenticated") return;
    if (userRole === "fundi") router.replace("/fundi/dashboard");
    else if (userRole === "admin") router.replace("/admin/dashboard");
    else if (userRole !== "client") router.replace("/");
  }, [router, status, userRole]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    const loadUnreadMessages = async () => {
      try {
        const response = await fetch("/api/messages", { cache: "no-store" });
        if (!response.ok) throw new Error(`Unable to load messages (${response.status})`);
        const data: { conversations?: Array<{ unreadCount?: number }> } = await response.json();
        if (active) {
          setUnreadMessages((data.conversations ?? []).reduce((total, item) => total + (item.unreadCount ?? 0), 0));
        }
      } catch (error) {
        console.error("Error fetching dashboard messages:", error);
      }
    };
    void loadUnreadMessages();
    return () => { active = false; };
  }, [status]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    const loadTransactions = async () => {
      try {
        const response = await fetch("/api/payments", { cache: "no-store" });
        if (!response.ok) throw new Error(`Unable to load payment history (${response.status})`);
        const data: { data?: DashboardTransaction[] } = await response.json();
        if (!Array.isArray(data.data) || !data.data.every((transaction) =>
          typeof transaction.amount === "number" && typeof transaction.status === "string"
        )) {
          throw new Error("Payment history response was invalid");
        }
        const spent = data.data
          .filter((transaction) => transaction.status === "released")
          .reduce((total, transaction) => total + transaction.amount, 0);
        if (active) setTotalSpent(spent);
      } catch (error) {
        console.error("Error fetching dashboard payment history:", error);
      }
    };
    void loadTransactions();
    return () => { active = false; };
  }, [status]);

  useEffect(() => {
    let active = true;
    const loadServices = async () => {
      try {
        const response = await fetch("/api/services");
        if (!response.ok) throw new Error(`Unable to load services (${response.status})`);
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !data.every((item): item is DashboardService =>
          typeof item === "object" &&
          item !== null &&
          "title" in item &&
          typeof item.title === "string" &&
          "fundiCount" in item &&
          typeof item.fundiCount === "number"
        )) {
          throw new Error("Services response was invalid");
        }
        if (active) setServices(data);
      } catch (error) {
        console.error("Error fetching dashboard services:", error);
        if (active) setServicesError("Popular services could not be loaded.");
      }
    };
    void loadServices();
    return () => { active = false; };
  }, []);

  const activeRequests = useMemo(() => bookings.filter(isActiveBooking), [bookings]);
  const completedRequests = useMemo(
    () => bookings.filter((booking) => booking.status === "completed"),
    [bookings],
  );
  const popularServices = useMemo(
    () => [...services].sort((first, second) => second.fundiCount - first.fundiCount).slice(0, 5),
    [services],
  );
  const visibleBookings = useMemo(() => {
    if (filter === "active") return activeRequests;
    if (filter === "completed") return completedRequests;
    return bookings;
  }, [activeRequests, bookings, completedRequests, filter]);
  const userName = session?.user?.name ? String(session.user.name).split(" ")[0] : "there";

  const formatDate = (dateString: string) => {
    if (!dateString) return "Date not set";
    const date = new Date(dateString);
    return Number.isNaN(date.getTime())
      ? "Date not set"
      : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  };

  const cancelBooking = async (bookingId: string) => {
    setActionLoading(bookingId);
    setActionError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, status: "cancelled" }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Your request could not be cancelled.");
      }
      await fetchBookings();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Your request could not be cancelled.");
    } finally {
      setActionLoading(null);
    }
  };

  const confirmCompletion = async (bookingId: string) => {
    setActionLoading(bookingId);
    setActionError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, status: "completed" }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Work completion could not be confirmed.");
      }
      router.push(`/payments?bookingId=${encodeURIComponent(bookingId)}&action=release`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Work completion could not be confirmed.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchValue.trim()) params.set("service", searchValue.trim());
    if (searchLocation.trim()) params.set("location", searchLocation.trim());
    router.push(`/search${params.size ? `?${params}` : ""}#results`);
  };

  if (status === "loading" || (status === "authenticated" && userRole !== "client")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Sign in to view your dashboard</h1>
          <p className="mt-3 text-slate-600">Manage your bookings and find trusted professionals.</p>
          <Link href="/auth/signin" className="mt-6 inline-flex rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const sidebarLinks = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Discover" },
    { label: "Find a fundi", href: "/search", icon: Search, group: "Discover" },
    { label: "My bookings", href: "/dashboard#bookings", icon: BriefcaseBusiness, group: "My activity", count: activeRequests.length },
    { label: "Messages", href: "/messages", icon: MessageCircle, group: "My activity" },
    { label: "My jobs", href: "/jobs", icon: Hammer, group: "My activity" },
    { label: "Payments", href: "/payments", icon: CircleDollarSign, group: "Payments" },
    { label: "Contracts", href: "/contracts", icon: FileText, group: "Payments" },
    { label: "My profile", href: "/profile", icon: UserRound, group: "Account" },
  ];

  return (
    <div className="client-dashboard-shell flex min-h-screen bg-neutral-50 text-secondary-900">
      {mobileNavOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-secondary-950/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close dashboard navigation"
        />
      )}
      <aside className={`${mobileNavOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex h-dvh w-72 flex-col overflow-hidden bg-secondary-950 px-4 py-5 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:translate-x-0`}>
        <Link href="/dashboard" className="mb-9 flex items-center gap-3 px-2">
          <span className="gradient-primary flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/20"><Hammer size={22} /></span>
          <span className="font-heading text-xl font-extrabold tracking-tight">Fundi<span className="text-primary-400">Wako</span><span className="mt-0.5 block text-[10px] font-medium tracking-[0.18em] text-white/55">CONNECT · WORK · GROW</span></span>
        </Link>
        <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Your workspace</p>
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
          {(["Discover", "My activity", "Payments", "Account"] as const).map((group) => (
            <div key={group}>
              <p className="px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">{group}</p>
              <div className="space-y-1">
                {sidebarLinks.filter((item) => item.group === group).map(({ label, href, icon: Icon, count }) => (
                  <Link key={label} href={href} onClick={() => setMobileNavOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${label === "Dashboard" ? "bg-primary-600 text-white shadow-md shadow-black/20" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                    <Icon size={18} />
                    <span className="flex-1">{label}</span>
                    {count ? <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{count}</span> : null}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-primary-400"><ShieldCheck size={17} /><span className="text-xs font-bold">Payments protected</span></div>
            <p className="mt-2 text-xs leading-5 text-white/60">Track bookings and manage secure payments from one place.</p>
            <Link href="/payments" className="mt-3 inline-flex text-xs font-bold text-white hover:text-primary-400">View payments →</Link>
          </div>
          <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-white/60 transition hover:bg-white/10 hover:text-white">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button type="button" onClick={() => setMobileNavOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-secondary-700 lg:hidden" aria-label="Open dashboard navigation"><Menu size={20} /></button>
          <form onSubmit={handleSearch} className="flex min-w-0 max-w-2xl flex-1 items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100">
            <Search size={18} className="shrink-0 text-secondary-500" />
            <input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Search service or skill..." aria-label="Search service or skill" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400" />
            <button type="submit" className="hidden rounded-lg bg-primary-500 px-3 py-2 text-xs font-bold text-white hover:bg-primary-600 sm:inline-flex">Search</button>
          </form>
          <Link href="/messages" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-secondary-700 transition hover:border-primary-300 hover:text-primary-600" aria-label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"}><MessageCircle size={19} />{unreadMessages > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadMessages}</span>}</Link>
          <details className="group relative">
            <summary className="flex cursor-pointer list-none min-w-0 items-center gap-2 rounded-xl p-1.5 transition hover:bg-neutral-50">
              {session?.user?.image ? <Image unoptimized src={session.user.image} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-100 text-sm font-bold text-secondary-700">{userName.charAt(0).toUpperCase()}</span>}
              <span className="hidden min-w-0 text-left sm:block"><span className="block max-w-28 truncate text-xs font-bold text-secondary-900">{session?.user?.name || "Client"}</span><span className="text-[11px] text-neutral-500">Client</span></span>
              <ChevronDown size={15} className="hidden text-neutral-400 sm:block" />
            </summary>
            <div className="absolute right-0 top-full z-30 mt-2 w-52 rounded-xl border border-neutral-200 bg-white p-2 shadow-lg">
              <Link href="/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-secondary-800 hover:bg-neutral-50"><UserRound size={16} /> My profile</Link>
              <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={16} /> Sign out</button>
            </div>
          </details>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Client dashboard</p>
              <h1 className="mt-2 text-3xl font-heading font-extrabold tracking-tight text-secondary-950 sm:text-4xl">Welcome back, {userName}! <span aria-hidden="true">👋</span></h1>
              <p className="mt-2 text-sm text-neutral-600">Find the right professional and keep every project on track.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/search" className="gradient-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-95"><Search size={16} /> Find a fundi</Link>
              <Link href="/jobs/new" className="inline-flex items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-secondary-700 transition hover:border-primary-300 hover:text-primary-700">Post a job</Link>
            </div>
          </section>

          <section aria-label="Find a professional" className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div><h2 className="font-heading text-lg font-bold text-secondary-950">Find the right professional</h2><p className="mt-1 text-sm text-neutral-500">Search trusted fundis by service and location.</p></div>
            </div>
            <form onSubmit={handleSearch} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto]">
              <label className="flex min-w-0 items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100"><Search size={17} className="shrink-0 text-primary-600" /><input value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Service or skill (e.g. Plumbing)" aria-label="Service or skill" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400" /></label>
              <label className="flex min-w-0 items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100"><MapPin size={17} className="shrink-0 text-neutral-400" /><input value={searchLocation} onChange={(event) => setSearchLocation(event.target.value)} placeholder="Town or location" aria-label="Location" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400" /></label>
              <button type="submit" className="gradient-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition hover:brightness-95"><Search size={16} /> Search</button>
            </form>
            <div className="mt-5">
              <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-secondary-900">Popular services</h3><Link href="/search" className="text-xs font-semibold text-primary-600 hover:text-primary-700">View all services →</Link></div>
              {servicesError ? <p role="alert" className="text-sm text-rose-700">{servicesError}</p> : popularServices.length === 0 ? <p role="status" className="text-sm text-neutral-500">Loading services...</p> : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {popularServices.map((service) => {
                    const Icon = serviceIcons[service.title.toLowerCase() as keyof typeof serviceIcons] ?? BriefcaseBusiness;
                    return <Link key={service.title} href={`/search?service=${encodeURIComponent(service.title)}#results`} className="group flex items-center gap-3 rounded-xl border border-neutral-100 bg-neutral-50 p-3 transition hover:border-primary-200 hover:bg-primary-50">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700 transition group-hover:bg-primary-500 group-hover:text-white"><Icon size={17} /></span>
                      <span className="min-w-0"><span className="block truncate text-xs font-bold text-secondary-900">{service.title}</span><span className="mt-0.5 block text-[10px] text-neutral-500">{service.fundiCount} fundis</span></span>
                    </Link>;
                  })}
                </div>
              )}
            </div>
          </section>

          <section aria-label="Booking overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              { label: "Total bookings", value: loading ? "—" : bookings.length, icon: BriefcaseBusiness, color: "bg-primary-50 text-primary-700" },
              { label: "Active bookings", value: loading ? "—" : activeRequests.length, icon: FileText, color: "bg-sky-50 text-sky-700" },
              { label: "Completed projects", value: loading ? "—" : completedRequests.length, icon: CheckCircle2, color: "bg-primary-50 text-primary-700" },
              { label: "Unread messages", value: unreadMessages, icon: MessageCircle, color: "bg-blue-50 text-blue-700" },
              { label: "Total spent", value: totalSpent === null ? "—" : `KES ${totalSpent.toLocaleString()}`, icon: CircleDollarSign, color: "bg-violet-50 text-violet-700" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${color}`}><Icon size={20} /></span>
                <div className="min-w-0"><p className="text-xs font-medium text-neutral-500">{label}</p><p className="mt-1 truncate text-xl font-heading font-extrabold text-secondary-950">{value}</p></div>
              </div>
            ))}
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section id="bookings" className="min-w-0 scroll-mt-24 rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b border-neutral-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div><h2 className="text-lg font-heading font-bold text-secondary-950">My bookings</h2><p className="mt-1 text-sm text-neutral-500">Follow requests, payments, and work in progress.</p></div>
                <div className="flex rounded-xl bg-neutral-100 p-1" aria-label="Filter bookings">
                  {(["all", "active", "completed"] as BookingFilter[]).map((value) => (
                    <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${filter === value ? "bg-white text-secondary-900 shadow-sm" : "text-neutral-500 hover:text-secondary-900"}`}>{value}</button>
                  ))}
                </div>
              </div>

              {loadError && <div role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><p>{loadError}</p><button type="button" onClick={() => void fetchBookings()} className="mt-2 font-semibold underline">Try again</button></div>}
              {actionError && <p role="alert" className="mx-5 mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{actionError}</p>}

              {loading ? (
                <div className="space-y-3 p-5 sm:p-6" role="status" aria-label="Loading bookings"><div className="h-24 animate-pulse rounded-xl bg-neutral-100" /><div className="h-24 animate-pulse rounded-xl bg-neutral-100" /></div>
              ) : visibleBookings.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700"><BriefcaseBusiness size={22} /></span>
                  <h3 className="mt-4 font-semibold text-secondary-950">{filter === "all" ? "No bookings yet" : `No ${filter} bookings`}</h3>
                  <p className="mt-2 text-sm text-neutral-500">Search trusted local professionals and send your first booking request.</p>
                  <Link href="/search" className="mt-5 inline-flex font-semibold text-primary-600 hover:text-primary-700">Browse fundis →</Link>
                </div>
              ) : (
                <ul className="divide-y divide-neutral-100">
                  {visibleBookings.map((booking) => (
                    <li key={booking._id} className="p-5 sm:px-6">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-secondary-950">{booking.serviceType}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[booking.status] ?? "bg-neutral-100 text-neutral-600"}`}>{booking.status.replace(/_/g, " ")}</span></div>
                          <p className="mt-1 text-sm text-neutral-600">{booking.fundi?.name ?? "Professional"}{booking.fundi?.skill ? ` · ${booking.fundi.skill}` : ""}</p>
                          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500"><span>{formatDate(booking.preferredDate)}{booking.preferredTime ? ` · ${booking.preferredTime}` : ""}</span>{booking.location && <span className="inline-flex items-center gap-1"><MapPin size={13} />{booking.location}</span>}</p>
                          {booking.description && <p className="mt-2 line-clamp-2 text-sm leading-5 text-neutral-600">{booking.description}</p>}
                          {userRole === "client" && booking.status === "completed" && booking.fundi && <ClientReviewForm bookingId={booking._id} fundiId={booking.fundiId} fundiName={booking.fundi.name} />}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
                          {booking.quoteAmount !== undefined && <span className="mr-1 text-sm font-bold text-secondary-800">KES {booking.quoteAmount.toLocaleString()}</span>}
                          {userRole === "client" && booking.status === "accepted" && booking.paymentStatus !== "escrowed" && booking.quoteAmount && <Link href={`/payments?bookingId=${encodeURIComponent(booking._id)}&action=fund`} className="rounded-lg bg-primary-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-primary-600">Fund escrow</Link>}
                          {userRole === "client" && booking.status === "completion_requested" && <button type="button" onClick={() => void confirmCompletion(booking._id)} disabled={actionLoading === booking._id} className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:opacity-50">{actionLoading === booking._id ? "Confirming…" : "Confirm completion"}</button>}
                          {isActiveBooking(booking) && ["pending", "accepted"].includes(booking.status) && <button type="button" onClick={() => void cancelBooking(booking._id)} disabled={actionLoading === booking._id} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-600 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-50">{actionLoading === booking._id ? "Cancelling…" : "Cancel"}</button>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <aside className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className="font-heading font-bold text-secondary-950">Quick actions</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { label: "Find a fundi", href: "/search", icon: Search, color: "bg-primary-50 text-primary-700" },
                    { label: "New message", href: "/messages", icon: MessageCircle, color: "bg-secondary-50 text-secondary-700" },
                    { label: "My payments", href: "/payments", icon: CircleDollarSign, color: "bg-accent-50 text-accent-700" },
                    { label: "Post a job", href: "/jobs/new", icon: Hammer, color: "bg-amber-50 text-amber-700" },
                  ].map(({ label, href, icon: Icon, color }) => <Link key={label} href={href} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-center text-xs font-semibold text-secondary-800 transition hover:border-primary-200 hover:bg-white"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${color}`}><Icon size={17} /></span>{label}</Link>)}
                </div>
                <Link href="/contracts" className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4 text-sm font-semibold text-secondary-700 hover:text-primary-600"><span className="flex items-center gap-2"><FileText size={16} /> View contracts</span><span aria-hidden="true">→</span></Link>
              </section>
              <section className="gradient-secondary rounded-2xl p-5 text-white shadow-sm">
                <div className="flex items-center gap-2 text-primary-300"><ShieldCheck size={18} /><span className="text-xs font-bold uppercase tracking-wide">Trusted local professionals</span></div>
                <h2 className="mt-3 text-lg font-heading font-bold">Your next project starts here.</h2>
                <p className="mt-2 text-sm leading-6 text-white/70">Compare skilled fundis by service, location, ratings, and price.</p>
                <Link href="/search" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-secondary-950 transition hover:bg-primary-50">Explore fundis <Search size={15} /></Link>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
