"use client";

import Link from "next/link";
import Image from "next/image";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Bell, BriefcaseBusiness, CheckCircle2, ChevronDown, ChevronRight, CircleDollarSign, Clock3, FileText, Hammer, Image as ImageIcon, LayoutDashboard, LogOut, Mail, MapPin, Menu, Search, Settings, ShieldCheck, Star, UserRound, type LucideIcon } from "lucide-react";
import PortfolioGallery from "../../components/PortfolioGallery";
import FundiCertificatesSection from "../../components/FundiCertificatesSection";
import { FUNDI_SERVICE_CATALOG } from "@/lib/serviceCatalog";

type Booking = {
  _id: string;
  serviceType: string;
  description: string;
  preferredDate: string;
  preferredTime: string;
  location: string;
  status: string;
  paymentStatus?: string;
  quoteAmount?: number;
  createdAt: string;
  client?: { name?: string; phone?: string };
};

type FundiProfile = {
  _id?: string;
  name?: string;
  skill?: string;
  description?: string;
  location?: string;
  neighborhood?: string;
  photoURL?: string;
  isVerified?: boolean;
  profileViews?: number;
  contactClicks?: number;
  availability?: string;
  rating?: number;
  notifications?: Array<{
    message?: string;
    senderName?: string;
    createdAt?: string;
    isRead?: boolean;
  }>;
};

type Certificate = {
  id: string;
  filename: string;
  contentType?: string;
  size?: number;
  createdAt?: string;
  url?: string;
};

type RatingSummary = {
  averageRating: number;
  totalCount: number;
  reviews: Array<{
    _id: string;
    rating: number;
    review?: string;
    clientName: string;
    createdAt: string;
  }>;
};

const statusStyles: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  accepted: "bg-primary-50 text-primary-700 border-primary-200",
  in_progress: "bg-sky-50 text-sky-700 border-sky-200",
  completion_requested: "bg-orange-50 text-orange-700 border-orange-200",
  completed: "bg-neutral-100 text-neutral-600 border-neutral-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

const navigation = [
  { label: "Overview", href: "/fundi/dashboard", icon: LayoutDashboard, group: "Workspace" },
  { label: "Bookings", href: "/fundi/dashboard#bookings", icon: BriefcaseBusiness, group: "Workspace" },
  { label: "Messages", href: "/messages", icon: Mail, group: "Workspace" },
  { label: "Portfolio", href: "/fundi/dashboard#portfolio", icon: ImageIcon, group: "Business" },
  { label: "Certificates", href: "/fundi/dashboard#certificates", icon: FileText, group: "Business" },
  { label: "Payments", href: "/payments", icon: CircleDollarSign, group: "Business" },
  { label: "Find work", href: "/jobs", icon: Hammer, group: "Opportunities" },
  { label: "Internships", href: "/internship", icon: BriefcaseBusiness, group: "Opportunities" },
  { label: "My profile", href: "/fundi/profile", icon: UserRound, group: "Account" },
  { label: "Settings", href: "/profile", icon: Settings, group: "Account" },
  { label: "Help & support", href: "/faq", icon: Bell, group: "Account" },
];

export default function FundiDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<FundiProfile>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [totalEarnings, setTotalEarnings] = useState<number | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quoteInputId, setQuoteInputId] = useState<string | null>(null);
  const [quoteValue, setQuoteValue] = useState("");
  const [jobSearch, setJobSearch] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user) {
      router.push("/auth");
      return;
    }
    if ((session.user as { role?: string }).role !== "fundi") {
      router.push("/");
      return;
    }

    const loadDashboard = async () => {
      try {
        const [profileResponse, bookingResponse, messageResponse, certificateResponse, paymentResponse] = await Promise.all([
          fetch("/api/fundi/profile"),
          fetch("/api/bookings"),
          fetch("/api/messages"),
          fetch("/api/fundi/certificates"),
          fetch("/api/payments", { cache: "no-store" }),
        ]);

        if (profileResponse.ok) {
          const profileData: FundiProfile = await profileResponse.json();
          setProfile(profileData);
          if (profileData._id) {
            const ratingResponse = await fetch(`/api/ratings/${encodeURIComponent(profileData._id)}?limit=3`);
            if (ratingResponse.ok) setRatingSummary(await ratingResponse.json());
            else console.error("Failed to load fundi ratings:", ratingResponse.status);
          }
        } else {
          console.error("Failed to load fundi profile:", profileResponse.status);
        }
        if (bookingResponse.ok) {
          const bookingData = await bookingResponse.json();
          setBookings(Array.isArray(bookingData) ? bookingData : bookingData.data || []);
        } else console.error("Failed to load fundi bookings:", bookingResponse.status);
        if (messageResponse.ok) {
          const messageData = await messageResponse.json();
          setUnreadMessages((messageData.conversations || []).reduce((total: number, conversation: { unreadCount?: number }) => total + (conversation.unreadCount || 0), 0));
        } else console.error("Failed to load fundi messages:", messageResponse.status);
        if (certificateResponse.ok) {
          const certificateData = await certificateResponse.json();
          setCertificates(Array.isArray(certificateData.certificates) ? certificateData.certificates : []);
        } else console.error("Failed to load fundi certificates:", certificateResponse.status);
        if (paymentResponse.ok) {
          try {
            const paymentData: { data?: unknown } = await paymentResponse.json();
            if (!Array.isArray(paymentData.data) || !paymentData.data.every((transaction): transaction is { amount: number; status: string } =>
              typeof transaction === "object" &&
              transaction !== null &&
              "amount" in transaction &&
              typeof transaction.amount === "number" &&
              "status" in transaction &&
              typeof transaction.status === "string"
            )) {
              throw new Error("Payment history response was invalid");
            }
            setTotalEarnings(paymentData.data
              .filter((transaction) => transaction.status === "released")
              .reduce((total, transaction) => total + transaction.amount, 0));
          } catch (error) {
            console.error("Failed to parse fundi payment history:", error);
          }
        } else console.error("Failed to load fundi payment history:", paymentResponse.status);
      } catch (error) {
        console.error("Error loading fundi dashboard:", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [router, session, status]);

  const activeBookings = useMemo(() => bookings.filter((booking) => !["completed", "cancelled"].includes(booking.status)), [bookings]);
  const pendingBookings = useMemo(() => bookings.filter((booking) => booking.status === "pending"), [bookings]);
  const completedBookings = useMemo(() => bookings.filter((booking) => booking.status === "completed"), [bookings]);
  const escrowedAmount = useMemo(
    () => bookings
      .filter((booking) => booking.paymentStatus === "escrowed")
      .reduce((total, booking) => total + (booking.quoteAmount ?? 0), 0),
    [bookings],
  );
  const notifications = profile.notifications ?? [];
  const unreadNotifications = notifications.filter((notification) => !notification.isRead).length;
  const profileFields = [profile.name, profile.skill, profile.description, profile.location, profile.neighborhood, profile.availability];
  const profileStrength = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const stats: { value: string; label: string; icon: LucideIcon; style: string }[] = [
    { value: bookings.length.toString(), label: "Total jobs", icon: BriefcaseBusiness, style: "text-sky-700 bg-sky-50" },
    { value: pendingBookings.length.toString(), label: "Pending requests", icon: Clock3, style: "text-amber-700 bg-amber-50" },
    { value: completedBookings.length.toString(), label: "Completed", icon: CheckCircle2, style: "text-primary-700 bg-primary-50" },
    { value: totalEarnings === null ? "—" : `KES ${totalEarnings.toLocaleString()}`, label: "Total earnings", icon: CircleDollarSign, style: "text-violet-700 bg-violet-50" },
  ];

  const updateBooking = async (bookingId: string, nextStatus: string, quoteAmount?: number) => {
    setActionLoading(bookingId);
    try {
      const response = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, status: nextStatus, ...(quoteAmount ? { quoteAmount } : {}) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Could not update this booking.");
      }
      setBookings((current) => current.map((booking) => booking._id === bookingId
        ? { ...booking, status: nextStatus, ...(quoteAmount ? { quoteAmount } : {}) }
        : booking));
      setQuoteInputId(null);
      setQuoteValue("");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not update this booking.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleJobSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (jobSearch.trim()) params.set("category", jobSearch.trim());
    if (jobLocation.trim()) params.set("location", jobLocation.trim());
    router.push(`/jobs${params.size ? `?${params}` : ""}`);
  };

  const formatDate = (value: string) => new Date(value).toLocaleDateString("en-KE", { month: "short", day: "numeric" });
  const displayName = profile.name || session?.user?.name || "Fundi";
  const availabilityLabel = profile.availability === "unavailable"
    ? "Unavailable"
    : profile.availability === "busy" || profile.availability === "Busy"
      ? "Busy"
      : profile.availability === "available-soon"
        ? "Available soon"
        : "Available for work";

  if (status === "loading" || loading) {
    return <div className="min-h-screen bg-neutral-50 flex items-center justify-center"><div className="w-10 h-10 rounded-full border-4 border-primary-100 border-t-primary-500 animate-spin" /></div>;
  }

  return (
    <div className="fundi-dashboard-shell flex min-h-screen bg-neutral-50 text-secondary-900">
      {mobileNavOpen && <button type="button" className="fixed inset-0 z-30 bg-secondary-950/60 lg:hidden" onClick={() => setMobileNavOpen(false)} aria-label="Close dashboard navigation" />}
      <aside className={`${mobileNavOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex h-dvh w-72 flex-col overflow-hidden bg-secondary-950 px-4 py-5 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:translate-x-0`}>
        <Link href="/fundi/dashboard" className="mb-8 flex items-center gap-3 px-2">
          <span className="gradient-primary flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/20"><Hammer size={22} /></span>
          <span className="font-heading text-xl font-extrabold tracking-tight">Fundi<span className="text-primary-400">Wako</span><span className="mt-0.5 block text-[10px] font-medium tracking-[0.18em] text-white/55">CONNECT · WORK · GROW</span></span>
        </Link>
        <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Your workspace</p>
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
          {(["Workspace", "Business", "Opportunities", "Account"] as const).map((group) => (
            <div key={group}>
              <p className="px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">{group}</p>
              <div className="space-y-1">
                {navigation.filter((item) => item.group === group).map(({ label, href, icon: Icon }) => (
                  <Link key={label} href={href} onClick={() => setMobileNavOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${label === "Overview" ? "bg-primary-600 text-white shadow-md shadow-black/20" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                    <Icon size={18} strokeWidth={1.8} /><span className="flex-1">{label}</span>
                    {label === "Bookings" && activeBookings.length > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{activeBookings.length}</span>}
                    {label === "Messages" && unreadMessages > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{unreadMessages}</span>}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="mb-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-white/55">Your availability</p>
            <p className="mt-1 font-heading font-bold">{availabilityLabel}</p>
            <Link href="/fundi/profile" className="mt-3 inline-flex items-center text-xs font-bold text-primary-400">Update profile <ChevronRight size={14} /></Link>
          </div>
          <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-white/60 transition hover:bg-white/10 hover:text-white"><LogOut size={18} /> Sign out</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button type="button" onClick={() => setMobileNavOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-secondary-700 lg:hidden" aria-label="Open dashboard navigation"><Menu size={20} /></button>
          <form onSubmit={handleJobSearch} className="flex min-w-0 max-w-2xl flex-1 items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-100">
            <Search size={18} className="shrink-0 text-secondary-500" />
            <input list="fundi-service-options" value={jobSearch} onChange={(event) => setJobSearch(event.target.value)} placeholder="Search jobs by service..." aria-label="Search jobs by service" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400" />
            <datalist id="fundi-service-options">{FUNDI_SERVICE_CATALOG.map(({ title }) => <option key={title} value={title} />)}</datalist>
            <label className="hidden min-w-32 items-center gap-1 border-l border-neutral-200 pl-3 sm:flex"><MapPin size={15} className="shrink-0 text-neutral-400" /><input value={jobLocation} onChange={(event) => setJobLocation(event.target.value)} placeholder="Location" aria-label="Filter jobs by location" className="min-w-0 w-24 bg-transparent text-sm outline-none placeholder:text-neutral-400" /></label>
            <button type="submit" className="hidden rounded-lg bg-primary-500 px-3 py-2 text-xs font-bold text-white hover:bg-primary-600 sm:inline-flex">Search</button>
          </form>
          <div className="relative">
            <button type="button" onClick={() => setNotificationsOpen((open) => !open)} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-secondary-700 transition hover:border-primary-300 hover:text-primary-600" aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"} aria-expanded={notificationsOpen}><Bell size={19} />{unreadNotifications > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadNotifications}</span>}</button>
            {notificationsOpen && <div className="absolute right-0 top-full z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-neutral-200 bg-white text-secondary-900 shadow-xl">
              <div className="border-b border-neutral-100 px-4 py-3"><h2 className="text-sm font-bold">Notifications</h2><p className="mt-0.5 text-xs text-neutral-500">Updates from your profile activity</p></div>
              {notifications.length === 0 ? <p className="px-4 py-6 text-center text-sm text-neutral-500">You are all caught up.</p> : <ul className="max-h-80 divide-y divide-neutral-100 overflow-y-auto">{notifications.slice(0, 10).map((notification, index) => <li key={`${notification.createdAt ?? "notification"}-${index}`} className="px-4 py-3"><p className="text-sm leading-5 text-secondary-800">{notification.message || "New profile activity"}</p><p className="mt-1 text-xs text-neutral-500">{notification.createdAt ? new Date(notification.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "Recent activity"}</p></li>)}</ul>}
            </div>}
          </div>
          <details className="group relative">
            <summary className="flex min-w-0 cursor-pointer list-none items-center gap-2 rounded-xl p-1.5 transition hover:bg-neutral-50">
              {profile.photoURL ? <Image unoptimized src={profile.photoURL} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-100 text-sm font-bold text-secondary-700">{displayName.charAt(0).toUpperCase()}</span>}
              <span className="hidden min-w-0 text-left sm:block"><span className="block max-w-32 truncate text-xs font-bold text-secondary-900">{displayName}</span><span className="text-[11px] text-neutral-500">Fundi account</span></span>
              <ChevronDown size={15} className="hidden text-neutral-400 sm:block" />
            </summary>
            <div className="absolute right-0 top-full z-30 mt-2 w-52 rounded-xl border border-neutral-200 bg-white p-2 shadow-lg">
              <Link href="/fundi/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-secondary-800 hover:bg-neutral-50"><UserRound size={16} /> My profile</Link>
              <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={16} /> Sign out</button>
            </div>
          </details>
        </header>

        <div className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">{new Date().toLocaleDateString("en-KE", { weekday: "long", month: "long", day: "numeric" })}</p>
              <h1 className="mt-2 text-3xl font-heading font-extrabold tracking-tight text-secondary-950 sm:text-4xl">Welcome back, {displayName.split(" ")[0]}! <span aria-hidden="true">👋</span></h1>
              <p className="mt-2 text-sm text-neutral-600">Manage your work, grow your reputation, and keep clients updated.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/jobs" className="gradient-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-95"><Search size={16} /> Find work</Link>
              <Link href="/fundi/profile" className="inline-flex items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-secondary-700 transition hover:border-primary-300 hover:text-primary-700">Edit profile</Link>
            </div>
          </section>

          <section className="gradient-secondary relative overflow-hidden rounded-2xl p-5 text-white shadow-sm sm:p-7">
            <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[30px] border-white/5" aria-hidden="true" />
            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {profile.photoURL ? <Image unoptimized src={profile.photoURL} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/60 object-cover shadow-lg" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/60 bg-secondary-950 text-2xl font-extrabold shadow-lg">{displayName.charAt(0).toUpperCase()}</span>}
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-heading font-extrabold">{displayName}</h2>{profile.isVerified && <span className="inline-flex items-center gap-1 rounded-full bg-primary-100 px-2.5 py-1 text-[11px] font-bold text-primary-800"><ShieldCheck size={13} /> Verified fundi</span>}</div>
                  <p className="mt-1 text-sm text-white/75">{profile.skill || "Add your main service"}{profile.location ? ` · ${profile.location}` : ""}</p>
                  <div className="mt-2 flex items-center gap-1 text-sm"><Star size={15} className="fill-amber-400 text-amber-400" /><span className="font-bold">{(ratingSummary?.averageRating ?? profile.rating ?? 0).toFixed(1)}</span><span className="text-white/60">({ratingSummary?.totalCount ?? 0} reviews)</span></div>
                </div>
              </div>
              <Link href="/fundi/profile" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-secondary-950 transition hover:bg-primary-50">View / edit profile <ChevronRight size={16} /></Link>
            </div>
          </section>

          <section aria-label="Work overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ value, label, icon: StatIcon, style }) => <div key={label} className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"><div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${style}`}><StatIcon size={20} /></div><div className="min-w-0"><p className="text-xs font-medium text-neutral-500">{label}</p><p className="mt-1 truncate text-xl font-heading font-extrabold text-secondary-950">{value}</p></div></div>)}
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <section id="bookings" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 py-5 sm:px-6">
                  <div><h2 className="font-heading text-lg font-bold text-secondary-950">Recent booking requests</h2><p className="mt-1 text-xs text-neutral-500">Respond quickly and keep every job moving.</p></div>
                  <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">{activeBookings.length} active</span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {activeBookings.length === 0 ? <div className="px-6 py-14 text-center"><BriefcaseBusiness className="mx-auto text-neutral-300" size={32} /><h3 className="mt-3 font-semibold text-secondary-900">No active bookings yet</h3><p className="mt-1 text-sm text-neutral-500">Keep your profile complete and discover new client opportunities.</p><Link href="/jobs" className="mt-4 inline-flex text-sm font-bold text-primary-600">Browse available work →</Link></div> : activeBookings.slice(0, 5).map((booking) => (
                    <div key={booking._id} className="px-5 py-5 sm:px-6">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-secondary-950">{booking.serviceType}</h3><span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${statusStyles[booking.status] || "bg-neutral-50 text-neutral-600 border-neutral-200"}`}>{booking.status.replace("_", " ")}</span></div><p className="mt-2 text-sm text-neutral-600">{booking.client?.name || "Client"} · {formatDate(booking.preferredDate)} at {booking.preferredTime}</p><p className="mt-1 flex items-center gap-1 text-xs text-neutral-500"><MapPin size={13} />{booking.location}</p><p className="mt-3 max-w-xl text-sm leading-5 text-neutral-600">{booking.description}</p></div>
                        <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
                          {booking.status === "pending" && <div className="flex flex-col items-start gap-2 lg:items-end">{quoteInputId === booking._id ? <div className="flex flex-wrap justify-start gap-2 lg:justify-end"><label className="sr-only" htmlFor={`quote-${booking._id}`}>Amount the client will pay in Kenyan shillings</label><input id={`quote-${booking._id}`} type="number" min="1" step="1" value={quoteValue} onChange={(event) => setQuoteValue(event.target.value)} placeholder="Client pays (KES)" className="w-36 rounded-xl border border-neutral-300 px-3 py-2 text-xs" /><button type="button" disabled={actionLoading === booking._id || !Number.isInteger(Number(quoteValue)) || Number(quoteValue) <= 0} onClick={() => void updateBooking(booking._id, "accepted", Number(quoteValue))} className="rounded-xl bg-primary-500 px-3 py-2 text-xs font-bold text-white hover:bg-primary-600 disabled:opacity-50">{actionLoading === booking._id ? "..." : `Accept · KES ${Number(quoteValue || 0).toLocaleString()}`}</button><button type="button" onClick={() => setQuoteInputId(null)} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-600">Cancel</button></div> : <button type="button" onClick={() => setQuoteInputId(booking._id)} className="rounded-xl bg-primary-500 px-3 py-2 text-xs font-bold text-white hover:bg-primary-600">Accept with payable quote</button>}<button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "declined")} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-50 disabled:opacity-50">Decline</button></div>}
                          {booking.status === "accepted" && booking.paymentStatus === "escrowed" && <button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "in_progress")} className="rounded-xl bg-secondary-700 px-3 py-2 text-xs font-bold text-white hover:bg-secondary-800 disabled:opacity-50">Start job</button>}
                          {booking.status === "accepted" && booking.paymentStatus !== "escrowed" && <span className="max-w-40 text-right text-xs text-amber-700">Awaiting client escrow · KES {booking.quoteAmount?.toLocaleString() ?? "—"}</span>}
                          {booking.status === "in_progress" && <button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "completion_requested")} className="rounded-xl bg-primary-600 px-3 py-2 text-xs font-bold text-white hover:bg-primary-700 disabled:opacity-50">Mark complete</button>}
                          {booking.status === "completion_requested" && <span className="max-w-40 text-right text-xs text-primary-700">Completion requested · awaiting client</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {activeBookings.length > 5 && <div className="border-t border-neutral-100 px-5 py-3 text-right"><Link href="#bookings" className="text-xs font-bold text-primary-600">Showing latest 5 requests</Link></div>}
              </section>

              <FundiCertificatesSection initialCertificates={certificates} onCertificatesChange={setCertificates} />
              {profile._id && <section id="portfolio" className="scroll-mt-24"><PortfolioGallery fundiId={profile._id} isOwner /></section>}
            </div>

            <aside className="grid content-start gap-5 sm:grid-cols-2 xl:grid-cols-1">
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><h2 className="font-heading font-bold text-secondary-950">Your ratings</h2><Star size={18} className="fill-amber-400 text-amber-400" /></div>
                <div className="mt-4 flex items-end gap-2"><span className="font-heading text-3xl font-bold text-secondary-950">{(ratingSummary?.averageRating ?? profile.rating ?? 0).toFixed(1)}</span><span className="mb-1 text-xs text-neutral-500">/ 5 · {ratingSummary?.totalCount ?? 0} reviews</span></div>
                <div className="mt-2 flex gap-1" aria-label={`Average rating ${(ratingSummary?.averageRating ?? profile.rating ?? 0).toFixed(1)} out of 5`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={15} className={index < Math.round(ratingSummary?.averageRating ?? profile.rating ?? 0) ? "fill-amber-400 text-amber-400" : "text-neutral-200"} />)}</div>
                {ratingSummary?.reviews?.length ? <ul className="mt-4 space-y-3 border-t border-neutral-100 pt-3">{ratingSummary.reviews.slice(0, 3).map((review) => <li key={review._id}><div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-semibold text-neutral-700">{review.clientName}</span><span className="shrink-0 font-semibold text-amber-600">{review.rating} / 5</span></div>{review.review && <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{review.review}</p>}</li>)}</ul> : <p className="mt-3 text-xs leading-5 text-neutral-500">Client reviews will appear here after completed work.</p>}
                <Link href="/fundi/profile" className="mt-4 inline-flex text-xs font-bold text-primary-600">View all reviews <ChevronRight size={14} /></Link>
              </section>

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><h2 className="font-heading font-bold text-secondary-950">Profile strength</h2><span className="text-sm font-bold text-primary-600">{profileStrength}%</span></div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${profileStrength}%` }} /></div>
                <p className="mt-3 text-xs leading-5 text-neutral-500">A complete profile helps more clients find and trust your work.</p><Link href="/fundi/profile" className="mt-4 inline-flex items-center text-xs font-bold text-primary-600">Improve profile <ChevronRight size={14} /></Link>
              </section>

              <section className="gradient-secondary rounded-2xl p-5 text-white shadow-sm">
                <div className="flex items-center justify-between"><div><p className="text-xs font-medium text-white/65">Payments in escrow</p><p className="mt-2 text-2xl font-heading font-extrabold">KES {escrowedAmount.toLocaleString()}</p></div><CircleDollarSign size={25} className="text-primary-300" /></div>
                <p className="mt-2 text-xs leading-5 text-white/65">Funds are held securely while active work is underway.</p><Link href="/payments" className="mt-4 inline-flex rounded-lg bg-white px-3 py-2 text-xs font-bold text-secondary-950 hover:bg-primary-50">Manage payments <ChevronRight size={14} /></Link>
              </section>

              <section className="rounded-2xl border border-primary-100 bg-primary-50 p-5">
                <div className="flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-primary-700"><Bell size={18} /></div><span className="text-xs font-bold text-primary-700">{profile.isVerified ? "Verified" : "Verification pending"}</span></div>
                <h2 className="mt-4 font-heading font-bold text-secondary-950">Build client trust</h2><p className="mt-2 text-xs leading-5 text-neutral-600">Add work photos and certificates to show clients your experience.</p><div className="mt-4 flex flex-wrap gap-3"><Link href="#portfolio" className="text-xs font-bold text-primary-600">Portfolio <ChevronRight size={14} /></Link><Link href="#certificates" className="text-xs font-bold text-primary-600">Certificates <ChevronRight size={14} /></Link></div>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}