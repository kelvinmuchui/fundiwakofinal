"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Bell, BriefcaseBusiness, CheckCircle2, ChevronRight, CircleDollarSign, Clock3, FileText, Image as ImageIcon, LayoutDashboard, Mail, MapPin, Menu, Settings, Star, Upload, UserRound, X, type LucideIcon } from "lucide-react";
import PortfolioGallery from "../../components/PortfolioGallery";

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
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  in_progress: "bg-sky-50 text-sky-700 border-sky-200",
  completion_requested: "bg-orange-50 text-orange-700 border-orange-200",
  completed: "bg-neutral-100 text-neutral-600 border-neutral-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

const navigation = [
  { label: "Overview", href: "/fundi/dashboard", icon: LayoutDashboard },
  { label: "Bookings", href: "/fundi/dashboard#bookings", icon: BriefcaseBusiness },
  { label: "Portfolio", href: "/fundi/dashboard#portfolio", icon: ImageIcon },
  { label: "Messages", href: "/messages", icon: Mail },
  { label: "My profile", href: "/fundi/profile", icon: UserRound },
];

export default function FundiDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<FundiProfile>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [certificateMessage, setCertificateMessage] = useState("");
  const [certificateError, setCertificateError] = useState("");
  const [uploadingCertificates, setUploadingCertificates] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quoteInputId, setQuoteInputId] = useState<string | null>(null);
  const [quoteValue, setQuoteValue] = useState("");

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
        const [profileResponse, bookingResponse, messageResponse, certificateResponse] = await Promise.all([
          fetch("/api/fundi/profile"),
          fetch("/api/bookings"),
          fetch("/api/messages"),
          fetch("/api/fundi/certificates"),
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
  const profileFields = [profile.name, profile.skill, profile.description, profile.location, profile.neighborhood, profile.availability];
  const profileStrength = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const stats: { value: string; label: string; icon: LucideIcon; style: string }[] = [
    { value: pendingBookings.length.toString(), label: "New requests", icon: Clock3, style: "text-amber-600 bg-amber-50" },
    { value: activeBookings.length.toString(), label: "Active jobs", icon: BriefcaseBusiness, style: "text-sky-600 bg-sky-50" },
    { value: completedBookings.length.toString(), label: "Completed", icon: CheckCircle2, style: "text-emerald-600 bg-emerald-50" },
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

  const uploadCertificates = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const selectedFiles = input.files;
    if (!selectedFiles?.length) return;

    setUploadingCertificates(true);
    setCertificateError("");
    setCertificateMessage("");
    const formData = new FormData();
    Array.from(selectedFiles).forEach((file) => formData.append("certificates", file));

    try {
      const response = await fetch("/api/fundi/certificates", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) {
        setCertificateError(data.error || "Could not upload certificates.");
        return;
      }
      setCertificates((current) => [...data.certificates, ...current]);
      setCertificateMessage("Certificates uploaded successfully.");
    } catch (error) {
      console.error("Error uploading fundi certificates:", error);
      setCertificateError("Could not upload certificates. Please try again.");
    } finally {
      setUploadingCertificates(false);
      input.value = "";
    }
  };

  const formatDate = (value: string) => new Date(value).toLocaleDateString("en-KE", { month: "short", day: "numeric" });
  const displayName = profile.name || session?.user?.name || "Fundi";

  if (status === "loading" || loading) {
    return <div className="min-h-screen bg-neutral-50 flex items-center justify-center"><div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-500 animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-secondary-500">
      <div className="mx-auto max-w-360 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between mb-6 lg:hidden">
          <Link href="/fundi/dashboard" className="font-heading text-xl font-bold">Fundi<span className="gradient-text">Wako</span></Link>
          <button type="button" onClick={() => setMobileNavOpen(!mobileNavOpen)} className="p-2 rounded-xl bg-white border border-neutral-200" aria-label="Toggle dashboard navigation">
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
          <aside className={`${mobileNavOpen ? "block" : "hidden"} lg:block`}>
            <div className="lg:sticky lg:top-32">
              <Link href="/fundi/dashboard" className="hidden lg:block font-heading text-2xl font-bold mb-10">Fundi<span className="gradient-text">Wako</span></Link>
              <div className="bg-white border border-neutral-200 rounded-2xl p-3 shadow-sm">
                <p className="px-3 pt-2 pb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">Workspace</p>
                <nav className="space-y-1">
                  {navigation.map(({ label, href, icon: Icon }) => (
                    <Link key={label} href={href} onClick={() => setMobileNavOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${label === "Overview" ? "bg-primary-50 text-primary-600" : "text-neutral-600 hover:bg-neutral-50 hover:text-secondary-500"}`}>
                      <Icon size={18} strokeWidth={1.8} />
                      <span>{label}</span>
                      {label === "Messages" && unreadMessages > 0 && <span className="ml-auto rounded-full bg-primary-500 px-2 py-0.5 text-[10px] text-white">{unreadMessages}</span>}
                    </Link>
                  ))}
                </nav>
                <div className="mt-5 border-t border-neutral-100 pt-3">
                  <Link href="/profile" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-neutral-600 hover:bg-neutral-50"><Settings size={18} strokeWidth={1.8} />Settings</Link>
                </div>
              </div>
              <div className="mt-5 hidden rounded-2xl bg-secondary-500 p-5 text-white lg:block">
                <p className="text-xs text-white/60">Your visibility</p>
                <p className="mt-2 font-heading text-lg font-bold">{profile.availability === "unavailable" ? "Currently offline" : "Available for work"}</p>
                <Link href="/fundi/profile" className="mt-4 inline-flex text-xs font-semibold text-primary-300">Update availability <ChevronRight size={14} /></Link>
              </div>
            </div>
          </aside>

          <main className="min-w-0">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-medium text-primary-600">{new Date().toLocaleDateString("en-KE", { weekday: "long", month: "long", day: "numeric" })}</p>
                <h1 className="mt-2 text-3xl font-heading font-bold tracking-tight sm:text-4xl">Good morning, {displayName.split(" ")[0]}.</h1>
                <p className="mt-2 text-sm text-neutral-500">Here is what is happening with your FundiWako business.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/jobs" className="btn-secondary self-start sm:self-auto">Browse Jobs</Link>
                <Link href="/contracts" className="self-start rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 sm:self-auto">Contracts</Link>
                <Link href="/fundi/profile" className="btn-primary self-start sm:self-auto">Edit profile</Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {stats.map(({ value, label, icon: StatIcon, style }) => <div key={label} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"><div className={`flex h-10 w-10 items-center justify-center rounded-xl ${style}`}><StatIcon size={19} /></div><p className="mt-4 text-2xl font-heading font-bold">{value}</p><p className="mt-1 text-xs text-neutral-500">{label}</p></div>)}
            </div>

            <section id="bookings" className="mt-6 rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 py-5 sm:px-6">
                <div><h2 className="font-heading text-lg font-bold">Booking requests</h2><p className="mt-1 text-xs text-neutral-500">Respond quickly to win more work.</p></div>
                <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-600">{activeBookings.length} active</span>
              </div>
              <div className="divide-y divide-neutral-100">
                {activeBookings.length === 0 ? <div className="px-6 py-14 text-center"><BriefcaseBusiness className="mx-auto text-neutral-300" size={32} /><h3 className="mt-3 font-semibold">No active bookings yet</h3><p className="mt-1 text-sm text-neutral-500">Keep your profile complete so clients can find you.</p></div> : activeBookings.slice(0, 5).map((booking) => (
                  <div key={booking._id} className="px-5 py-5 sm:px-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{booking.serviceType}</h3><span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${statusStyles[booking.status] || "bg-neutral-50 text-neutral-600 border-neutral-200"}`}>{booking.status.replace("_", " ")}</span></div><p className="mt-2 text-sm text-neutral-500">{booking.client?.name || "Client"} · {formatDate(booking.preferredDate)} at {booking.preferredTime}</p><p className="mt-1 flex items-center gap-1 text-xs text-neutral-400"><MapPin size={13} />{booking.location}</p><p className="mt-3 max-w-xl text-sm text-neutral-600">{booking.description}</p></div>
                      <div className="flex shrink-0 gap-2">
                        {booking.status === "pending" && (
                          <div className="flex flex-col items-end gap-2">
                            {quoteInputId === booking._id ? (
                              <div className="flex flex-wrap justify-end gap-2">
                                <label className="sr-only" htmlFor={`quote-${booking._id}`}>Amount the client will pay in Kenyan shillings</label>
                                <input
                                  id={`quote-${booking._id}`}
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={quoteValue}
                                  onChange={(event) => setQuoteValue(event.target.value)}
                                  placeholder="Client pays (KES)"
                                  className="w-32 rounded-xl border border-neutral-300 px-3 py-2 text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={actionLoading === booking._id || !Number.isInteger(Number(quoteValue)) || Number(quoteValue) <= 0}
                                  onClick={() => void updateBooking(booking._id, "accepted", Number(quoteValue))}
                                  className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
                                >
                                  {actionLoading === booking._id ? "..." : `Accept · KES ${Number(quoteValue || 0).toLocaleString()}`}
                                </button>
                                <button type="button" onClick={() => setQuoteInputId(null)} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-600">Cancel</button>
                              </div>
                            ) : (
                              <button type="button" onClick={() => setQuoteInputId(booking._id)} className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white hover:bg-orange-600">
                                Accept with payable quote
                              </button>
                            )}
                            <button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "declined")} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-50 disabled:opacity-50">Decline</button>
                          </div>
                        )}
                        {booking.status === "accepted" && booking.paymentStatus === "escrowed" && <button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "in_progress")} className="rounded-xl bg-secondary-500 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Start job</button>}
                        {booking.status === "accepted" && booking.paymentStatus !== "escrowed" && <span className="max-w-36 text-right text-xs text-amber-700">Waiting for client to fund escrow · KES {booking.quoteAmount?.toLocaleString() ?? "—"}</span>}
                        {booking.status === "in_progress" && <button type="button" disabled={actionLoading === booking._id} onClick={() => void updateBooking(booking._id, "completion_requested")} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Mark complete</button>}
                        {booking.status === "completion_requested" && <span className="max-w-36 text-right text-xs text-orange-700">Work marked complete · awaiting client confirmation</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-4 border-b border-neutral-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <h2 className="font-heading text-lg font-bold">My certificates</h2>
                  <p className="mt-1 text-xs text-neutral-500">View certificates submitted with your application or add new ones.</p>
                </div>
                <label className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary-500 px-4 py-3 text-sm font-semibold text-white hover:bg-primary-600 ${uploadingCertificates ? "pointer-events-none opacity-60" : ""}`}>
                  <Upload size={16} />
                  {uploadingCertificates ? "Uploading..." : "Add certificates"}
                  <input
                    type="file"
                    className="sr-only"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    multiple
                    disabled={uploadingCertificates}
                    onChange={uploadCertificates}
                  />
                </label>
              </div>
              <div className="px-5 py-4 sm:px-6">
                <p className="mb-4 text-xs text-neutral-500">PDF, JPG, or PNG files; up to 5 files and 4 MB per upload.</p>
                {certificateError && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{certificateError}</p>}
                {certificateMessage && <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{certificateMessage}</p>}
                {certificates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-8 text-center">
                    <FileText className="mx-auto text-neutral-300" size={28} />
                    <p className="mt-2 text-sm font-semibold text-neutral-600">No certificates added yet</p>
                    <p className="mt-1 text-xs text-neutral-400">Upload a certificate to help clients trust your experience.</p>
                  </div>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {certificates.map((certificate) => (
                      <li key={certificate.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-primary-600"><FileText size={19} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-neutral-800">{certificate.filename}</p>
                          <p className="mt-1 text-xs text-neutral-400">
                            {certificate.size ? `${Math.ceil(certificate.size / 1024)} KB` : certificate.contentType || "Certificate"}
                          </p>
                        </div>
                        <a
                          href={certificate.url || `/api/fundi/certificates/${encodeURIComponent(certificate.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-primary-700 hover:bg-primary-50"
                        >
                          View
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {profile._id && (
              <section id="portfolio" className="mt-6">
                <PortfolioGallery fundiId={profile._id} isOwner={true} />
              </section>
            )}
          </main>

          <aside className="grid content-start gap-5">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold">Your ratings</h2>
                <Star size={18} className="fill-amber-400 text-amber-400" />
              </div>
              <div className="mt-4 flex items-end gap-2">
                <span className="font-heading text-3xl font-bold">{(ratingSummary?.averageRating ?? profile.rating ?? 0).toFixed(1)}</span>
                <span className="mb-1 text-xs text-neutral-500">/ 5 · {ratingSummary?.totalCount ?? 0} reviews</span>
              </div>
              <div className="mt-2 flex gap-1" aria-label={`Average rating ${(ratingSummary?.averageRating ?? profile.rating ?? 0).toFixed(1)} out of 5`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} size={15} className={index < Math.round(ratingSummary?.averageRating ?? profile.rating ?? 0) ? "fill-amber-400 text-amber-400" : "text-neutral-200"} />
                ))}
              </div>
              {ratingSummary?.reviews?.length ? (
                <ul className="mt-4 space-y-3 border-t border-neutral-100 pt-3">
                  {ratingSummary.reviews.slice(0, 3).map((review) => (
                    <li key={review._id}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-neutral-700">{review.clientName}</span>
                        <span className="shrink-0 font-semibold text-amber-600">{review.rating} / 5</span>
                      </div>
                      {review.review && <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{review.review}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs leading-5 text-neutral-500">Ratings and client reviews will appear here when clients review your work.</p>
              )}
              <Link href="/fundi/profile" className="mt-4 inline-flex text-xs font-bold text-primary-600">View profile and reviews <ChevronRight size={14} /></Link>
            </section>
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h2 className="font-heading font-bold">Profile strength</h2><span className="text-sm font-bold text-primary-600">{profileStrength}%</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${profileStrength}%` }} /></div><p className="mt-3 text-xs leading-5 text-neutral-500">Complete your profile to appear more often in client searches.</p><Link href="/fundi/profile" className="mt-4 inline-flex items-center text-xs font-bold text-primary-600">Improve profile <ChevronRight size={14} /></Link></section>
            <section className="rounded-2xl bg-secondary-500 p-5 text-white"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-black">This month</p><CircleDollarSign size={19} className="text-primary-300" /></div><p className="mt-3 text-3xl font-heading font-bold text-black">KES 0</p><p className="mt-1 text-xs font-medium text-black">Completed job earnings</p><div className="mt-5 flex h-12 items-end gap-1.5" aria-hidden="true">{[35, 52, 44, 62, 48, 76, 58].map((height, index) => <span key={index} className="flex-1 rounded-t bg-primary-400/60" style={{ height: `${height}%` }} />)}</div><p className="mt-3 text-[11px] leading-5 text-black">Earnings tracking will update when clients pay through FundiWako.</p></section>
            <section className="rounded-2xl border border-primary-100 bg-primary-50 p-5"><div className="flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-primary-600"><Bell size={18} /></div><span className="text-xs font-bold text-primary-700">{profile.isVerified ? "Verified" : "Pending"}</span></div><h2 className="mt-4 font-heading font-bold">Build client trust</h2><p className="mt-2 text-xs leading-5 text-neutral-600">Add recent work photos and complete your verification to stand out to clients.</p><Link href="#portfolio" className="mt-4 inline-flex text-xs font-bold text-primary-700">Update portfolio <ChevronRight size={14} /></Link></section>
          </aside>
        </div>
      </div>
    </div>
  );
}