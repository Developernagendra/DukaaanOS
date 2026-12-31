import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Package,
  AlertCircle,
  Upload,
  Trash2,
  Star,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  Library,
  Search,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { getShopCategoryConfig } from '../constants/shopCategoryConfig.js';
import {
  ClothingVariantSizeEditor,
  type ProductVariantItem,
  type SizeChartData,
} from './ClothingVariantSizeEditor.js';
import { deleteMediaAsset, resolveMediaUrl, uploadMediaAsset } from '../utils/imageUtils.js';
import { Button } from './ui/Button.js';

interface Category {
  id: string;
  name: string;
}

interface CatalogLibraryItem {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  licenseSource: string;
}

export interface ProductFormData {
  id?: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  categoryId?: string | null;
  unit: 'PCS' | 'PACK' | 'BOX' | 'GM' | 'KG' | 'ML' | 'LTR' | 'DOZEN' | 'METER';
  purchaseCost: number;
  sellingPrice: number;
  mrp?: number | null;
  openingStock?: number;
  lowStockThreshold: number;
  description?: string | null;
  imageUrl?: string | null;
  images?: string[];
  isMarketplaceListed?: boolean;
  expiryDate?: string | null;
  batchNumber?: string | null;
  productAttributes?: Record<string, string | number | boolean | null>;
  variants?: ProductVariantItem[];
  sizeChart?: SizeChartData | null;
}

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: ProductFormData | null;
  categories: Category[];
}

const MAX_PRODUCT_IMAGES = 8;

const UNIT_LABELS: Record<ProductFormData['unit'], string> = {
  PCS: 'Piece (PCS)',
  PACK: 'Packet (PACK)',
  BOX: 'Box / Carton (BOX)',
  KG: 'Kilogram (KG)',
  GM: 'Gram (GM)',
  LTR: 'Litre (LTR)',
  ML: 'Millilitre (ML)',
  DOZEN: 'Dozen (DOZEN)',
  METER: 'Meter (METER)',
};

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialData,
  categories,
}) => {
  const { activeShop } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const categoryConfig = getShopCategoryConfig(activeShop?.category);
  const isEdit = !!initialData?.id;

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState<ProductFormData['unit']>('PCS');
  const [purchaseCost, setPurchaseCost] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [mrp, setMrp] = useState<string>('');
  const [openingStock, setOpeningStock] = useState<number>(0);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [description, setDescription] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isMarketplaceListed, setIsMarketplaceListed] = useState(true);
  const [expiryDate, setExpiryDate] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [productAttributes, setProductAttributes] = useState<Record<string, string | boolean>>({});
  const [variants, setVariants] = useState<ProductVariantItem[]>([]);
  const [sizeChart, setSizeChart] = useState<SizeChartData | null>(null);

  // Approved Catalogue Library modal/drawer state
  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryItems, setLibraryItems] = useState<CatalogLibraryItem[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const multiFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setSku(initialData.sku || '');
      setBarcode(initialData.barcode || '');
      setCategoryId(initialData.categoryId || '');
      setUnit(initialData.unit || 'PCS');
      setPurchaseCost(initialData.purchaseCost || 0);
      setSellingPrice(initialData.sellingPrice || 0);
      setMrp(initialData.mrp != null ? String(initialData.mrp) : '');
      setOpeningStock(initialData.openingStock || 0);
      setLowStockThreshold(initialData.lowStockThreshold ?? 5);
      setDescription(initialData.description || '');
      const merged = Array.from(
        new Set(
          [initialData.imageUrl, ...(Array.isArray(initialData.images) ? initialData.images : [])].filter(
            (u): u is string => typeof u === 'string' && u.trim().length > 0
          )
        )
      ).slice(0, MAX_PRODUCT_IMAGES);
      setGalleryImages(merged);
      setIsMarketplaceListed(initialData.isMarketplaceListed !== false);
      setExpiryDate(
        initialData.expiryDate ? new Date(initialData.expiryDate).toISOString().split('T')[0] : ''
      );
      setBatchNumber(initialData.batchNumber || '');
      const nextAttrs: Record<string, string | boolean> = {};
      if (initialData.productAttributes && typeof initialData.productAttributes === 'object') {
        for (const [k, v] of Object.entries(initialData.productAttributes)) {
          if (typeof v === 'boolean') nextAttrs[k] = v;
          else if (v != null) nextAttrs[k] = String(v);
        }
      }
      setProductAttributes(nextAttrs);
      setVariants(Array.isArray(initialData.variants) ? initialData.variants : []);
      setSizeChart(initialData.sizeChart || null);
    } else {
      setName('');
      setSku('');
      setBarcode('');
      setCategoryId('');
      setUnit(categoryConfig.defaultUnit);
      setPurchaseCost(0);
      setSellingPrice(0);
      setMrp('');
      setOpeningStock(0);
      setLowStockThreshold(5);
      setDescription('');
      setGalleryImages([]);
      setIsMarketplaceListed(true);
      setExpiryDate('');
      setBatchNumber('');
      setProductAttributes({});
      setVariants([]);
      setSizeChart(null);
    }
    setUrlInput('');
    setShowLibrary(false);
    setError(null);
    setFieldErrors({});
  }, [initialData, isOpen, activeShop?.id, activeShop?.category]);

  const loadCatalogLibrary = async (search = libraryQuery) => {
    setLibraryLoading(true);
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const res = await apiRequest<{ items: CatalogLibraryItem[] }>(`/media/catalog-library${qs}`);
      setLibraryItems(res?.items || []);
    } catch {
      setLibraryItems([]);
    } finally {
      setLibraryLoading(false);
    }
  };

  useEffect(() => {
    if (showLibrary) {
      loadCatalogLibrary(libraryQuery);
    }
  }, [showLibrary]);

  const handleUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - galleryImages.length;
    if (remainingSlots <= 0) {
      showToast(`Maximum ${MAX_PRODUCT_IMAGES} product images allowed.`, 'info');
      return;
    }

    const batch = fileArray.slice(0, remainingSlots);
    setUploadingImages(true);
    setError(null);

    try {
      const uploadedUrls: string[] = [];
      for (const file of batch) {
        const res = await uploadMediaAsset(file, 'products');
        uploadedUrls.push(res.url);
      }
      setGalleryImages((prev) => Array.from(new Set([...prev, ...uploadedUrls])).slice(0, MAX_PRODUCT_IMAGES));
      showToast(`${uploadedUrls.length} product image(s) uploaded`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Could not upload selected image(s)';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleReplaceSingleImage = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImages(true);
    try {
      const res = await uploadMediaAsset(file, 'products');
      const oldUrl = galleryImages[index];
      setGalleryImages((prev) => prev.map((item, i) => (i === index ? res.url : item)));
      if (oldUrl && oldUrl !== res.url) {
        await deleteMediaAsset(oldUrl);
      }
      showToast('Product photo replaced', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to replace photo', 'error');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleRemoveImage = async (index: number) => {
    const targetUrl = galleryImages[index];
    setGalleryImages((prev) => prev.filter((_, i) => i !== index));
    if (targetUrl) {
      await deleteMediaAsset(targetUrl);
    }
  };

  const handleMoveImage = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= galleryImages.length) return;
    setGalleryImages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleSetPrimary = (index: number) => {
    if (index === 0 || index >= galleryImages.length) return;
    setGalleryImages((prev) => {
      const copy = [...prev];
      const [selected] = copy.splice(index, 1);
      return [selected, ...copy];
    });
  };

  const handleAddExternalUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed) && !trimmed.startsWith('/api/v1/media/files/')) {
      showToast('Enter a valid https:// image URL or upload a photo.', 'error');
      return;
    }
    if (galleryImages.length >= MAX_PRODUCT_IMAGES) {
      showToast(`Maximum ${MAX_PRODUCT_IMAGES} images allowed.`, 'info');
      return;
    }
    setGalleryImages((prev) => Array.from(new Set([...prev, trimmed])));
    setUrlInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newFieldErrors: Record<string, string> = {};

    if (!name.trim()) {
      newFieldErrors.name = 'Product name is required';
    }
    if (sellingPrice < 0) {
      newFieldErrors.sellingPrice = 'Selling price cannot be negative';
    }
    if (purchaseCost < 0) {
      newFieldErrors.purchaseCost = 'Purchase cost cannot be negative';
    }

    if (Object.keys(newFieldErrors).length > 0) {
      setFieldErrors(newFieldErrors);
      setError('Please resolve the errors highlighted below.');
      return;
    }

    setError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    const primaryImageUrl = galleryImages[0] || null;
    const cleanedGallery = galleryImages.slice(0, MAX_PRODUCT_IMAGES);

    try {
      if (isEdit && initialData?.id) {
        await apiRequest(`/products/${initialData.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            sku: sku.trim() || undefined,
            barcode: barcode.trim() || undefined,
            categoryId: categoryId || null,
            unit,
            purchaseCost: Number(purchaseCost),
            sellingPrice: Number(sellingPrice),
            mrp: mrp.trim() ? Number(mrp) : null,
            lowStockThreshold: Number(lowStockThreshold),
            description: description.trim() || null,
            imageUrl: primaryImageUrl,
            images: cleanedGallery,
            isMarketplaceListed,
            expiryDate: expiryDate ? new Date(expiryDate) : null,
            batchNumber: batchNumber.trim() || undefined,
            productAttributes,
            variants,
            sizeChart,
          }),
        });
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify({
            name,
            sku: sku.trim() || undefined,
            barcode: barcode.trim() || undefined,
            categoryId: categoryId || null,
            unit,
            purchaseCost: Number(purchaseCost),
            sellingPrice: Number(sellingPrice),
            mrp: mrp.trim() ? Number(mrp) : null,
            openingStock: Number(openingStock),
            lowStockThreshold: Number(lowStockThreshold),
            description: description.trim() || null,
            imageUrl: primaryImageUrl,
            images: cleanedGallery,
            isMarketplaceListed,
            expiryDate: expiryDate ? new Date(expiryDate) : null,
            batchNumber: batchNumber.trim() || undefined,
            productAttributes,
            variants,
            sizeChart,
          }),
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      if (err.errors) {
        const extracted: Record<string, string> = {};
        for (const [key, val] of Object.entries(err.errors)) {
          if (
            val &&
            typeof val === 'object' &&
            '_errors' in val &&
            Array.isArray((val as any)._errors) &&
            (val as any)._errors.length > 0
          ) {
            extracted[key] = (val as any)._errors[0];
          }
        }
        setFieldErrors(extracted);
      }
      setError(err.message || 'Failed to save product');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isEdit ? 'Edit Product' : 'Add New Product'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEdit ? 'सामान का विवरण व फ़ोटो बदलें' : 'नया सामान और फ़ोटो अपनी दुकान में जोड़ें'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Photos Section (Multi-Image Upload, Preview, Reorder, Delete & Catalog Library) */}
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/35 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>Product Photos ({galleryImages.length}/{MAX_PRODUCT_IMAGES})</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  Upload authentic photos of the product. The first image is the primary cover shown in listings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLibrary((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-emerald-200 hover:border-emerald-400 text-emerald-700 text-xs font-bold shadow-2xs transition-colors"
              >
                <Library className="w-3.5 h-3.5" />
                <span>{showLibrary ? 'Hide Approved Library' : 'Approved Catalogue Library'}</span>
              </button>
            </div>

            {/* Drag & Drop Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  handleUploadFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                isDragging
                  ? 'border-emerald-600 bg-emerald-100/50'
                  : 'border-emerald-300/80 bg-white/85 hover:border-emerald-500'
              }`}
            >
              <input
                ref={multiFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={uploadingImages || galleryImages.length >= MAX_PRODUCT_IMAGES}
                onChange={(e) => {
                  if (e.target.files) handleUploadFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={uploadingImages || galleryImages.length >= MAX_PRODUCT_IMAGES}
                  onClick={() => multiFileInputRef.current?.click()}
                >
                  {uploadingImages ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      <span>Compressing &amp; Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 mr-1.5" />
                      <span>Upload Product Photos</span>
                    </>
                  )}
                </Button>
                <span className="text-[11px] text-slate-500">
                  Drag &amp; drop or choose multiple JPG, PNG, WebP photos (auto-compressed)
                </span>
              </div>
            </div>

            {/* Gallery Preview Strip */}
            {galleryImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {galleryImages.map((imgUrl, idx) => (
                  <div
                    key={imgUrl + idx}
                    className={`relative rounded-xl border bg-white p-2 flex flex-col gap-1.5 ${
                      idx === 0 ? 'border-emerald-500 ring-2 ring-emerald-500/15' : 'border-slate-200'
                    }`}
                  >
                    <div className="aspect-square rounded-lg bg-slate-50 overflow-hidden flex items-center justify-center relative">
                      <img
                        src={resolveMediaUrl(imgUrl) || ''}
                        alt={`Product preview ${idx + 1}`}
                        className="w-full h-full object-contain p-1"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold uppercase">
                          Cover
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, -1)}
                          title="Move Left"
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === galleryImages.length - 1}
                          onClick={() => handleMoveImage(idx, 1)}
                          title="Move Right"
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(idx)}
                            title="Set as Primary Cover"
                            className="p-1 rounded hover:bg-amber-50 text-amber-600"
                          >
                            <Star className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <label
                          title="Replace photo"
                          className="cursor-pointer p-1 rounded hover:bg-emerald-50 text-emerald-700"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={(e) => handleReplaceSingleImage(idx, e)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          title="Remove photo"
                          className="p-1 rounded hover:bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Approved Catalogue Image Picker Drawer */}
            {showLibrary && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={libraryQuery}
                      onChange={(e) => setLibraryQuery(e.target.value)}
                      placeholder="Search approved product photography..."
                      className="w-full border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => loadCatalogLibrary(libraryQuery)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    Search
                  </button>
                </div>

                {libraryLoading ? (
                  <p className="text-xs text-slate-500 text-center py-4">Loading approved catalog images...</p>
                ) : libraryItems.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    No approved catalog images matched. Upload your own authentic product photo above or ask Platform Admin to add licensed catalog assets.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-48 overflow-y-auto">
                    {libraryItems.map((lib) => (
                      <button
                        key={lib.id}
                        type="button"
                        onClick={() => {
                          if (galleryImages.length >= MAX_PRODUCT_IMAGES) {
                            showToast(`Maximum ${MAX_PRODUCT_IMAGES} images allowed.`, 'info');
                            return;
                          }
                          setGalleryImages((prev) => Array.from(new Set([...prev, lib.imageUrl])));
                          showToast(`Added "${lib.title}"`, 'success');
                        }}
                        className="border border-slate-200 hover:border-emerald-500 rounded-xl p-2 text-left bg-slate-50 hover:bg-emerald-50/40 transition-colors"
                      >
                        <div className="aspect-square bg-white rounded-lg overflow-hidden mb-1.5 flex items-center justify-center">
                          <img src={resolveMediaUrl(lib.imageUrl, { width: 200 }) || ''} alt={lib.title} loading="lazy" decoding="async" className="w-full h-full object-contain p-1" />
                        </div>
                        <p className="text-[11px] font-bold text-slate-800 truncate">{lib.title}</p>
                        <p className="text-[10px] text-slate-500 truncate">{lib.category}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Optional Paste External Image URL */}
            <div className="flex items-center gap-2">
              <input
                type="url"
                placeholder="Or paste HTTPS product photo URL (optional)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
              />
              <Button type="button" variant="secondary" size="sm" onClick={handleAddExternalUrl}>
                Add URL
              </Button>
            </div>
          </div>

          {/* Product Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Product Name (सामान का नाम) *
            </label>
            <input
              type="text"
              required
              placeholder={isHi ? categoryConfig.namePlaceholder.hi : categoryConfig.namePlaceholder.en}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
              }}
              className={`w-full bg-white border ${
                fieldErrors.name ? 'border-rose-400 focus:border-rose-600' : 'border-slate-300 focus:border-emerald-600'
              } rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
            {fieldErrors.name && (
              <p className="text-xs text-rose-600 mt-1 font-medium">{fieldErrors.name}</p>
            )}
          </div>

          {/* Category & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category (श्रेणी)
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (fieldErrors.categoryId) setFieldErrors((prev) => ({ ...prev, categoryId: '' }));
                }}
                className={`w-full bg-white border ${
                  fieldErrors.categoryId ? 'border-rose-400' : 'border-slate-300'
                } rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 cursor-pointer`}
              >
                <option value="">
                  {isHi ? 'सामान्य / बिना श्रेणी' : 'General / Uncategorized'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {!activeShop?.category && (
                <p className="text-[11px] text-amber-700 mt-1 font-medium">
                  {isHi
                    ? 'कृपया दुकान सेटिंग्स में अपनी दुकान की श्रेणी चुनें।'
                    : 'Please configure your shop category in Shop Settings.'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unit of Measurement (इकाई) *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductFormData['unit'])}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 cursor-pointer"
              >
                {categoryConfig.recommendedUnits.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
                {!categoryConfig.recommendedUnits.includes(unit) && (
                  <option value={unit}>{UNIT_LABELS[unit]}</option>
                )}
              </select>
            </div>
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/75 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Cost (खरीद मूल्य) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={purchaseCost === 0 ? '' : purchaseCost}
                  onChange={(e) => {
                    setPurchaseCost(Number(e.target.value));
                    if (fieldErrors.purchaseCost) setFieldErrors((prev) => ({ ...prev, purchaseCost: '' }));
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-7 pr-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Selling Price (बिक्री मूल्य) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-emerald-600 font-bold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={sellingPrice === 0 ? '' : sellingPrice}
                  onChange={(e) => {
                    setSellingPrice(Number(e.target.value));
                    if (fieldErrors.sellingPrice) setFieldErrors((prev) => ({ ...prev, sellingPrice: '' }));
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-7 pr-3 py-2 text-sm text-slate-900 font-bold font-mono focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                MRP / Original Price
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional MRP"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Stock Levels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!isEdit ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Opening Stock (शुरुआती स्टॉक)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={openingStock === 0 ? '' : openingStock}
                  onChange={(e) => setOpeningStock(Number(e.target.value))}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
                />
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-2">
                Stock adjustments can be made directly in the Inventory ledger.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Low Stock Threshold (कम स्टॉक चेतावनी)
              </label>
              <input
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Barcode & SKU (Optional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'बारकोड (Barcode) (वैकल्पिक)' : 'Barcode (बारकोड) (Optional)'}
              </label>
              <input
                type="text"
                placeholder={isHi ? 'स्कैन या दर्ज करें (वैकल्पिक)' : 'Scan or enter barcode'}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'इंटरनल SKU कोड (वैकल्पिक)' : 'Internal SKU Code (Optional)'}
              </label>
              <input
                type="text"
                placeholder={isHi ? 'इंटरनल SKU दर्ज करें (वैकल्पिक)' : 'Enter internal SKU'}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Dynamic Category-Specific Attributes (ALL 11 Shop Categories) */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#064E3B]">
                  {isHi
                    ? `${categoryConfig.label.hi} – विशेष विवरण`
                    : `${categoryConfig.label.en} – Specific Details`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isHi
                    ? 'आपकी दुकान की कैटेगरी के अनुसार स्वचालित फ़ील्ड'
                    : 'Fields tailored automatically to your registered shop category'}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold text-[#047857]">
                {isHi ? categoryConfig.label.hi : categoryConfig.label.en}
              </span>
            </div>

            {categoryConfig.attributes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categoryConfig.attributes.map((field) => {
                  const val = productAttributes[field.key];
                  if (field.type === 'checkbox') {
                    return (
                      <label
                        key={field.key}
                        className="sm:col-span-2 flex items-center gap-2.5 rounded-xl bg-white border border-emerald-200/80 px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setProductAttributes((prev) => ({ ...prev, [field.key]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-[#059669] rounded"
                        />
                        <span>{isHi ? field.label.hi : field.label.en}</span>
                      </label>
                    );
                  }
                  if (field.type === 'select' && field.options) {
                    return (
                      <div key={field.key}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isHi ? field.label.hi : field.label.en}
                        </label>
                        <select
                          value={typeof val === 'string' ? val : ''}
                          onChange={(e) =>
                            setProductAttributes((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                        >
                          <option value="">{isHi ? 'चुनें...' : 'Select...'}</option>
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {isHi ? opt.hi : opt.en}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  return (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isHi ? field.label.hi : field.label.en}
                      </label>
                      <input
                        type={field.type === 'date' ? 'date' : 'text'}
                        placeholder={
                          field.placeholder ? (isHi ? field.placeholder.hi : field.placeholder.en) : undefined
                        }
                        value={typeof val === 'string' ? val : ''}
                        onChange={(e) =>
                          setProductAttributes((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clothing & Apparel Variants & Size Chart Editor */}
          {activeShop?.category === 'Clothing & Apparel' && (
            <ClothingVariantSizeEditor
              isHi={isHi}
              variants={variants}
              onChangeVariants={setVariants}
              sizeChart={sizeChart}
              onChangeSizeChart={setSizeChart}
              baseSku={sku.trim()}
            />
          )}

          {/* Expiry Date & Batch Number (ONLY shown for perishable/regulated shop categories) */}
          {categoryConfig.showExpiryBatch && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isHi ? 'एक्सपायरी तारीख (Expiry Date)' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isHi ? 'बैच नंबर (Batch Number) (वैकल्पिक)' : 'Batch Number (Optional)'}
                </label>
                <input
                  type="text"
                  placeholder={isHi ? 'बैच नंबर दर्ज करें (वैकल्पिक)' : 'Enter batch number'}
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description / Notes (विवरण)
            </label>
            <textarea
              rows={2}
              placeholder="Additional details about the product..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600 resize-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isMarketplaceListed}
              onChange={(e) => setIsMarketplaceListed(e.target.checked)}
              className="accent-emerald-600"
            />
            Publish &amp; sell this product on the public DukaanOS Marketplace
          </label>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel (रद्द करें)
            </Button>
            <Button variant="primary" type="submit" isLoading={isSubmitting} disabled={uploadingImages}>
              {isEdit ? 'Update Product' : 'Add to Catalog'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
