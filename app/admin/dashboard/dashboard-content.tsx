'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import CorporateRecruitmentForm from '../../components/CorporateRecruitmentForm';
import {
  InstitutionStudentChart,
  KpiSparkline,
  KenyaMapCard,
  PlatformOverviewChart,
  ServiceCategoriesDonut,
} from './components/OverviewVisuals';
import {
  filterApplicationsByInstitution,
  getInstitutionStudentCounts,
} from '@/lib/institutionStudentStats';
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';

interface ApplicationCertificate {
  id: string;
  filename: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  size: number;
}

interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isVerified: boolean;
  createdAt: string;
  location?: string;
  certificates?: Array<ApplicationCertificate | string>;
  [key: string]: unknown;
}

interface MarketplaceJobItem {
  _id: string;
  title?: string;
  serviceCategory?: string;
  location?: string;
  status?: string;
  createdAt?: string;
}

interface ClientPostedJob {
  _id: string;
  title: string;
  serviceCategory: string;
  description: string;
  location: string;
  budgetType: 'fixed' | 'hourly';
  budgetMin: number;
  budgetMax: number;
  status: 'open' | 'awarded' | 'cancelled' | 'completed';
  proposalCount: number;
  createdAt?: string;
}

interface BookingItem {
  _id: string;
  serviceType?: string;
  location?: string;
  status?: string;
  createdAt?: string;
}

interface TransactionItem {
  _id: string;
  transactionType?: string;
  amount?: number;
  status?: string;
  createdAt?: string;
}

interface ActivityItem {
  _id: string;
  type?: string;
  title?: string;
  description?: string;
  createdAt?: string;
}

interface OverviewData {
  summary: {
    totalJobs: number;
    totalBookings: number;
    successfulBookings: number;
    totalRevenue: number;
  };
  jobs: MarketplaceJobItem[];
  bookings: BookingItem[];
  transactions: TransactionItem[];
  activities: ActivityItem[];
}

interface AdminDashboardCache {
  users: User[];
  applications: WorkerApplication[];
  postings: CorporatePosting[];
  clientJobs: ClientPostedJob[];
  internshipApplications: InternshipApplication[];
  overview: OverviewData;
}

interface WorkerApplication {
  _id: string;
  name: string;
  phone: string;
  email: string;
  skill: string;
  experience: string;
  description?: string;
  location?: string;
  neighborhood?: string;
  tvetInstitution?: string;
  availability?: string;
  reasonForJoining?: string;
  certificates?: Array<ApplicationCertificate | string>;
  status: string;
  createdAt: string;
  submittedAt?: string;
  [key: string]: unknown;
}

interface CorporatePosting {
  _id: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyWebsite?: string;
  location: string;
  postingType: string;
  serviceCategory: string;
  positions: number;
  preferredStartDate?: string;
  duration?: string;
  description: string;
  status: 'new' | 'reviewed' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

interface InternshipApplication {
  _id: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  postingCompany: string;
  postingCategory?: string;
  postingLocation?: string;
  institution: string;
  yearOfStudy: string;
  areaOfInterest?: string;
  motivation?: string;
  resumeUrl?: string;
  status: string;
  submittedAt: string;
}

const ADMIN_CACHE_TTL = 5 * 60 * 1000;

let adminDashboardCache: (AdminDashboardCache & { savedAt: number }) | null = null;

function readAdminDashboardCache(): AdminDashboardCache | null {
  if (!adminDashboardCache || Date.now() - adminDashboardCache.savedAt > ADMIN_CACHE_TTL) {
    adminDashboardCache = null;
    return null;
  }
  return adminDashboardCache;
}

const hiddenUserFields = new Set([
  'password',
  'verificationToken',
  'verificationTokenExpires',
  'resetToken',
  'resetTokenExpires',
  'bankAccountNumberEncrypted',
  'bankAccountNameEncrypted',
  'mpesaNumberEncrypted',
  'idNumberEncrypted',
  'phoneEncrypted',
  'connections',
  'connectionRequests',
  'blocked',
  'profileViews',
  'notifications',
]);

const readableDateFormatter = new Intl.DateTimeFormat('en-KE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Africa/Nairobi',
});

const shortTimestampFormatter = new Intl.DateTimeFormat('en-KE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nairobi',
});

function formatCompactKsh(amount: number): string {
  if (amount >= 1_000_000) {
    return `KSh ${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `KSh ${(amount / 1_000).toFixed(1)}K`;
  }
  return `KSh ${amount.toLocaleString()}`;
}

const emptyOverview: OverviewData = {
  summary: {
    totalJobs: 0,
    totalBookings: 0,
    successfulBookings: 0,
    totalRevenue: 0,
  },
  jobs: [],
  bookings: [],
  transactions: [],
  activities: [],
};

function formatReadableDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : readableDateFormatter.format(date);
}

function formatRelativeTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatReadableDate(date);
}

function formatDetailValue(value: unknown, key?: string): string {
  if (value === null || value === undefined || value === '') return 'Not provided';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && key && /(At|Date|Expires)$/i.test(key)) {
    return formatReadableDate(value);
  }
  if (value instanceof Date) return formatReadableDate(value);
  if (Array.isArray(value)) return value.map((item) => formatDetailValue(item)).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatDetailLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (character) => character.toUpperCase());
}

export default function AdminDashboardContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [users, setUsers] = useState<User[]>([]);
  const [applications, setApplications] = useState<WorkerApplication[]>([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedApp, setSelectedApp] = useState<WorkerApplication | null>(null);
  const [selectedPost, setSelectedPost] = useState<CorporatePosting | null>(null);
  const [selectedInternshipApplication, setSelectedInternshipApplication] =
    useState<InternshipApplication | null>(null);
  const [postings, setPostings] = useState<CorporatePosting[]>([]);
  const [clientJobs, setClientJobs] = useState<ClientPostedJob[]>([]);
  const [internshipApplications, setInternshipApplications] = useState<InternshipApplication[]>([]);
  const [overview, setOverview] = useState<OverviewData>(emptyOverview);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterInstitution, setFilterInstitution] = useState('');
  const [chartRange, setChartRange] = useState<'6m' | '12m'>('6m');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;

    const userRole = (session?.user as { role?: string } | undefined)?.role;
    if (!session || !session.user || userRole !== 'admin') {
      router.push('/auth');
      return;
    }

    const cachedData = readAdminDashboardCache();
    if (cachedData) {
      setUsers(cachedData.users);
      setApplications(cachedData.applications);
      setPostings(cachedData.postings);
      setClientJobs(cachedData.clientJobs ?? []);
      setInternshipApplications(cachedData.internshipApplications);
      setOverview(cachedData.overview);
      setLoading(false);
    }
    void fetchData({ showLoading: !cachedData });
  }, [session, status, router]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['overview', 'users', 'applications', 'postings', 'internships', 'analytics'].includes(tab)) {
      setActiveTab(tab);
    } else if (!tab) {
      setActiveTab('overview');
    }

    const q = searchParams.get('q');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  const fetchData = async ({ showLoading = false }: { showLoading?: boolean } = {}) => {
    if (showLoading) setLoading(true);
    try {
      const [usersRes, appsRes, postingsRes, clientJobsRes, internshipAppsRes, overviewRes] = await Promise.all([
        fetch('/api/admin/users', { credentials: 'include' }),
        fetch('/api/admin/applications', { credentials: 'include' }),
        fetch('/api/admin/corporate-postings', { credentials: 'include' }),
        fetch('/api/jobs', { credentials: 'include' }),
        fetch('/api/internship-applications', { credentials: 'include' }),
        fetch('/api/admin/overview', { credentials: 'include' }),
      ]);

      const usersData = usersRes.ok ? await usersRes.json() : null;
      const appsData = appsRes.ok ? await appsRes.json() : null;
      const postsData = postingsRes.ok ? await postingsRes.json() : null;
      const clientJobsData = clientJobsRes.ok ? await clientJobsRes.json() : null;
      const internshipAppsData = internshipAppsRes.ok ? await internshipAppsRes.json() : null;
      const overviewData: OverviewData | null = overviewRes.ok ? await overviewRes.json() : null;
      const clientJobsDataItems: ClientPostedJob[] = Array.isArray(clientJobsData?.jobs)
        ? clientJobsData.jobs
        : [];

      if (usersData) setUsers(usersData);
      if (appsData) setApplications(appsData);
      if (postsData) setPostings(postsData);
      if (clientJobsRes.ok && Array.isArray(clientJobsData?.jobs)) setClientJobs(clientJobsDataItems);
      if (internshipAppsData) setInternshipApplications(internshipAppsData);
      if (overviewData) setOverview(overviewData);

      setLastUpdated(new Date());

      if (usersData && appsData && postsData && clientJobsRes.ok && Array.isArray(clientJobsData?.jobs) && internshipAppsData && overviewData) {
        adminDashboardCache = {
          users: usersData,
          applications: appsData,
          postings: postsData,
          clientJobs: clientJobsDataItems,
          internshipApplications: internshipAppsData,
          overview: overviewData,
          savedAt: Date.now(),
        };
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectUser = (user: User) => {
    setSelectedUser(user);
  };

  const updateApplicationStatus = async (id: string, newStatus: string) => {
    try {
      setErrorMessage('');
      setSuccessMessage('');

      const res = await fetch(`/api/admin/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        setSelectedApp(null);
        setSuccessMessage(`Application ${newStatus} successfully!`);
        fetchData();
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errorData = await res.json();
        setErrorMessage(errorData.error || `Failed to ${newStatus} application`);
      }
    } catch (error) {
      console.error('Error updating application:', error);
      setErrorMessage('Error updating application. Please try again.');
    }
  };

  const updatePostingStatus = async (id: string, newStatus: string) => {
    try {
      setErrorMessage('');
      setSuccessMessage('');
      const res = await fetch(`/api/admin/corporate-postings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        setSelectedPost(null);
        setSuccessMessage(`Posting ${newStatus} successfully!`);
        fetchData();
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errorData = await res.json();
        setErrorMessage(errorData.error || `Failed to ${newStatus} posting`);
      }
    } catch (error) {
      console.error('Error updating posting:', error);
      setErrorMessage('Error updating posting. Please try again.');
    }
  };

  const updateInternshipApplicationStatus = async (id: string, newStatus: string) => {
    try {
      setErrorMessage('');
      setSuccessMessage('');
      const res = await fetch(`/api/admin/internship-applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        setSelectedInternshipApplication(null);
        setSuccessMessage(`Application ${newStatus} successfully!`);
        fetchData();
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errorData = await res.json();
        setErrorMessage(errorData.error || `Failed to ${newStatus} application`);
      }
    } catch (error) {
      console.error('Error updating internship application:', error);
      setErrorMessage('Error updating internship application. Please try again.');
    }
  };

  const deleteUser = async (user: User) => {
    if (!window.confirm(`Delete ${user.name}'s account? This cannot be undone.`)) return;

    setDeletingUserId(user._id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`/api/admin/users/${user._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!res.ok) {
        const errorData = await res.json();
        setErrorMessage(errorData.error || 'Failed to delete user');
        return;
      }

      setUsers((currentUsers) => currentUsers.filter((currentUser) => currentUser._id !== user._id));
      if (adminDashboardCache) {
        adminDashboardCache = {
          ...adminDashboardCache,
          users: adminDashboardCache.users.filter((currentUser) => currentUser._id !== user._id),
          savedAt: Date.now(),
        };
      }
      setSelectedUser(null);
      setSuccessMessage('User deleted successfully.');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('Error deleting user:', error);
      setErrorMessage('Error deleting user. Please try again.');
    } finally {
      setDeletingUserId(null);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === 'all' || user.role === filterRole;
    return matchesSearch && matchesRole;
  });
  const institutionStudentCounts = useMemo(
    () => getInstitutionStudentCounts(internshipApplications),
    [internshipApplications],
  );
  const filteredInternshipApplications = useMemo(
    () => filterApplicationsByInstitution(internshipApplications, filterInstitution),
    [internshipApplications, filterInstitution],
  );

  const stats = {
    totalUsers: users.length,
    fundis: users.filter((u) => u.role === 'fundi').length,
    clients: users.filter((u) => u.role === 'client').length,
    verified: users.filter((u) => u.isVerified).length,
    pendingApplications: applications.filter((a) => a.status === 'pending').length,
    approvedApplications: applications.filter((a) => a.status === 'approved').length,
    rejectedApplications: applications.filter((a) => a.status === 'rejected').length,
    internshipPostings: postings.filter((p) => p.postingType === 'internship').length,
    internshipApplications: internshipApplications.length,
    approvedPostings: postings.filter((p) => p.status === 'approved').length,
    rejectedPostings: postings.filter((p) => p.status === 'rejected').length,
  };

  const verificationRate = stats.totalUsers
    ? Math.round((stats.verified / stats.totalUsers) * 100)
    : 0;

  // Monthly chart data from real database timestamps
  const monthlyChartData = useMemo(() => {
    const monthCount = chartRange === '6m' ? 6 : 12;
    const now = new Date();
    const buckets: Array<{
      key: string;
      label: string;
      jobs: number;
      bookings: number;
      users: number;
    }> = [];

    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      buckets.push({ key, label, jobs: 0, bookings: 0, users: 0 });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    const addToBucket = (dateStr: string | undefined, field: 'jobs' | 'bookings' | 'users') => {
      if (!dateStr) return;
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (bucket) bucket[field] += 1;
    };

    overview.jobs.forEach((j) => addToBucket(j.createdAt, 'jobs'));
    postings.forEach((p) => addToBucket(p.createdAt, 'jobs'));
    overview.bookings.forEach((b) => addToBucket(b.createdAt, 'bookings'));
    users.forEach((u) => addToBucket(u.createdAt, 'users'));

    return buckets;
  }, [overview.jobs, overview.bookings, postings, users, chartRange]);

  // Service categories donut data from real jobs, bookings, applications & postings
  const serviceCategoriesData = useMemo(() => {
    const palette = ['#F97316', '#1E3A5F', '#14B8A6', '#2563EB', '#FBBF24'];
    const counts = new Map<string, number>();

    overview.jobs.forEach((job) => {
      const key = job.serviceCategory?.trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    overview.bookings.forEach((booking) => {
      const key = booking.serviceType?.trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    applications.forEach((app) => {
      const key = app.skill?.trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    postings.forEach((post) => {
      const key = post.serviceCategory?.trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });

    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) {
      return [
        { name: 'No categories yet', count: 0, percentage: 0, color: '#CBD5E1' },
      ];
    }

    const top = sorted.slice(0, 4);
    const otherCount = sorted.slice(4).reduce((sum, [, c]) => sum + c, 0);
    const combined = otherCount > 0 ? [...top, ['Other', otherCount] as [string, number]] : top;
    const total = combined.reduce((sum, [, c]) => sum + c, 0) || 1;

    return combined.map(([name, count], idx) => ({
      name,
      count,
      percentage: Math.round((count / total) * 100),
      color: palette[idx % palette.length],
    }));
  }, [overview.jobs, overview.bookings, applications, postings]);

  // Kenya Map city distribution from real database locations
  const kenyaLocationsData = useMemo(() => {
    const citySpecs = [
      { city: 'Nairobi', x: 86, y: 122, color: '#F97316' },
      { city: 'Mombasa', x: 132, y: 164, color: '#1E3A5F' },
      { city: 'Kisumu', x: 46, y: 112, color: '#14B8A6' },
      { city: 'Eldoret', x: 56, y: 84, color: '#2563EB' },
      { city: 'Others', x: 106, y: 86, color: '#FBBF24' },
    ];

    const counts: Record<string, number> = {
      Nairobi: 0,
      Mombasa: 0,
      Kisumu: 0,
      Eldoret: 0,
      Others: 0,
    };

    const classify = (raw?: string) => {
      if (!raw) return;
      const lower = raw.toLowerCase();
      if (lower.includes('nairobi')) counts.Nairobi += 1;
      else if (lower.includes('mombasa')) counts.Mombasa += 1;
      else if (lower.includes('kisumu')) counts.Kisumu += 1;
      else if (lower.includes('eldoret')) counts.Eldoret += 1;
      else counts.Others += 1;
    };

    overview.jobs.forEach((j) => classify(j.location));
    overview.bookings.forEach((b) => classify(b.location));
    applications.forEach((a) => classify(a.location || a.neighborhood));
    postings.forEach((p) => classify(p.location));
    users.forEach((u) => classify(u.location));

    const total = Object.values(counts).reduce((s, c) => s + c, 0);
    if (total === 0) {
      return citySpecs.map((spec) => ({
        ...spec,
        count: 0,
        percentage: 0,
      }));
    }

    return citySpecs.map((spec) => ({
      ...spec,
      count: counts[spec.city],
      percentage: Math.round((counts[spec.city] / total) * 100),
    }));
  }, [overview.jobs, overview.bookings, applications, postings, users]);

  // Recent combined activities from MongoDB collections
  const recentActivities = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      time: string;
      timestamp: number;
      tone: string;
      type: 'app' | 'user' | 'post';
      onClick: () => void;
    }> = [];

    overview.activities.slice(0, 4).forEach((act) => {
      const dateStr = act.createdAt || '';
      items.push({
        id: `act-${act._id}`,
        title: act.title || 'Platform activity',
        subtitle: act.description || act.type || 'Database event',
        time: formatRelativeTime(dateStr),
        timestamp: new Date(dateStr).getTime() || 0,
        tone: 'bg-teal-50 text-[#0D9488]',
        type: 'app',
        onClick: () => router.push('/admin/dashboard?tab=analytics'),
      });
    });

    applications.slice(0, 4).forEach((app) => {
      const dateStr = app.createdAt || app.submittedAt || '';
      items.push({
        id: `app-${app._id}`,
        title:
          app.status === 'approved'
            ? 'Fundi application approved'
            : app.status === 'rejected'
              ? 'Fundi application rejected'
              : 'New fundi application',
        subtitle: `${app.name} · ${app.skill}`,
        time: formatRelativeTime(dateStr),
        timestamp: new Date(dateStr).getTime() || 0,
        tone: 'bg-teal-50 text-[#0D9488]',
        type: 'app',
        onClick: () => setSelectedApp(app),
      });
    });

    postings.slice(0, 3).forEach((post) => {
      items.push({
        id: `post-${post._id}`,
        title: 'Corporate posting submitted',
        subtitle: `${post.companyName} · ${post.serviceCategory}`,
        time: formatRelativeTime(post.createdAt),
        timestamp: new Date(post.createdAt).getTime() || 0,
        tone: 'bg-blue-50 text-[#1E3A5F]',
        type: 'post',
        onClick: () => setSelectedPost(post),
      });
    });

    users.slice(0, 3).forEach((u) => {
      items.push({
        id: `user-${u._id}`,
        title: `New ${u.role} registered`,
        subtitle: `${u.name} · ${u.email}`,
        time: formatRelativeTime(u.createdAt),
        timestamp: new Date(u.createdAt).getTime() || 0,
        tone: 'bg-orange-50 text-[#F97316]',
        type: 'user',
        onClick: () => selectUser(u),
      });
    });

    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 4);
  }, [overview.activities, applications, postings, users, router]);

  // Upcoming / Pending Queue items
  const upcomingItems = useMemo(() => {
    const queue: Array<{
      id: string;
      day: string;
      month: string;
      title: string;
      subtitle: string;
      onClick: () => void;
    }> = [];

    applications
      .filter((a) => a.status === 'pending')
      .slice(0, 2)
      .forEach((app) => {
        const d = new Date(app.createdAt || app.submittedAt || Date.now());
        queue.push({
          id: `pending-app-${app._id}`,
          day: String(d.getDate()).padStart(2, '0'),
          month: d.toLocaleDateString('en-US', { month: 'short' }),
          title: `Review: ${app.name}`,
          subtitle: `${app.skill} · Pending verification`,
          onClick: () => setSelectedApp(app),
        });
      });

    postings
      .filter((p) => p.status === 'new' || p.postingType === 'internship')
      .slice(0, 2)
      .forEach((post) => {
        const d = new Date(post.preferredStartDate || post.createdAt || Date.now());
        queue.push({
          id: `pending-post-${post._id}`,
          day: Number.isNaN(d.getTime()) ? '01' : String(d.getDate()).padStart(2, '0'),
          month: Number.isNaN(d.getTime())
            ? 'New'
            : d.toLocaleDateString('en-US', { month: 'short' }),
          title: post.companyName,
          subtitle: `${post.serviceCategory} · ${post.location}`,
          onClick: () => setSelectedPost(post),
        });
      });

    return queue.slice(0, 3);
  }, [applications, postings]);

  const selectedApplicationUser = selectedApp
    ? users.find((user) => user.email.toLowerCase() === selectedApp.email.toLowerCase()) ?? null
    : null;
  const selectedCertificates = selectedApp
    ? Array.isArray(selectedApp.certificates) && selectedApp.certificates.length > 0
      ? selectedApp.certificates
      : Array.isArray(selectedApplicationUser?.certificates)
        ? selectedApplicationUser.certificates
        : []
    : [];

  const tabTitles: Record<string, { title: string; description: string }> = {
    overview: {
      title: 'Dashboard overview',
      description: 'A snapshot of users, applications, and activity across FundiWako.',
    },
    users: {
      title: 'User management',
      description: 'Browse and manage client, fundi, and administrator accounts.',
    },
    applications: {
      title: 'Fundi applications',
      description: 'Review new fundi registrations and their submitted profile details.',
    },
    postings: {
      title: 'Marketplace postings',
      description: 'Review and manage company service and recruitment postings.',
    },
    internships: {
      title: 'Internships',
      description: 'Manage internship postings and candidate applications.',
    },
    analytics: {
      title: 'Analytics',
      description: 'Monitor account, verification, and marketplace activity.',
    },
  };
  const currentTab = tabTitles[activeTab] ?? tabTitles.overview;
  const navigateToTab = (tab: string) => {
    router.push(tab === 'overview' ? '/admin/dashboard' : `/admin/dashboard?tab=${tab}`);
  };

  if (status === 'loading' || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-orange-100 border-t-[#F97316]"></div>
          <p className="text-sm font-medium text-slate-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const userRole = (session?.user as { role?: string } | undefined)?.role;
  if (!session || !session.user || userRole !== 'admin') {
    return null;
  }

  const firstName = (session.user.name || 'Admin').trim().split(/\s+/)[0];

  return (
    <div className="admin-dashboard-content space-y-5">
      {/* Welcome / Page Header Banner */}
      {activeTab === 'overview' ? (
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-sm">
          {/* Subtle decorative skyline silhouette on the right */}
          <svg
            viewBox="0 0 420 110"
            className="pointer-events-none absolute bottom-0 right-0 hidden h-28 w-[420px] opacity-[0.09] lg:block"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M0 110 L0 85 L22 85 L22 52 L44 52 L44 74 L68 74 L68 38 L94 38 L94 64 L118 64 L118 22 L146 22 L146 58 L174 58 L174 44 L198 44 L198 76 L224 76 L224 14 L250 14 L250 62 L276 62 L276 36 L304 36 L304 68 L330 68 L330 48 L358 48 L358 78 L388 78 L388 55 L420 55 L420 110 Z"
              fill="#1E3A5F"
            />
          </svg>

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0b1c30] sm:text-[28px]">
                Welcome back, {firstName}! <span aria-hidden="true">👋</span>
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Here&apos;s what&apos;s happening with FundiWako today.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  System Online
                </span>
                <button
                  type="button"
                  onClick={() => void fetchData()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#F97316] hover:text-[#F97316]"
                >
                  <RefreshCw size={13} />
                  Refresh
                </button>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Last updated: {shortTimestampFormatter.format(lastUpdated)}</span>
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              </p>
            </div>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F97316]">
              FundiWako / Admin
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0b1c30]">
              {currentTab.title}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{currentTab.description}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchData()}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#F97316] hover:bg-white hover:text-[#F97316]"
          >
            <RefreshCw size={15} />
            Refresh data
          </button>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-8 right-8 z-50 flex flex-col gap-3">
        {successMessage && (
          <div className="animate-reveal pointer-events-auto flex items-center gap-3 rounded-2xl bg-emerald-500 px-6 py-4 text-white shadow-2xl">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-sm font-bold">
              ✓
            </div>
            <p className="font-semibold">{successMessage}</p>
          </div>
        )}
        {errorMessage && (
          <div className="animate-reveal pointer-events-auto flex items-center gap-3 rounded-2xl bg-rose-500 px-6 py-4 text-white shadow-2xl">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-sm font-bold">
              ✕
            </div>
            <p className="font-semibold">{errorMessage}</p>
          </div>
        )}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 4 KPI Stat Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                id: 'fundis',
                label: 'Total Fundis',
                value: stats.fundis.toLocaleString(),
                trend: `${stats.totalUsers} total users`,
                icon: Users,
                cardBg: 'bg-gradient-to-br from-orange-50 via-amber-50/40 to-white border-orange-100',
                iconBg: 'bg-[#F97316] text-white shadow-orange-500/25',
                sparkColor: '#F97316',
              },
              {
                id: 'jobs',
                label: 'Total Jobs',
                value: (overview.summary.totalJobs + postings.length).toLocaleString(),
                trend: `${overview.summary.totalJobs} marketplace · ${postings.length} corporate`,
                icon: BriefcaseBusiness,
                cardBg: 'bg-gradient-to-br from-blue-50 via-indigo-50/40 to-white border-blue-100',
                iconBg: 'bg-[#1E3A5F] text-white shadow-slate-900/20',
                sparkColor: '#1E3A5F',
              },
              {
                id: 'bookings',
                label: 'Successful Bookings',
                value: overview.summary.successfulBookings.toLocaleString(),
                trend: `${overview.summary.totalBookings} total bookings`,
                icon: BadgeCheck,
                cardBg: 'bg-gradient-to-br from-teal-50 via-emerald-50/40 to-white border-teal-100',
                iconBg: 'bg-[#14B8A6] text-white shadow-teal-500/25',
                sparkColor: '#14B8A6',
              },
              {
                id: 'revenue',
                label: 'Total Revenue',
                value: formatCompactKsh(overview.summary.totalRevenue),
                trend: `${overview.transactions.length} transactions`,
                icon: CreditCard,
                cardBg: 'bg-gradient-to-br from-amber-50 via-orange-50/30 to-white border-amber-100',
                iconBg: 'bg-[#F59E0B] text-white shadow-amber-500/25',
                sparkColor: '#F59E0B',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${item.cardBg}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md ${item.iconBg}`}
                      >
                        <Icon size={22} strokeWidth={2} />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-slate-600">{item.label}</p>
                        <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0b1c30]">
                          {item.value}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-end justify-between">
                    <span className="text-xs font-semibold text-emerald-600">{item.trend}</span>
                    <KpiSparkline color={item.sparkColor} id={item.id} />
                  </div>
                </article>
              );
            })}
          </section>

          {/* Middle Row: Platform Overview Chart | Service Categories | Kenya Map */}
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
            <div className="md:col-span-2 xl:col-span-5">
              <PlatformOverviewChart
                data={monthlyChartData}
                range={chartRange}
                onRangeChange={setChartRange}
              />
            </div>
            <div className="xl:col-span-4">
              <ServiceCategoriesDonut
                categories={serviceCategoriesData}
                totalLabel="Total Items"
                totalValue={overview.jobs.length + overview.bookings.length + applications.length + postings.length}
              />
            </div>
            <div className="xl:col-span-3">
              <KenyaMapCard locations={kenyaLocationsData} />
            </div>
          </section>

          {/* Bottom Row: Recent Activities | Quick Actions | Upcoming & Pending */}
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
            {/* Recent Activities */}
            <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm xl:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0b1c30]">Recent Activities</h3>
                <button
                  type="button"
                  onClick={() => navigateToTab('applications')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#F97316] hover:underline"
                >
                  View All <ArrowRight size={13} />
                </button>
              </div>
              <div className="space-y-3">
                {recentActivities.length > 0 ? (
                  recentActivities.map((activity) => (
                    <button
                      key={activity.id}
                      type="button"
                      onClick={activity.onClick}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-[#F8FAFC]"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activity.tone}`}
                      >
                        {activity.type === 'app' ? (
                          <BadgeCheck size={17} />
                        ) : activity.type === 'post' ? (
                          <Building2 size={17} />
                        ) : (
                          <UserPlus size={17} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#0b1c30]">
                          {activity.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">{activity.subtitle}</p>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-slate-400">
                        {activity.time}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-slate-400">No recent activities yet.</p>
                )}
              </div>
            </div>

            {/* Quick Actions (2x2 tinted grid) */}
            <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm xl:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0b1c30]">Quick Actions</h3>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('admin-open-add-user'))}
                  className="flex flex-col items-start justify-between rounded-xl border border-orange-100 bg-gradient-to-br from-orange-50 to-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F97316] text-white">
                    <UserPlus size={17} />
                  </span>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-[#0b1c30]">Add User</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Create fundi or client</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToTab('applications')}
                  className="flex flex-col items-start justify-between rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
                    <ClipboardList size={17} />
                  </span>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-[#0b1c30]">Review Apps</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {stats.pendingApplications} pending review
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToTab('postings')}
                  className="flex flex-col items-start justify-between rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14B8A6] text-white">
                    <Building2 size={17} />
                  </span>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-[#0b1c30]">Postings</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Manage job posts</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToTab('analytics')}
                  className="flex flex-col items-start justify-between rounded-xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F59E0B] text-white">
                    <ChartNoAxesCombined size={17} />
                  </span>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-[#0b1c30]">View Reports</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Platform analytics</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Upcoming & Pending Queue */}
            <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm md:col-span-2 xl:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0b1c30]">Upcoming & Pending</h3>
                <button
                  type="button"
                  onClick={() => navigateToTab('internships')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#F97316] hover:underline"
                >
                  View All <ArrowRight size={13} />
                </button>
              </div>
              <div className="space-y-3">
                {upcomingItems.length > 0 ? (
                  upcomingItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="flex w-full items-center gap-3.5 rounded-xl p-2 text-left transition hover:bg-[#F8FAFC]"
                    >
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] text-center">
                        <span className="text-sm font-extrabold leading-none text-[#1E3A5F]">
                          {item.day}
                        </span>
                        <span className="mt-0.5 text-[10px] font-semibold uppercase text-slate-500">
                          {item.month}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#0b1c30]">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">{item.subtitle}</p>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
                    <p className="text-sm font-medium text-slate-600">All caught up!</p>
                    <p className="mt-1 text-xs text-slate-400">
                      No pending reviews or upcoming postings right now.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              placeholder="Search users by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#0b1c30] placeholder-slate-400 outline-none focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
            />
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#0b1c30] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="fundi">Fundi</option>
              <option value="client">Client</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Name</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Email</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Phone</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Role</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => (
                    <tr
                      key={user._id}
                      className="cursor-pointer transition-colors hover:bg-orange-50/40"
                      onClick={() => selectUser(user)}
                    >
                      <td className="px-6 py-4 text-sm font-semibold text-[#0b1c30]">{user.name}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{user.email}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{user.phone}</td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.role === 'admin'
                              ? 'bg-orange-100 text-[#EA580C]'
                              : user.role === 'fundi'
                                ? 'bg-teal-100 text-[#0D9488]'
                                : 'bg-blue-100 text-[#1E3A5F]'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.isVerified
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {user.isVerified ? 'Verified' : 'Unverified'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {formatReadableDate(user.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* APPLICATIONS TAB */}
      {activeTab === 'applications' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                <tr>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Name</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Email</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Skill</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Experience</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr
                    key={app._id}
                    className="cursor-pointer transition-colors hover:bg-orange-50/40"
                    onClick={() => setSelectedApp(app)}
                  >
                    <td className="px-6 py-4 text-sm font-semibold text-[#0b1c30]">{app.name}</td>
                    <td className="px-6 py-4 text-sm text-slate-500">{app.email}</td>
                    <td className="px-6 py-4 text-sm text-slate-600">{app.skill}</td>
                    <td className="px-6 py-4 text-sm text-slate-500">{app.experience}</td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          app.status === 'pending'
                            ? 'bg-amber-100 text-amber-700'
                            : app.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {app.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* POSTINGS TAB */}
      {activeTab === 'postings' && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-200/80 px-6 py-5">
              <h2 className="text-lg font-bold text-[#0b1c30]">Company postings</h2>
              <p className="mt-1 text-sm text-slate-500">Review and manage company-submitted service postings.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Company</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Contact</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Service</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Positions</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {postings.map((post) => (
                    <tr
                      key={post._id}
                      className="cursor-pointer transition-colors hover:bg-orange-50/40"
                      onClick={() => setSelectedPost(post)}
                    >
                      <td className="px-6 py-4 text-sm font-semibold text-[#0b1c30]">{post.companyName}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{post.contactName} · {post.contactEmail}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">{post.serviceCategory}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{post.positions}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          post.status === 'new'
                            ? 'bg-blue-100 text-[#1E3A5F]'
                            : post.status === 'reviewed'
                              ? 'bg-amber-100 text-amber-700'
                              : post.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                        }`}>{post.status}</span>
                      </td>
                    </tr>
                  ))}
                  {postings.length === 0 && (
                    <tr><td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">No company postings yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-200/80 px-6 py-5">
              <h2 className="text-lg font-bold text-[#0b1c30]">Client-posted jobs</h2>
              <p className="mt-1 text-sm text-slate-500">Marketplace jobs posted directly by clients ({clientJobs.length} shown).</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Job</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Service</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Location</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Budget</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Proposals</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Posted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientJobs.map((job) => (
                    <tr key={job._id}>
                      <td className="max-w-64 px-6 py-4">
                        <p className="truncate text-sm font-semibold text-[#0b1c30]">{job.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{job.description}</p>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{job.serviceCategory}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{job.location}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                        KES {job.budgetMin.toLocaleString()}–{job.budgetMax.toLocaleString()} / {job.budgetType}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">{job.proposalCount}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          job.status === 'open'
                            ? 'bg-emerald-100 text-emerald-700'
                            : job.status === 'completed'
                              ? 'bg-blue-100 text-blue-700'
                              : job.status === 'awarded'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}>{job.status}</span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-500">
                        {job.createdAt ? formatReadableDate(job.createdAt) : '—'}
                      </td>
                    </tr>
                  ))}
                  {clientJobs.length === 0 && (
                    <tr><td colSpan={7} className="px-6 py-8 text-center text-sm text-slate-500">No client-posted jobs yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* INTERNSHIPS TAB */}
      {activeTab === 'internships' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#0b1c30]">Internship overview</h3>
                <p className="text-sm text-slate-500">
                  Review internship posts and the candidates who applied.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-1.5 text-sm font-semibold text-[#1E3A5F]">
                  Internship posts: {stats.internshipPostings}
                </span>
                <span className="inline-flex items-center rounded-full border border-orange-200 bg-orange-50 px-4 py-1.5 text-sm font-semibold text-[#EA580C]">
                  Applications: {stats.internshipApplications}
                </span>
              </div>
            </div>
          </div>

          <InstitutionStudentChart
            data={institutionStudentCounts}
            selectedInstitution={filterInstitution}
            onSelectInstitution={setFilterInstitution}
          />

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h3 className="text-lg font-bold text-[#0b1c30]">Create a new internship posting</h3>
              <p className="mt-1 text-sm text-slate-500">
                Submit an internship posting directly from the admin dashboard.
              </p>
            </div>
            <CorporateRecruitmentForm onSuccess={fetchData} />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Company</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Category</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Location</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Positions</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {postings
                    .filter((post) => post.postingType === 'internship')
                    .map((post) => (
                      <tr key={post._id} className="transition-colors hover:bg-orange-50/40">
                        <td className="px-6 py-4 text-sm font-semibold text-[#0b1c30]">{post.companyName}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{post.serviceCategory}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{post.location}</td>
                        <td className="px-6 py-4 text-sm text-slate-500">{post.positions}</td>
                        <td className="px-6 py-4 text-sm">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              post.status === 'new'
                                ? 'bg-blue-100 text-[#1E3A5F]'
                                : post.status === 'reviewed'
                                  ? 'bg-amber-100 text-amber-700'
                                  : post.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {post.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0b1c30]">Student applications</h3>
                <p className="text-xs text-slate-500">
                  {filteredInternshipApplications.length} application{filteredInternshipApplications.length === 1 ? '' : 's'}
                  {filterInstitution ? ` from ${filterInstitution}` : ''}
                </p>
              </div>
              <label className="flex items-center gap-3 text-sm font-medium text-slate-600">
                <span>TVET institution</span>
                <select
                  value={filterInstitution}
                  onChange={(event) => setFilterInstitution(event.target.value)}
                  aria-label="Filter student applications by TVET institution"
                  className="max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0b1c30] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-orange-100"
                >
                  <option value="">All institutions</option>
                  {institutionStudentCounts.map(({ institution, count }) => (
                    <option key={institution} value={institution}>
                      {institution} ({count} students)
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-[#F8FAFC]">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Applicant</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Email</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Company</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Institution</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Year</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInternshipApplications.map((app) => (
                    <tr
                      key={app._id}
                      className="cursor-pointer transition-colors hover:bg-orange-50/40"
                      onClick={() => setSelectedInternshipApplication(app)}
                    >
                      <td className="px-6 py-4 text-sm font-semibold text-[#0b1c30]">{app.applicantName}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{app.applicantEmail}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{app.postingCompany}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{app.institution}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{app.yearOfStudy}</td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                            app.status === 'submitted'
                              ? 'bg-slate-100 text-slate-700'
                              : app.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredInternshipApplications.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-sm text-slate-500">
                        {filterInstitution
                          ? `No student applications from ${filterInstitution}.`
                          : 'No student applications yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h3 className="mb-6 text-lg font-bold text-[#0b1c30]">User Distribution</h3>
            <div className="flex flex-col gap-5">
              {[
                { label: 'Fundis', count: stats.fundis, color: 'bg-[#14B8A6]', barBg: 'bg-teal-50' },
                { label: 'Clients', count: stats.clients, color: 'bg-[#1E3A5F]', barBg: 'bg-blue-50' },
                {
                  label: 'Admins',
                  count: Math.max(0, stats.totalUsers - stats.fundis - stats.clients),
                  color: 'bg-[#F97316]',
                  barBg: 'bg-orange-50',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="font-medium text-slate-600">{item.label}</span>
                    <span className="font-bold text-[#0b1c30]">{item.count}</span>
                  </div>
                  <div className={`h-3 w-full overflow-hidden rounded-full ${item.barBg}`}>
                    <div
                      className={`${item.color} h-full rounded-full transition-all duration-700`}
                      style={{
                        width: `${stats.totalUsers ? (item.count / stats.totalUsers) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h3 className="mb-6 text-lg font-bold text-[#0b1c30]">Platform Health</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Verification Rate
                </p>
                <div className="mt-2 flex items-end gap-2">
                  <p className="text-3xl font-black text-[#0b1c30]">{verificationRate}%</p>
                  <span className="mb-1 text-xs font-bold text-emerald-600">
                    {stats.verified}/{stats.totalUsers}
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Approval Rate
                </p>
                <div className="mt-2 flex items-end gap-2">
                  <p className="text-3xl font-black text-[#0b1c30]">
                    {applications.length
                      ? Math.round((stats.approvedApplications / applications.length) * 100)
                      : 0}
                    %
                  </p>
                  <span className="mb-1 text-xs font-bold text-[#F97316]">
                    {stats.approvedApplications} approved
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USER DETAILS MODAL */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-2xl font-bold text-[#0b1c30]">User Details</h2>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close user details"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {Object.entries(selectedUser)
                .filter(([key]) => !hiddenUserFields.has(key))
                .map(([key, value]) => (
                  <div key={key} className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{formatDetailLabel(key)}</p>
                    <p className="wrap-break-word font-semibold text-[#0b1c30]">
                      {formatDetailValue(value, key)}
                    </p>
                  </div>
                ))}
            </div>
            <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => deleteUser(selectedUser)}
                disabled={deletingUserId === selectedUser._id}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {deletingUserId === selectedUser._id ? 'Deleting...' : 'Delete user'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CORPORATE POSTING DETAILS MODAL */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[#0b1c30]">{selectedPost.companyName}</h2>
                <p className="text-sm text-slate-500">
                  {selectedPost.serviceCategory} · {selectedPost.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close posting details"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Contact Name</p>
                <p className="font-semibold text-[#0b1c30]">{selectedPost.contactName}</p>
              </div>
              <div>
                <p className="text-slate-500">Contact Email</p>
                <p className="font-semibold text-[#0b1c30]">{selectedPost.contactEmail}</p>
              </div>
              <div>
                <p className="text-slate-500">Phone</p>
                <p className="font-semibold text-[#0b1c30]">{selectedPost.contactPhone}</p>
              </div>
              <div>
                <p className="text-slate-500">Positions</p>
                <p className="font-semibold text-[#0b1c30]">{selectedPost.positions}</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-[#F8FAFC] p-4 text-sm text-slate-700">
              {selectedPost.description}
            </div>
            <div className="mt-6 flex gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => updatePostingStatus(selectedPost._id, 'approved')}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => updatePostingStatus(selectedPost._id, 'rejected')}
                className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INTERNSHIP APPLICATION MODAL */}
      {selectedInternshipApplication && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-2xl font-bold text-[#0b1c30]">Internship Application</h2>
              <button
                type="button"
                onClick={() => setSelectedInternshipApplication(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-500">Applicant</p>
                <p className="font-semibold text-[#0b1c30]">
                  {selectedInternshipApplication.applicantName}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Email</p>
                <p className="font-semibold text-[#0b1c30]">
                  {selectedInternshipApplication.applicantEmail}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Phone</p>
                <p className="font-semibold text-[#0b1c30]">
                  {selectedInternshipApplication.applicantPhone || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Institution</p>
                <p className="font-semibold text-[#0b1c30]">
                  {selectedInternshipApplication.institution}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <p>
                <span className="text-slate-500">Posting:</span>{' '}
                {selectedInternshipApplication.postingCompany}
              </p>
              <p>
                <span className="text-slate-500">Area of interest:</span>{' '}
                {selectedInternshipApplication.areaOfInterest || 'Not provided'}
              </p>
              <p>
                <span className="text-slate-500">Motivation:</span>{' '}
                {selectedInternshipApplication.motivation || 'Not provided'}
              </p>
              {selectedInternshipApplication.resumeUrl && (
                <a
                  href={selectedInternshipApplication.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-semibold text-[#F97316] hover:underline"
                >
                  Open resume / portfolio
                </a>
              )}
            </div>
            <div className="mt-6 flex gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() =>
                  updateInternshipApplicationStatus(selectedInternshipApplication._id, 'approved')
                }
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() =>
                  updateInternshipApplicationStatus(selectedInternshipApplication._id, 'rejected')
                }
                className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FUNDI APPLICATION DETAILS MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-2xl font-bold text-[#0b1c30]">Application Details</h2>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close application details"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {Object.entries(selectedApp)
                .filter(([key]) => key !== '_id' && key !== 'certificates')
                .map(([key, value]) => (
                  <div key={key} className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{formatDetailLabel(key)}</p>
                    <p className="wrap-break-word font-semibold text-[#0b1c30]">
                      {formatDetailValue(value, key)}
                    </p>
                  </div>
                ))}
            </div>
            <section className="mt-6 border-t border-slate-200 pt-4">
              <h3 className="mb-3 text-lg font-semibold text-[#0b1c30]">Submitted certificates</h3>
              {selectedCertificates.length > 0 ? (
                <ul className="space-y-2">
                  {selectedCertificates.map((certificate, index) => {
                    const isStoredCertificate = typeof certificate === 'object' && certificate !== null;
                    const filename = isStoredCertificate ? certificate.filename : certificate;
                    const href = isStoredCertificate
                      ? `/api/admin/applications/${encodeURIComponent(selectedApp._id)}/certificates/${encodeURIComponent(certificate.id)}`
                      : /^https?:\/\//i.test(certificate) || certificate.startsWith('/')
                        ? certificate
                        : null;

                    return (
                      <li key={isStoredCertificate ? certificate.id : `${certificate}-${index}`}>
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0b1c30] transition-colors hover:border-[#F97316]"
                          >
                            <FileText size={16} aria-hidden="true" />
                            <span className="break-all">{filename || `Certificate ${index + 1}`}</span>
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-sm text-slate-500">{filename}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">
                  No certificates were submitted with this application.
                </p>
              )}
            </section>
            <section className="mt-6 border-t border-slate-200 pt-4">
              <h3 className="mb-4 text-lg font-semibold text-[#0b1c30]">
                Account details from the user record
              </h3>
              {selectedApplicationUser ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {Object.entries(selectedApplicationUser)
                    .filter(([key]) => !hiddenUserFields.has(key) && key !== 'certificates')
                    .map(([key, value]) => (
                      <div key={key} className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">{formatDetailLabel(key)}</p>
                        <p className="wrap-break-word font-semibold text-[#0b1c30]">
                          {formatDetailValue(value, key)}
                        </p>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No matching user account was found for this application.
                </p>
              )}
            </section>
            {selectedApp.status === 'pending' && (
              <div className="mt-6 flex gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => updateApplicationStatus(selectedApp._id, 'approved')}
                  className="flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => updateApplicationStatus(selectedApp._id, 'rejected')}
                  className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
