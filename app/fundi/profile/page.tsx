'use client';

import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import PortfolioGallery from '../../components/PortfolioGallery';
import FundiCertificatesSection from '../../components/FundiCertificatesSection';
import ReviewSection from '../../components/ReviewSection';
import { FUNDI_SERVICE_CATALOG } from '@/lib/serviceCatalog';

const SKILL_SUGGESTIONS = FUNDI_SERVICE_CATALOG.map((service) => service.title);

interface FundiProfile {
    _id?: string;
    name: string;
    email: string;
    phone: string;
    skill: string;
    skills?: string[];
    experience: string;
    description: string;
    location: string;
    neighborhood: string;
    availability?: string;
    hourlyRate?: string;
    tvetInstitution?: string;
    reasonForJoining?: string;
    photoURL?: string;
    isVerified: boolean;
    profileViews?: number;
    contactClicks?: number;
    notifications?: any[];
    showcasePhotos?: string[];
}

export default function FundiProfile() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [profileData, setProfileData] = useState<FundiProfile | null>(null);
    const [isSavingStatus, setIsSavingStatus] = useState(false);
    const [formData, setFormData] = useState<FundiProfile>({
        name: '',
        email: '',
        phone: '',
        skill: '',
        skills: [],
        experience: '',
        description: '',
        location: '',
        neighborhood: '',
        availability: 'flexible',
        hourlyRate: '',
        tvetInstitution: '',
        reasonForJoining: '',
        photoURL: undefined,
        showcasePhotos: [],
        isVerified: false,
        profileViews: 0,
        contactClicks: 0,
        notifications: [],
    });
    const [newSkill, setNewSkill] = useState('');
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [photoFile, setPhotoFile] = useState<File | null>(null);
    const [showSkillSuggestions, setShowSkillSuggestions] = useState(false);

    useEffect(() => {
        if (status === 'loading') return;

        if (!session || !session.user) {
            router.push('/auth');
            return;
        }

        const userRole = (session?.user as any)?.role;
        if (userRole !== 'fundi') {
            router.push('/');
            return;
        }

        fetchProfileData();
    }, [session, status, router]);

    const fetchProfileData = async () => {
        try {
            const res = await fetch('/api/fundi/profile');
            if (res.ok) {
                const data = await res.json();
                const mergedData = {
                    name: data.name || (session?.user as any)?.name || '',
                    email: data.email || (session?.user as any)?.email || '',
                    phone: data.phone || '',
                    skill: data.skill || '',
                    skills: data.skills || (data.skill ? [data.skill] : []),
                    experience: data.experience || '',
                    description: data.description || '',
                    location: data.location || '',
                    neighborhood: data.neighborhood || '',
                    availability: data.availability || 'flexible',
                    hourlyRate: data.hourlyRate || '',
                    tvetInstitution: data.tvetInstitution || '',
                    reasonForJoining: data.reasonForJoining || '',
                    photoURL: data.photoURL || undefined,
                    showcasePhotos: data.showcasePhotos || [],
                    isVerified: data.isVerified ?? false,
                    profileViews: data.profileViews || 0,
                    contactClicks: data.contactClicks || 0,
                    notifications: data.notifications || [],
                };

                setProfileData(mergedData as FundiProfile);
                setFormData(mergedData as FundiProfile);
            } else {
                // fallback to session data if profile not found
                const fallback = {
                    name: (session?.user as any)?.name || '',
                    email: (session?.user as any)?.email || '',
                    phone: '',
                    skill: '',
                    skills: [],
                    experience: '',
                    description: '',
                    location: '',
                    neighborhood: '',
                    availability: 'flexible',
                    hourlyRate: '',
                    tvetInstitution: '',
                    reasonForJoining: '',
                    photoURL: undefined,
                    showcasePhotos: [],
                    isVerified: false,
                    profileViews: 0,
                    contactClicks: 0,
                    notifications: [],
                };
                setProfileData(fallback);
                setFormData(fallback);
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
            setProfileData({
                name: (session?.user as any)?.name || '',
                email: (session?.user as any)?.email || '',
                phone: '',
                skill: '',
                skills: [],
                experience: '',
                description: '',
                location: '',
                neighborhood: '',
                availability: 'flexible',
                hourlyRate: '',
                tvetInstitution: '',
                reasonForJoining: '',
                photoURL: undefined,
                isVerified: false,
                profileViews: 0,
                contactClicks: 0,
                notifications: [],
            });
            setFormData({
                name: (session?.user as any)?.name || '',
                email: (session?.user as any)?.email || '',
                phone: '',
                skill: '',
                skills: [],
                experience: '',
                description: '',
                location: '',
                neighborhood: '',
                availability: 'flexible',
                hourlyRate: '',
                tvetInstitution: '',
                reasonForJoining: '',
                photoURL: undefined,
                isVerified: false,
                profileViews: 0,
                contactClicks: 0,
                notifications: [],
            });
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Check file size (max 2MB)
            if (file.size > 2 * 1024 * 1024) {
                setErrorMessage('Image size must be less than 2MB');
                return;
            }

            setPhotoFile(file);
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64 = reader.result as string;
                setPhotoPreview(base64);

                // If not in editing mode, ask if they want to save it immediately
                if (!isEditing) {
                    if (confirm('Update profile picture?')) {
                        await savePhotoOnly(base64);
                    } else {
                        setPhotoPreview(null);
                        setPhotoFile(null);
                    }
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleShowcasePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const validFiles = files.filter(file => file.size <= 5 * 1024 * 1024);

        if (validFiles.length !== files.length) {
            setErrorMessage('Some images were too large. Max size is 5MB each.');
        }

        const remainingSlots = Math.max(0, 6 - (formData.showcasePhotos || []).length);
        const selectedFiles = validFiles.slice(0, remainingSlots);
        if (selectedFiles.length < validFiles.length) {
            setErrorMessage('You can upload up to 6 showcase images.');
        }

        const previews: string[] = [];

        await Promise.all(selectedFiles.map((file) => new Promise<void>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64 = reader.result as string;
                previews.push(base64);
                resolve();
            };
            reader.onerror = () => resolve();
            reader.readAsDataURL(file);
        })));

        setFormData(prev => ({
            ...prev,
            showcasePhotos: [...(prev.showcasePhotos || []), ...previews]
        }));
    };

    const removeShowcasePhoto = (index: number) => {
        setFormData(prev => ({
            ...prev,
            showcasePhotos: prev.showcasePhotos?.filter((_, i) => i !== index) || []
        }));
    };

    const savePhotoOnly = async (photoURL: string) => {
        setSaving(true);
        setErrorMessage('');
        setSuccessMessage('');

        try {
            const res = await fetch('/api/fundi/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ photoURL }),
                credentials: 'include'
            });

            if (res.ok) {
                const updated = await res.json();
                setProfileData(updated);
                setFormData(updated);
                setPhotoPreview(null);
                setPhotoFile(null);
                setSuccessMessage('Profile picture updated!');
                setTimeout(() => setSuccessMessage(''), 3000);
            } else {
                const error = await res.json();
                setErrorMessage(error.error || 'Failed to update photo');
            }
        } catch (error) {
            console.error('Error saving photo:', error);
            setErrorMessage('Error saving photo');
        } finally {
            setSaving(false);
        }
    };

    const saveStatusOnly = async (newStatus: string) => {
        setIsSavingStatus(true);
        setErrorMessage('');
        setSuccessMessage('');

        try {
            const res = await fetch('/api/fundi/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ availability: newStatus }),
                credentials: 'include'
            });

            if (res.ok) {
                const updated = await res.json();
                setProfileData(updated);
                setFormData(updated);
                setSuccessMessage('Availability updated!');
                setTimeout(() => setSuccessMessage(''), 3000);
            } else {
                const error = await res.json();
                setErrorMessage(error.error || 'Failed to update status');
            }
        } catch (error) {
            console.error('Error updating status:', error);
            setErrorMessage('Error updating status');
        } finally {
            setIsSavingStatus(false);
        }
    };

    const addSkill = (value = newSkill) => {
        const skillToAdd = value.trim();
        if (skillToAdd && !formData.skills?.some((skill) => skill.toLowerCase() === skillToAdd.toLowerCase())) {
            setFormData(prev => ({
                ...prev,
                skills: [...(prev.skills || []), skillToAdd]
            }));
            setNewSkill('');
        }
    };

    const removeSkill = (skillToRemove: string) => {
        setFormData(prev => ({
            ...prev,
            skill: prev.skills?.filter(s => s !== skillToRemove)[0] || '',
            skills: prev.skills?.filter(s => s !== skillToRemove) || []
        }));
    };

    const saveProfile = async () => {
        const requiredFields: Array<[keyof FundiProfile, string]> = [
            ['name', 'Full name'],
            ['phone', 'Phone'],
            ['skill', 'Primary skill'],
            ['experience', 'Experience level'],
            ['description', 'About you'],
            ['location', 'Location'],
            ['neighborhood', 'Neighborhood'],
        ];
        const missingFields = requiredFields
            .filter(([field]) => !String(formData[field] || '').trim())
            .map(([, label]) => label);

        if (missingFields.length > 0) {
            setErrorMessage(`Please complete the required fields: ${missingFields.join(', ')}.`);
            return;
        }

        setSaving(true);
        setErrorMessage('');
        setSuccessMessage('');

        try {
            const updateData = {
                ...formData,
                skill: formData.skills?.[0] || formData.skill,
                skills: formData.skills || [],
                photoURL: photoPreview || profileData?.photoURL || undefined,
                showcasePhotos: formData.showcasePhotos || profileData?.showcasePhotos || []
            };

            const res = await fetch('/api/fundi/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updateData),
                credentials: 'include'
            });

            if (res.ok) {
                const updated = await res.json();
                setProfileData(updated);
                setFormData(updated);
                setIsEditing(false);
                setPhotoPreview(null);
                setPhotoFile(null);
                setSuccessMessage('Profile updated successfully!');
                setTimeout(() => setSuccessMessage(''), 3000);
            } else {
                const error = await res.json();
                setErrorMessage(error.error || 'Failed to update profile');
            }
        } catch (error) {
            console.error('Error saving profile:', error);
            setErrorMessage('Error saving profile');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-50 flex items-center justify-center pt-20">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading your profile...</p>
                </div>
            </div>
        );
    }

    const user = session?.user as any;
    const combinedProfile = profileData || {
        name: user?.name || '',
        email: user?.email || '',
        phone: '',
        skill: '',
        skills: [],
        experience: '',
        description: '',
        location: '',
        neighborhood: '',
        availability: 'flexible',
        hourlyRate: '',
        tvetInstitution: '',
        reasonForJoining: '',
        photoURL: undefined,
        isVerified: false,
        profileViews: 0,
        contactClicks: 0,
        notifications: [],
    };

    const displayData = isEditing ? formData : combinedProfile;
    const publicProfileId = profileData?._id || (displayData as FundiProfile)._id;

    return (
        <div className="min-h-screen bg-gray-50 pt-20 pb-20">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 px-8 py-4">
                    <div className="flex justify-between items-center">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">Your Professional Profile</h1>
                            <p className="text-gray-600 text-sm">Manage and showcase your skills</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            {!isEditing && (
                                <button
                                    onClick={() => {
                                        setIsEditing(true);
                                        setFormData(profileData || formData);
                                    }}
                                    className="w-full sm:w-auto px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-full transition-colors text-sm font-medium"
                                >
                                    <span className="inline-flex items-center gap-2">
                                        Edit Profile
                                        <Pencil size={16} aria-hidden="true" />
                                    </span>
                                </button>
                            )}
                            {isEditing && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormData(profileData || formData);
                                            setPhotoPreview(null);
                                            setPhotoFile(null);
                                            setErrorMessage('');
                                            setIsEditing(false);
                                        }}
                                        className="w-full sm:w-auto px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-full transition-colors text-sm font-medium"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={saveProfile}
                                        disabled={saving}
                                        className="w-full sm:w-auto px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-full transition-colors text-sm font-medium"
                                    >
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={() => signOut()}
                                className="w-full sm:w-auto px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors text-sm font-medium"
                            >
                                Sign Out
                            </button>
                            {publicProfileId && (
                                <a
                                    href={`/fundi/public/${publicProfileId}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full transition-colors text-sm font-medium"
                                >
                                    Public Profile
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Messages */}
                    {successMessage && (
                        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg mt-4">
                            {successMessage}
                        </div>
                    )}
                    {errorMessage && (
                        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg mt-4">
                            {errorMessage}
                        </div>
                    )}
                </div>

                {!isEditing ? (
                    // View Mode - LinkedIn Style
                    <div className="bg-white shadow-sm">
                        {/* Cover Photo */}
                        <div className="h-48 bg-gradient-to-r from-primary-600 to-secondary-600 relative">
                            <div className="absolute inset-0 bg-black/20"></div>
                            {/* Decorative elements */}
                            <div className="absolute top-4 right-4 text-white/30">
                                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.84L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.84l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z"></path>
                                </svg>
                            </div>
                        </div>

                        {/* Profile Header */}
                        <div className="px-8 pb-6">
                            <div className="flex flex-col md:flex-row md:items-end md:justify-between -mt-16 relative z-10">
                                {/* Profile Picture */}
                                <div className="flex-shrink-0 mb-4 md:mb-0 relative group">
                                    <input
                                        type="file"
                                        id="quick-photo-change"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={handlePhotoChange}
                                    />
                                    <div className="relative">
                                        {displayData?.photoURL ? (
                                            <img
                                                src={displayData.photoURL}
                                                alt={displayData.name}
                                                className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
                                            />
                                        ) : (
                                            <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary-100 to-secondary-100 flex items-center justify-center border-4 border-white shadow-lg">
                                                <span className="text-4xl">👤</span>
                                            </div>
                                        )}

                                        {/* Camera Overlay */}
                                        <label
                                            htmlFor="quick-photo-change"
                                            className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity"
                                        >
                                            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                        </label>
                                    </div>

                                    {saving && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-white/60 rounded-full">
                                            <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
                                        </div>
                                    )}
                                </div>

                                {/* Profile Actions */}
                                <div className="flex gap-2 mb-4 md:mb-0">
                                    <button
                                        onClick={() => signOut()}
                                        className="px-6 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition-colors font-medium"
                                    >
                                        Sign Out
                                    </button>
                                    {publicProfileId && (
                                        <a
                                            href={`/fundi/public/${publicProfileId}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-full transition-colors font-medium"
                                        >
                                            Public Profile
                                        </a>
                                    )}
                                </div>
                            </div>

                            {/* Profile Info */}
                            <div className="mt-4">
                                <h1 className="text-3xl font-bold text- black-900 mb-1">{displayData?.name}</h1>
                                <p className="text-xl text-gray-600 mb-2">{displayData?.skill}</p>
                                <div className="flex items-center gap-4 text-gray-500 mb-3">
                                    <span>{displayData?.location}, {displayData?.neighborhood}</span>
                                    <span>•</span>
                                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${displayData?.isVerified ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                        {displayData?.isVerified ? 'Verified Professional' : 'Pending Verification'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 text-gray-500">
                                    <span>{displayData?.experience} of experience</span>
                                    <span>•</span>
                                    <span>Available: {displayData?.availability}</span>
                                </div>
                            </div>
                        </div>

                        {/* Main Content Grid */}
                        <div className="px-4 sm:px-8 pb-8">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Left Column */}
                                <div className="lg:col-span-2 space-y-6">
                                    {/* About Section */}
                                    {displayData?.description && (
                                        <div className="bg-white border border-gray-200 rounded-lg p-6">
                                            <h2 className="text-xl font-semibold text-gray-900 mb-4">About</h2>
                                            <p className="text-gray-700 leading-relaxed">{displayData.description}</p>
                                        </div>
                                    )}

                                    {/* Experience Section */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Experience</h2>
                                        <div className="space-y-4">
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                                    <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m8 0V8a2 2 0 01-2 2H8a2 2 0 01-2-2V6m8 0H8" />
                                                    </svg>
                                                </div>
                                                <div className="flex-1">
                                                    <h3 className="font-semibold text-gray-900">{displayData?.skill}</h3>
                                                    <p className="text-gray-600">{displayData?.experience}</p>
                                                    {displayData?.tvetInstitution && (
                                                        <p className="text-sm text-gray-500 mt-1">{displayData.tvetInstitution}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Skills Section */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Skills</h2>
                                        <div className="flex flex-wrap gap-2">
                                            {displayData?.skills && displayData.skills.length > 0 ? (
                                                displayData.skills.map((skill, idx) => (
                                                    <span key={idx} className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-sm font-medium border border-primary-200">
                                                        {skill}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-sm">
                                                    {displayData?.skill || 'No skills specified'}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Portfolio - Owner Mode */}
                                    {publicProfileId && (
                                        <PortfolioGallery fundiId={publicProfileId} isOwner={true} />
                                    )}

                                    {/* Certificates - Owner Mode */}
                                    <FundiCertificatesSection />
                                </div>

                                {/* Right Column */}
                                <div className="space-y-6">
                                    {/* Contact Info */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Contact Information</h2>
                                        <div className="space-y-3">
                                            <div className="flex items-center gap-3">
                                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                </svg>
                                                <span className="text-gray-700">{displayData?.email}</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                                </svg>
                                                <span className="text-gray-700">{displayData?.phone || 'Not provided'}</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span className="text-gray-700">{displayData?.location}, {displayData?.neighborhood}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Performance Stats */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <h2 className="text-xl font-semibold text-gray-900 mb-4 font-heading">Profile Performance</h2>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-primary-50 p-4 rounded-xl border border-primary-100 group">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <span className="text-2xl group-hover:scale-110 transition-transform">👁️</span>
                                                    <span className="text-xs font-bold text-black-600 uppercase tracking-wider">Views</span>
                                                </div>
                                                <p className="text-3xl font-black text-black">{combinedProfile.profileViews || 0}</p>
                                                <p className="text-[10px] text-primary-600 mt-1">Total profile visits</p>
                                            </div>
                                            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 group">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <span className="text-2xl group-hover:scale-110 transition-transform">📞</span>
                                                    <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Leads</span>
                                                </div>
                                                <p className="text-3xl font-black text-emerald-900">{combinedProfile.contactClicks || 0}</p>
                                                <p className="text-[10px] text-emerald-600 mt-1">Contact information clicks</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Notifications Section */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <div className="flex justify-between items-center mb-4">
                                            <h2 className="text-xl font-semibold text-gray-900 font-heading">Notifications</h2>
                                            {combinedProfile.notifications && combinedProfile.notifications.filter((n: any) => !n.isRead).length > 0 && (
                                                <span className="bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                                                    {combinedProfile.notifications.filter((n: any) => !n.isRead).length} NEW
                                                </span>
                                            )}
                                        </div>
                                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                            {combinedProfile.notifications && combinedProfile.notifications.length > 0 ? (
                                                combinedProfile.notifications.map((notif: any, i: number) => (
                                                    <div key={notif._id || i} className={`p-3 rounded-xl border transition-all ${notif.isRead ? 'bg-gray-50 border-gray-100' : 'bg-white border-primary-100 shadow-sm'}`}>
                                                        <div className="flex items-start gap-3">
                                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${notif.type === 'contact' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'}`}>
                                                                {notif.type === 'contact' ? '📞' : 'ℹ️'}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <p className={`text-sm ${notif.isRead ? 'text-gray-600' : 'text-gray-900 font-medium'}`}>
                                                                    {notif.message}
                                                                </p>
                                                                {notif.createdAt && (
                                                                    <p className="text-[10px] text-gray-400 mt-1">
                                                                        {new Date(notif.createdAt).toLocaleDateString()} at {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            {!notif.isRead && (
                                                                <div className="w-2 h-2 bg-primary-500 rounded-full shrink-0 mt-2 animate-pulse"></div>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="text-center py-8">
                                                    <div className="text-4xl mb-2 opacity-20">📭</div>
                                                    <p className="text-gray-400 text-sm">No notifications yet.</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Availability Status */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <div className="flex justify-between items-center mb-4">
                                            <h2 className="text-xl font-semibold text-gray-900">Availability</h2>
                                            {isSavingStatus && (
                                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600"></div>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <select
                                                disabled={isSavingStatus}
                                                value={displayData?.availability || 'flexible'}
                                                onChange={(e) => saveStatusOnly(e.target.value)}
                                                className={`w-full appearance-none px-4 py-2 rounded-lg border-2 font-medium transition-all cursor-pointer ${displayData?.availability === 'available' || displayData?.availability === 'Available Now'
                                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                                    : displayData?.availability === 'busy' || displayData?.availability === 'Busy'
                                                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                                                        : 'bg-amber-50 border-amber-200 text-amber-700'
                                                    }`}
                                            >
                                                <option value="available">Available Now</option>
                                                <option value="busy">Busy / Fully Booked</option>
                                                <option value="flexible">Flexible / Contact me</option>
                                                <option value="available-soon">Available in 1-2 days</option>
                                            </select>
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </div>
                                        </div>
                                        <p className="mt-2 text-xs text-gray-500">
                                            Quickly update your status to let customers know if you're ready for new jobs.
                                        </p>
                                    </div>

                                    {/* Verification Status */}
                                    <div className="bg-white border border-gray-200 rounded-lg p-6">
                                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Verification Status</h2>
                                        <div className="flex items-center gap-3">
                                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-sm ${displayData?.isVerified ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'}`}>
                                                {displayData?.isVerified ? '✓' : '⏳'}
                                            </div>
                                            <span className="text-gray-700">
                                                {displayData?.isVerified ? 'Verified Professional' : 'Awaiting Admin Verification'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Reviews - Live Data */}
                                    {publicProfileId && (
                                        <ReviewSection fundiId={publicProfileId} fundiName={displayData?.name || ''} />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    // Edit Mode - LinkedIn Style
                    <div className="bg-white shadow-sm mt-6">
                        <div className="px-8 py-6 border-b border-gray-200">
                            <h2 className="text-2xl font-semibold text-gray-900">Edit Profile</h2>
                            <p className="text-gray-600 mt-1">Update your professional information</p>
                        </div>
                        <div className="px-8 py-6">
                            {/* Profile Photo Section */}
                            <div className="mb-8">
                                <label className="block text-lg font-semibold text-gray-900 mb-4">Profile Photo</label>
                                <div className="flex items-center gap-6">
                                    <div className="flex-shrink-0">
                                        {photoPreview || displayData?.photoURL ? (
                                            <img
                                                src={photoPreview || displayData?.photoURL}
                                                alt="Preview"
                                                className="w-24 h-24 rounded-full object-cover border-4 border-gray-200"
                                            />
                                        ) : (
                                            <div className="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center border-4 border-gray-200">
                                                <span className="text-2xl">📷</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handlePhotoChange}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        />
                                        <p className="text-sm text-gray-500 mt-2">Supported formats: JPG, PNG, GIF (Max 2MB)</p>
                                    </div>
                                </div>
                            </div>

                            <div className="mb-8">
                                <label className="block text-lg font-semibold text-gray-900 mb-4">Showcase Photos</label>
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {(formData.showcasePhotos || []).map((photo, index) => (
                                            <div key={index} className="relative rounded-3xl overflow-hidden border border-gray-200 bg-gray-50">
                                                <img src={photo} alt={`Showcase ${index + 1}`} className="w-full h-32 object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => removeShowcasePhoto(index)}
                                                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-gray-800 hover:bg-white transition-colors flex items-center justify-center shadow"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                        {(formData.showcasePhotos || []).length === 0 && (
                                            <div className="col-span-full rounded-3xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center text-sm text-gray-500">
                                                Add photos to show clients your best work.
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            multiple
                                            onChange={handleShowcasePhotosChange}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        />
                                        <p className="text-sm text-gray-500 mt-2">Upload up to 6 showcase images (5MB max each) for your public profile.</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Personal Information */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        disabled
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 cursor-not-allowed"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Primary Skill</label>
                                    <input
                                        type="text"
                                        name="skill"
                                        value={formData.skill}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., Plumbing"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Experience Level</label>
                                    <input
                                        type="text"
                                        name="experience"
                                        value={formData.experience}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., 5+ years"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Hourly Rate (KES)</label>
                                    <input
                                        type="number"
                                        name="hourlyRate"
                                        value={formData.hourlyRate}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., 500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
                                    <input
                                        type="text"
                                        name="location"
                                        value={formData.location}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., Nairobi"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Neighborhood</label>
                                    <input
                                        type="text"
                                        name="neighborhood"
                                        value={formData.neighborhood}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., Westlands"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Availability</label>
                                    <select
                                        name="availability"
                                        value={formData.availability}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    >
                                        <option value="flexible">Flexible</option>
                                        <option value="fulltime">Full Time</option>
                                        <option value="parttime">Part Time</option>
                                        <option value="weekends">Weekends Only</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">TVET Institution (Optional)</label>
                                    <input
                                        type="text"
                                        name="tvetInstitution"
                                        value={formData.tvetInstitution}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        placeholder="e.g., Technical Training Institute"
                                    />
                                </div>
                            </div>

                            {/* Skills Section */}
                            <div className="mt-8">
                                <label className="block text-sm font-medium text-gray-700 mb-4">Skills & Expertise</label>
                                <div className="relative">
                                    <div className="flex gap-2 mb-4">
                                        <div className="flex-1 relative">
                                            <input
                                                type="text"
                                                value={newSkill}
                                                onChange={(e) => setNewSkill(e.target.value)}
                                                onKeyPress={(e) => e.key === 'Enter' && addSkill()}
                                                onFocus={() => setShowSkillSuggestions(true)}
                                                onBlur={() => setTimeout(() => setShowSkillSuggestions(false), 200)}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                                placeholder="Add a skill (e.g., Plumbing, Electrical)"
                                            />
                                            {showSkillSuggestions && newSkill && (
                                                <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                                                    {SKILL_SUGGESTIONS
                                                        .filter(skill =>
                                                            skill.toLowerCase().includes(newSkill.toLowerCase()) &&
                                                            !formData.skills?.includes(skill)
                                                        )
                                                        .slice(0, 5)
                                                        .map((skill, idx) => (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                onClick={() => addSkill(skill)}
                                                                className="w-full text-left px-4 py-2 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                                                            >
                                                                {skill}
                                                            </button>
                                                        ))}
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => addSkill()}
                                            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-medium"
                                        >
                                            Add
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {formData.skills?.map((skill, idx) => (
                                        <span key={idx} className="bg-primary-100 text-primary-800 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
                                            {skill}
                                            <button
                                                type="button"
                                                onClick={() => removeSkill(skill)}
                                                className="text-primary-600 hover:text-primary-800 font-bold text-xs"
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                {(!formData.skills || formData.skills.length === 0) && (
                                    <p className="text-sm text-gray-500 mt-2">Add your skills to showcase your expertise</p>
                                )}
                            </div>

                            {/* Description */}
                            <div className="mt-8">
                                <label className="block text-sm font-medium text-gray-700 mb-2">About You</label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleInputChange}
                                    rows={5}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    placeholder="Tell clients about yourself, your experience, and why you're great at what you do..."
                                />
                            </div>

                            {/* Reason for Joining (Optional) */}
                            <div className="mt-8">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Why are you joining? (Optional)</label>
                                <textarea
                                    name="reasonForJoining"
                                    value={formData.reasonForJoining}
                                    onChange={handleInputChange}
                                    rows={3}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    placeholder="Share your motivation for joining FundiWako..."
                                />
                            </div>                    </div>                    </div>
                )}
            </div>
        </div>
    );
}
