'use client';

import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { ExternalLink, Eye, FileText, Trash2, Upload, X } from 'lucide-react';

export interface FundiCertificate {
  id: string;
  filename: string;
  contentType?: string;
  size?: number;
  createdAt?: string;
  url?: string;
}

export default function FundiCertificatesSection({
  initialCertificates,
  onCertificatesChange,
}: {
  initialCertificates?: FundiCertificate[];
  onCertificatesChange?: (certs: FundiCertificate[]) => void;
}) {
  const [certificates, setCertificates] = useState<FundiCertificate[]>(initialCertificates ?? []);
  const [loading, setLoading] = useState(!initialCertificates);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [previewCert, setPreviewCert] = useState<FundiCertificate | null>(null);

  const loadCertificates = useCallback(async () => {
    try {
      const res = await fetch('/api/fundi/certificates', { credentials: 'include' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.certificates)) {
        setCertificates(data.certificates);
        onCertificatesChange?.(data.certificates);
      }
    } catch (err) {
      console.error('Error loading certificates:', err);
    } finally {
      setLoading(false);
    }
  }, [onCertificatesChange]);

  useEffect(() => {
    if (!initialCertificates) {
      void loadCertificates();
    } else {
      setCertificates(initialCertificates);
      setLoading(false);
    }
  }, [initialCertificates, loadCertificates]);

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files;
    if (!selectedFiles?.length) return;

    setUploading(true);
    setError('');
    setMessage('');

    const formData = new FormData();
    Array.from(selectedFiles).forEach((file) => formData.append('certificates', file));

    try {
      const response = await fetch('/api/fundi/certificates', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not upload certificates.');
        return;
      }

      const next = [...(Array.isArray(data.certificates) ? data.certificates : []), ...certificates];
      setCertificates(next);
      onCertificatesChange?.(next);
      setMessage('Certificates uploaded and saved to your profile.');
    } catch (err) {
      console.error('Error uploading fundi certificates:', err);
      setError('Could not upload certificates. Please try again.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleDelete = async (certId: string) => {
    if (!confirm('Remove this certificate?')) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`/api/fundi/certificates/${encodeURIComponent(certId)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Could not delete certificate.');
        return;
      }
      const next = certificates.filter((c) => c.id !== certId);
      setCertificates(next);
      onCertificatesChange?.(next);
      if (previewCert?.id === certId) setPreviewCert(null);
      setMessage('Certificate removed.');
    } catch (err) {
      console.error('Error deleting certificate:', err);
      setError('Could not delete certificate.');
    }
  };

  const getCertUrl = (cert: FundiCertificate) =>
    cert.url || `/api/fundi/certificates/${encodeURIComponent(cert.id)}`;

  const isPdf = (cert: FundiCertificate) =>
    cert.contentType === 'application/pdf' || cert.filename.toLowerCase().endsWith('.pdf');

  return (
    <section
      id="certificates"
      className="rounded-2xl border border-neutral-200 bg-white shadow-sm"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#0b1c30]">My certificates</h2>
          <p className="mt-1 text-xs text-neutral-500">
            View certificates submitted with your application or upload new ones.
          </p>
        </div>
        <label
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#EA580C] ${
            uploading ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          <Upload size={16} />
          {uploading ? 'Uploading...' : 'Add certificates'}
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            multiple
            disabled={uploading}
            onChange={handleUpload}
          />
        </label>
      </div>

      <div className="px-5 py-4 sm:px-6">
        <p className="mb-4 text-xs text-neutral-500">
          PDF, JPG, or PNG files; up to 5 files and 4 MB per upload.
        </p>

        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {message}
          </p>
        )}

        {loading ? (
          <div className="py-6 text-center text-sm text-neutral-400">Loading certificates...</div>
        ) : certificates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-200 px-4 py-8 text-center">
            <FileText className="mx-auto text-neutral-300" size={28} />
            <p className="mt-2 text-sm font-semibold text-neutral-600">No certificates added yet</p>
            <p className="mt-1 text-xs text-neutral-400">
              Upload a certificate to help clients trust your experience.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {certificates.map((certificate) => {
              const certUrl = getCertUrl(certificate);
              const isLegacy = certificate.id.startsWith('legacy-');
              return (
                <li
                  key={certificate.id}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#F97316] shadow-2xs">
                    <FileText size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-800">
                      {certificate.filename}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {certificate.size
                        ? `${Math.ceil(certificate.size / 1024)} KB`
                        : certificate.contentType || 'Certificate'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(certificate)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E3A5F] transition hover:border-[#F97316] hover:text-[#F97316]"
                      title="Preview certificate"
                    >
                      <Eye size={14} />
                      View
                    </button>
                    <a
                      href={certUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-100"
                      title="Open in new tab"
                      aria-label={`Open ${certificate.filename} in new tab`}
                    >
                      <ExternalLink size={14} />
                    </a>
                    {!isLegacy && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(certificate.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete certificate"
                        aria-label={`Delete ${certificate.filename}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-[#0b1c30]">
                  {previewCert.filename}
                </h3>
                <p className="text-xs text-neutral-500">
                  {previewCert.size
                    ? `${Math.ceil(previewCert.size / 1024)} KB`
                    : previewCert.contentType || 'Certificate'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={getCertUrl(previewCert)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#EA580C]"
                >
                  <ExternalLink size={14} />
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-neutral-100 p-4">
              {isPdf(previewCert) ? (
                <iframe
                  src={getCertUrl(previewCert)}
                  title={previewCert.filename}
                  className="h-[70vh] w-full rounded-xl bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getCertUrl(previewCert)}
                  alt={previewCert.filename}
                  className="mx-auto max-h-[70vh] rounded-xl object-contain shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
