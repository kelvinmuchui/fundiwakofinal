'use client';

import { useCallback, useEffect, useState } from 'react';

interface PortfolioItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  beforePhoto?: string;
  afterPhoto?: string;
  photos: string[];
  createdAt: string;
}

interface PortfolioGalleryProps {
  fundiId: string;
  isOwner?: boolean;
}

const maxImageBytes = 2 * 1024 * 1024;
const maxTotalImageBytes = 3 * 1024 * 1024;

function dataUrlByteLength(value: string) {
  const base64 = value.slice(value.indexOf(',') + 1);
  return Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}

export default function PortfolioGallery({ fundiId, isOwner = false }: PortfolioGalleryProps) {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [formData, setFormData] = useState({
    title: '', description: '', category: 'general',
    beforePhoto: '', afterPhoto: '', photos: [] as string[],
  });

  const fetchPortfolio = useCallback(async () => {
    setErrorMessage('');
    try {
      const res = await fetch(`/api/fundi/${fundiId}/portfolio`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load portfolio');
      setItems(Array.isArray(json.items) ? json.items : []);
    } catch (err) {
      console.error('Error fetching portfolio:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load portfolio');
    }
    finally { setLoading(false); }
  }, [fundiId]);

  useEffect(() => { void fetchPortfolio(); }, [fetchPortfolio]);

  const readAndCompressImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Unable to read selected image'));
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return reject(new Error('Unable to read selected image'));
        if (file.type === 'image/gif') {
          if (file.size > maxImageBytes) return reject(new Error('GIF images must be 2MB or smaller.'));
          return resolve(result);
        }
        const img = new Image();
        img.onerror = () => reject(new Error('Unable to process selected image'));
        img.onload = () => {
          try {
            const maxDim = 1280;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('Unable to optimize selected image'));
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            let quality = 0.82;
            let compressed = canvas.toDataURL('image/jpeg', quality);
            while (dataUrlByteLength(compressed) > maxImageBytes && quality > 0.5) {
              quality = Math.max(0.5, quality - 0.1);
              compressed = canvas.toDataURL('image/jpeg', quality);
            }
            if (dataUrlByteLength(compressed) > maxImageBytes) {
              return reject(new Error('This image is too large to optimize. Choose a smaller image.'));
            }
            resolve(compressed);
          } catch (error) {
            reject(error instanceof Error ? error : new Error('Unable to optimize selected image'));
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    });

  const handlePhotoUpload = (field: 'beforePhoto' | 'afterPhoto' | 'photos') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setErrorMessage('');
    if (files.length === 0) return;

    const currentCount = formData.photos.length +
      (formData.beforePhoto ? 1 : 0) +
      (formData.afterPhoto ? 1 : 0) -
      (field === 'beforePhoto' && formData.beforePhoto ? 1 : 0) -
      (field === 'afterPhoto' && formData.afterPhoto ? 1 : 0);
    const remainingSlots = 4 - currentCount;
    const selectedFiles = files.slice(0, remainingSlots);

    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type))) {
      setErrorMessage('Choose a JPEG, PNG, GIF, or WebP image.');
      return;
    }
    if (selectedFiles.length < files.length) {
      setErrorMessage('A project can include up to 4 images.');
    }

    setProcessingPhotos(true);
    Promise.all(selectedFiles.map(readAndCompressImage)).then((images) => {
      const nextFormData = field === 'photos'
        ? { ...formData, photos: [...formData.photos, ...images] }
        : { ...formData, [field]: images[0] ?? formData[field] };
      const allImages = [nextFormData.beforePhoto, nextFormData.afterPhoto, ...nextFormData.photos]
        .filter((image): image is string => Boolean(image));
      const totalBytes = allImages.reduce((total, image) => total + dataUrlByteLength(image), 0);
      if (totalBytes > maxTotalImageBytes) {
        setErrorMessage('Optimized portfolio images must total 3MB or less. Remove an image and try again.');
        return;
      }
      setFormData(nextFormData);
    }).catch((error: unknown) => {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to read selected image');
    }).finally(() => {
      setProcessingPhotos(false);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`/api/fundi/${fundiId}/portfolio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData),
        signal: AbortSignal.timeout(60_000),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Unable to add portfolio item');
      if (!result.item) throw new Error('Portfolio item was saved but could not be displayed. Refresh the page.');
      setItems((previous) => [result.item as PortfolioItem, ...previous]);
      setFormData({ title: '', description: '', category: 'general', beforePhoto: '', afterPhoto: '', photos: [] });
      setShowAddForm(false);
      setSuccessMessage('Your project is now visible on your public profile.');
    } catch (err) {
      console.error('Error adding portfolio item:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add portfolio item');
    }
    finally { setSaving(false); }
  };

  const handleDelete = async (itemId: string) => {
    if (!confirm('Delete this portfolio item?')) return;
    try {
      const res = await fetch(`/api/fundi/${fundiId}/portfolio?itemId=${itemId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Unable to delete portfolio item');
      setItems(prev => prev.filter(i => i._id !== itemId));
    } catch (err) {
      console.error('Error deleting portfolio item:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete portfolio item');
    }
  };

  const categories = [
    { value: 'all', label: 'All Work' },
    { value: 'repair', label: 'Repairs' },
    { value: 'installation', label: 'Installations' },
    { value: 'renovation', label: 'Renovations' },
    { value: 'general', label: 'General' },
  ];

  const filteredItems = activeFilter === 'all' ? items : items.filter(i => i.category === activeFilter);

  if (loading) {
    return (
      <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-neutral-100">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-neutral-100 rounded-lg w-48" />
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[1,2,3].map(i => <div key={i} className="aspect-square bg-neutral-100 rounded-2xl" />)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-neutral-200">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-heading font-bold text-[#0b1c30] flex items-center gap-3">
          <span className="w-10 h-10 bg-orange-50 text-[#F97316] rounded-2xl flex items-center justify-center text-xl">🎨</span>
          Portfolio
        </h3>
        {isOwner && (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 bg-[#F97316] text-white rounded-xl text-sm font-bold hover:bg-[#EA580C] transition-colors flex items-center gap-2 shadow-sm"
          >
            <span className="text-lg">+</span> Add Work
          </button>
        )}
      </div>

      {errorMessage && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {successMessage}
        </p>
      )}

      {/* Add Form */}
      {showAddForm && isOwner && (
        <form onSubmit={handleSubmit} className="mb-8 p-6 bg-neutral-50 rounded-2xl border border-neutral-100 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Project Title</label>
              <input type="text" value={formData.title} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} required
                className="w-full px-4 py-3 bg-white border-2 border-neutral-100 rounded-xl focus:border-primary-500 outline-none transition-all" placeholder="e.g., Kitchen Renovation" />
            </div>
            <div>
              <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Category</label>
              <select value={formData.category} onChange={e => setFormData(p => ({ ...p, category: e.target.value }))}
                className="w-full px-4 py-3 bg-white border-2 border-neutral-100 rounded-xl focus:border-primary-500 outline-none transition-all">
                <option value="general">General</option>
                <option value="repair">Repair</option>
                <option value="installation">Installation</option>
                <option value="renovation">Renovation</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Description</label>
            <textarea value={formData.description} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} required
              className="w-full px-4 py-3 bg-white border-2 border-neutral-100 rounded-xl focus:border-primary-500 outline-none transition-all min-h-[80px]" placeholder="Describe the work done..." />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Before Photo</label>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={processingPhotos} onChange={handlePhotoUpload('beforePhoto')} className="w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-neutral-100 file:text-neutral-700 file:font-bold file:text-xs hover:file:bg-neutral-200 disabled:opacity-50" />
              {formData.beforePhoto && <img src={formData.beforePhoto} alt="Before" className="mt-2 h-20 w-20 object-cover rounded-xl" />}
            </div>
            <div>
              <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">After Photo</label>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={processingPhotos} onChange={handlePhotoUpload('afterPhoto')} className="w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-neutral-100 file:text-neutral-700 file:font-bold file:text-xs hover:file:bg-neutral-200 disabled:opacity-50" />
              {formData.afterPhoto && <img src={formData.afterPhoto} alt="After" className="mt-2 h-20 w-20 object-cover rounded-xl" />}
            </div>
          </div>
          <div>
            <label className="block text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Additional Photos</label>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={processingPhotos} onChange={handlePhotoUpload('photos')} className="w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-neutral-100 file:text-neutral-700 file:font-bold file:text-xs hover:file:bg-neutral-200 disabled:opacity-50" />
            <p className="mt-1 text-xs text-neutral-500">{processingPhotos ? 'Optimizing selected images...' : 'Up to 4 optimized images per project, 3MB combined.'}</p>
            {formData.photos.length > 0 && (
              <div className="flex gap-2 mt-2 flex-wrap">
                {formData.photos.map((p, i) => (
                  <div key={i} className="relative">
                    <img src={p} alt={`Photo ${i+1}`} className="h-20 w-20 object-cover rounded-xl" />
                    <button type="button" onClick={() => setFormData(prev => ({ ...prev, photos: prev.photos.filter((_, idx) => idx !== i) }))}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center">✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 text-neutral-600 rounded-xl text-sm font-bold hover:bg-neutral-100">Cancel</button>
            <button type="submit" disabled={saving || processingPhotos} className="px-6 py-2 bg-[#F97316] text-white rounded-xl text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 shadow-sm">
              {processingPhotos ? 'Preparing images...' : saving ? 'Saving...' : 'Add to Portfolio'}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter */}
      {items.length > 0 && (
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {categories.map(cat => (
            <button key={cat.value} type="button" onClick={() => setActiveFilter(cat.value)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeFilter === cat.value ? 'bg-[#F97316] text-white shadow-md shadow-orange-500/20' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}>
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Portfolio Grid */}
      {filteredItems.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl opacity-30">📸</span>
          </div>
          <h4 className="text-lg font-heading font-bold text-neutral-400 mb-2">No portfolio items yet</h4>
          <p className="text-neutral-400 text-sm">
            {isOwner ? 'Showcase your best work to attract more clients.' : 'This artisan hasn\'t added portfolio items yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map(item => (
            <div key={item._id} onClick={() => setSelectedItem(item)}
              className="group relative overflow-hidden rounded-2xl border border-neutral-100 hover:border-primary-200 transition-all cursor-pointer hover:shadow-xl hover:shadow-primary-600/5">
              {/* Image */}
              <div className="aspect-[4/3] bg-neutral-100 relative overflow-hidden">
                {item.afterPhoto || item.photos[0] ? (
                  <img src={item.afterPhoto || item.photos[0]} alt={item.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-300">
                    <span className="text-4xl">🖼️</span>
                  </div>
                )}
                {item.beforePhoto && item.afterPhoto && (
                  <div className="absolute top-3 left-3 px-2 py-1 bg-white/90 backdrop-blur-sm rounded-lg text-[10px] font-bold text-secondary-900 uppercase tracking-wider">
                    Before & After
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              {/* Info */}
              <div className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-heading font-bold text-secondary-900 text-sm truncate">{item.title}</h4>
                  {isOwner && (
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(item._id); }}
                      className="text-neutral-300 hover:text-red-500 transition-colors text-xs p-1">🗑️</button>
                  )}
                </div>
                <p className="text-neutral-500 text-xs line-clamp-2">{item.description}</p>
                <span className="inline-block mt-2 px-2 py-0.5 bg-neutral-100 text-neutral-500 rounded text-[10px] font-bold uppercase">{item.category}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4" onClick={() => setSelectedItem(null)}>
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-heading font-bold text-secondary-900">{selectedItem.title}</h3>
                <button onClick={() => setSelectedItem(null)} className="w-10 h-10 rounded-xl hover:bg-neutral-100 flex items-center justify-center text-neutral-400">✕</button>
              </div>
              {/* Before/After Comparison */}
              {selectedItem.beforePhoto && selectedItem.afterPhoto && (
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-xs font-bold text-neutral-400 uppercase mb-2">Before</p>
                    <img src={selectedItem.beforePhoto} alt="Before" className="w-full rounded-2xl object-cover aspect-square" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-neutral-400 uppercase mb-2">After</p>
                    <img src={selectedItem.afterPhoto} alt="After" className="w-full rounded-2xl object-cover aspect-square" />
                  </div>
                </div>
              )}
              {/* Additional Photos */}
              {selectedItem.photos.length > 0 && (
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {selectedItem.photos.map((photo, i) => (
                    <img key={i} src={photo} alt={`Work ${i+1}`} className="w-full rounded-xl object-cover aspect-square" />
                  ))}
                </div>
              )}
              <p className="text-neutral-600 text-sm leading-relaxed">{selectedItem.description}</p>
              <span className="inline-block mt-3 px-3 py-1 bg-neutral-100 text-neutral-500 rounded-lg text-xs font-bold uppercase">{selectedItem.category}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
