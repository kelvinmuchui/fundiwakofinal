'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  ClipboardList,
  HardHat,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

export default function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const activeTab = searchParams?.get('tab') ?? 'overview';

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [usersGroupOpen, setUsersGroupOpen] = useState(true);
  const [jobsGroupOpen, setJobsGroupOpen] = useState(true);
  const [headerSearch, setHeaderSearch] = useState(searchParams?.get('q') ?? '');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'client',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const adminName = session?.user?.name || 'Admin User';
  const adminInitials =
    adminName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'AD';
  const adminRole = (session?.user as { role?: string } | undefined)?.role || 'Administrator';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onOpenAddUser = () => setShowAddUserModal(true);
    window.addEventListener('admin-open-add-user', onOpenAddUser);
    return () => window.removeEventListener('admin-open-add-user', onOpenAddUser);
  }, []);

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    if (q) {
      router.push(`/admin/dashboard?tab=users&q=${encodeURIComponent(q)}`);
    } else {
      router.push('/admin/dashboard?tab=users');
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newUserForm),
      });

      if (res.ok) {
        setShowAddUserModal(false);
        setNewUserForm({ name: '', email: '', phone: '', role: 'client' });
        window.location.reload();
      } else {
        const errorData = await res.json();
        alert(errorData.error || 'Failed to add user');
      }
    } catch (error) {
      console.error('Error adding user:', error);
      alert('Error adding user. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const navLinkClass = (isActive: boolean) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
      isActive
        ? 'bg-[#F97316] text-white shadow-lg shadow-orange-500/25 font-semibold'
        : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  const renderNavigation = (onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="flex-1 space-y-1.5 overflow-y-auto px-3.5 py-4">
      <Link
        href="/admin/dashboard"
        onClick={onNavigate}
        aria-current={pathname === '/admin/dashboard' && activeTab === 'overview' ? 'page' : undefined}
        className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'overview')}
      >
        <LayoutDashboard size={18} strokeWidth={1.9} />
        <span>Dashboard</span>
      </Link>

      {/* Users & Verification Group */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setUsersGroupOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <span className="flex items-center gap-3">
            <UserCheck size={18} strokeWidth={1.9} />
            <span>Users & Verification</span>
          </span>
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${usersGroupOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {usersGroupOpen && (
          <div className="mt-1 space-y-1 pl-4">
            <Link
              href="/admin/dashboard?tab=users"
              onClick={onNavigate}
              aria-current={pathname === '/admin/dashboard' && activeTab === 'users' ? 'page' : undefined}
              className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'users')}
            >
              <Users size={16} strokeWidth={1.9} />
              <span>All Users</span>
            </Link>
            <Link
              href="/admin/dashboard?tab=applications"
              onClick={onNavigate}
              aria-current={pathname === '/admin/dashboard' && activeTab === 'applications' ? 'page' : undefined}
              className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'applications')}
            >
              <ClipboardList size={16} strokeWidth={1.9} />
              <span>Applications</span>
            </Link>
          </div>
        )}
      </div>

      {/* Jobs & Postings Group */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setJobsGroupOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <span className="flex items-center gap-3">
            <BriefcaseBusiness size={18} strokeWidth={1.9} />
            <span>Jobs & Postings</span>
          </span>
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${jobsGroupOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {jobsGroupOpen && (
          <div className="mt-1 space-y-1 pl-4">
            <Link
              href="/admin/dashboard?tab=postings"
              onClick={onNavigate}
              aria-current={pathname === '/admin/dashboard' && activeTab === 'postings' ? 'page' : undefined}
              className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'postings')}
            >
              <Building2 size={16} strokeWidth={1.9} />
              <span>Postings</span>
            </Link>
            <Link
              href="/admin/dashboard?tab=internships"
              onClick={onNavigate}
              aria-current={pathname === '/admin/dashboard' && activeTab === 'internships' ? 'page' : undefined}
              className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'internships')}
            >
              <BriefcaseBusiness size={16} strokeWidth={1.9} />
              <span>Internships</span>
            </Link>
          </div>
        )}
      </div>

      <Link
        href="/admin/dashboard?tab=analytics"
        onClick={onNavigate}
        aria-current={pathname === '/admin/dashboard' && activeTab === 'analytics' ? 'page' : undefined}
        className={navLinkClass(pathname === '/admin/dashboard' && activeTab === 'analytics')}
      >
        <ChartNoAxesCombined size={18} strokeWidth={1.9} />
        <span>Analytics</span>
      </Link>

      <Link
        href="/messages"
        onClick={onNavigate}
        className={navLinkClass(pathname === '/messages')}
      >
        <MessageSquare size={18} strokeWidth={1.9} />
        <span>Messages</span>
      </Link>

      <Link
        href="/"
        onClick={onNavigate}
        className={navLinkClass(false)}
      >
        <Home size={18} strokeWidth={1.9} />
        <span>Back to Website</span>
      </Link>
    </nav>
  );

  const renderSidebarBrand = () => (
    <div className="flex h-[68px] shrink-0 items-center gap-3 border-b border-white/10 px-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white shadow-md shadow-orange-500/30">
        <HardHat size={20} strokeWidth={2.2} />
      </div>
      <div>
        <p className="text-lg font-extrabold tracking-tight text-white">FundiWako</p>
        <p className="text-[11px] font-medium text-teal-300/90">Connect • Work • Grow</p>
      </div>
    </div>
  );

  const renderSidebarPromo = () => (
    <div className="mt-auto p-3.5">
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
        <div className="absolute -right-4 -top-4 h-16 w-16 rounded-full bg-[#F97316]/25 blur-xl" />
        <div className="absolute -bottom-4 -left-4 h-16 w-16 rounded-full bg-[#14B8A6]/20 blur-xl" />
        <p className="relative text-xs font-bold leading-snug text-white">
          Building a Skilled Kenya Together
        </p>
        <p className="relative mt-1 text-[11px] leading-relaxed text-slate-300">
          Empowering TVET Graduates and Skilled Workers across Kenya.
        </p>
        <div className="relative mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#FB923C]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
          Admin Portal Active
        </div>
      </div>
    </div>
  );

  return (
    <div className="admin-dashboard-shell min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      {/* Desktop Fixed Dark Navy Sidebar */}
      <aside
        className="fixed bottom-0 left-0 top-0 z-40 hidden w-64 flex-col md:flex"
        style={{
          background: 'linear-gradient(180deg, #1E3A5F 0%, #0F2138 65%, #0A1628 100%)',
        }}
      >
        {renderSidebarBrand()}
        {renderNavigation()}
        {renderSidebarPromo()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close admin navigation"
          />
          <aside
            className="absolute bottom-0 left-0 top-0 flex w-72 max-w-[85vw] flex-col shadow-2xl"
            style={{
              background: 'linear-gradient(180deg, #1E3A5F 0%, #0F2138 65%, #0A1628 100%)',
            }}
          >
            <div className="flex h-[68px] items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white">
                  <HardHat size={18} />
                </div>
                <div>
                  <p className="text-base font-bold text-white">FundiWako</p>
                  <p className="text-[11px] text-teal-300">Connect • Work • Grow</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSidebarOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close admin navigation"
              >
                <X size={18} />
              </button>
            </div>
            {renderNavigation(() => setIsSidebarOpen(false))}
            {renderSidebarPromo()}
          </aside>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 h-[68px] border-b border-slate-200/80 bg-white/95 backdrop-blur-md md:ml-64">
        <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
              aria-label="Open admin navigation"
            >
              <Menu size={19} />
            </button>

            <form
              onSubmit={handleHeaderSearchSubmit}
              className="relative hidden w-full max-w-md sm:block"
            >
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search for fundis, clients, jobs..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-10 pr-16 text-sm text-[#0b1c30] placeholder-slate-400 outline-none transition focus:border-[#F97316] focus:bg-white focus:ring-2 focus:ring-orange-100"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs">
                Ctrl + K
              </kbd>
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowAddUserModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EA580C] px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-orange-500/25 transition hover:shadow-md sm:px-3.5 sm:text-sm"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add user</span>
              <span className="sm:hidden">Add</span>
            </button>

            <Link
              href="/admin/dashboard?tab=applications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0b1c30]"
              aria-label="View pending applications"
              title="Review applications"
            >
              <Bell size={17} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F97316]" />
            </Link>

            <div className="hidden h-7 w-px bg-slate-200 sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#1E3A5F] text-xs font-bold text-white">
                {adminInitials}
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#10B981]" />
              </div>
              <div className="hidden min-w-0 lg:block">
                <p className="max-w-36 truncate text-sm font-semibold text-[#0b1c30]">{adminName}</p>
                <p className="text-[11px] capitalize text-slate-500">{adminRole}</p>
              </div>
              <button
                type="button"
                onClick={() => signOut()}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0b1c30]"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-[calc(100vh-68px)] px-4 py-5 sm:px-6 md:ml-64 lg:px-8 lg:py-6">
        <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        <footer className="mx-auto mt-8 flex w-full max-w-[1440px] flex-col gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span>© {new Date().getFullYear()} FundiWako. All rights reserved.</span>
            <span className="hidden text-slate-300 sm:inline">|</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <ShieldCheck size={14} className="text-[#14B8A6]" />
              Registered with Kenya Data Protection Act
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium text-slate-600">
            <Link href="/legal/terms-of-service" className="hover:text-[#F97316]">
              Terms of Service
            </Link>
            <Link href="/legal/privacy-policy" className="hover:text-[#F97316]">
              Privacy Policy
            </Link>
            <Link href="/contact" className="hover:text-[#F97316]">
              Support
            </Link>
          </div>
        </footer>
      </main>

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
                  User management
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#0b1c30]">Add new user</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close add user form"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Full name</label>
                <input
                  type="text"
                  required
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
                  placeholder="john@example.com"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Phone</label>
                <input
                  type="tel"
                  required
                  value={newUserForm.phone}
                  onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
                  placeholder="+254712345678"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Role</label>
                <select
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
                >
                  <option value="client">Client</option>
                  <option value="fundi">Fundi</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F97316] to-[#EA580C] px-4 py-2 text-sm font-semibold text-white transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={16} />
                  {isSubmitting ? 'Adding...' : 'Add user'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
