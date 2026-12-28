import React, { useState } from 'react';
import { Plus, Trash2, Ruler, Layers, Palette } from 'lucide-react';

export interface ProductVariantItem {
  id: string;
  size?: string | null;
  colour?: string | null;
  sku?: string | null;
  priceOverride?: number | null;
  stock: number;
  isAvailable: boolean;
}

export interface SizeChartRow {
  size: string;
  chest?: string;
  length?: string;
  waist?: string;
  hip?: string;
  inseam?: string;
  shoulder?: string;
}

export interface SizeChartData {
  unit: 'IN' | 'CM';
  rows: SizeChartRow[];
}

interface ClothingVariantSizeEditorProps {
  isHi: boolean;
  variants: ProductVariantItem[];
  onChangeVariants: (next: ProductVariantItem[]) => void;
  sizeChart: SizeChartData | null;
  onChangeSizeChart: (next: SizeChartData | null) => void;
  baseSku?: string;
}

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Free Size'];

export const ClothingVariantSizeEditor: React.FC<ClothingVariantSizeEditorProps> = ({
  isHi,
  variants,
  onChangeVariants,
  sizeChart,
  onChangeSizeChart,
  baseSku = '',
}) => {
  const [selectedSizes, setSelectedSizes] = useState<string[]>(() =>
    Array.from(new Set(variants.map((v) => v.size).filter(Boolean) as string[]))
  );
  const [customSize, setCustomSize] = useState('');
  const [colours, setColours] = useState<string[]>(() =>
    Array.from(new Set(variants.map((v) => v.colour).filter(Boolean) as string[]))
  );
  const [colourInput, setColourInput] = useState('');

  const toggleSize = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const addCustomSize = () => {
    const trimmed = customSize.trim();
    if (!trimmed) return;
    if (!selectedSizes.includes(trimmed)) {
      setSelectedSizes((prev) => [...prev, trimmed]);
    }
    setCustomSize('');
  };

  const addColour = () => {
    const trimmed = colourInput.trim();
    if (!trimmed) return;
    if (!colours.includes(trimmed)) {
      setColours((prev) => [...prev, trimmed]);
    }
    setColourInput('');
  };

  const removeColour = (c: string) => {
    setColours((prev) => prev.filter((item) => item !== c));
  };

  const generateMatrix = () => {
    const sizesList = selectedSizes.length > 0 ? selectedSizes : [''];
    const coloursList = colours.length > 0 ? colours : [''];
    if (sizesList.length === 1 && sizesList[0] === '' && coloursList.length === 1 && coloursList[0] === '') {
      return;
    }

    const existingMap = new Map<string, ProductVariantItem>();
    for (const v of variants) {
      existingMap.set(`${(v.size || '').toLowerCase()}__${(v.colour || '').toLowerCase()}`, v);
    }

    const next: ProductVariantItem[] = [];
    for (const size of sizesList) {
      for (const colour of coloursList) {
        const key = `${size.toLowerCase()}__${colour.toLowerCase()}`;
        const existing = existingMap.get(key);
        if (existing) {
          next.push(existing);
        } else {
          const skuSuffix = [size, colour]
            .filter(Boolean)
            .map((p) => p.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4))
            .join('-');
          next.push({
            id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            size: size || null,
            colour: colour || null,
            sku: baseSku ? `${baseSku}-${skuSuffix}` : skuSuffix || null,
            priceOverride: null,
            stock: 0,
            isAvailable: true,
          });
        }
      }
    }
    onChangeVariants(next);
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariantItem>) => {
    onChangeVariants(variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    onChangeVariants(variants.filter((_, i) => i !== idx));
  };

  // Size chart helpers (never auto-invents measurements; shopkeeper enters real values)
  const ensureSizeChart = (): SizeChartData => sizeChart || { unit: 'IN', rows: [] };

  const addSizeChartRow = () => {
    const current = ensureSizeChart();
    onChangeSizeChart({
      ...current,
      rows: [
        ...current.rows,
        { size: selectedSizes[current.rows.length] || '', chest: '', length: '', waist: '', hip: '', shoulder: '' },
      ],
    });
  };

  const updateSizeChartRow = (idx: number, field: keyof SizeChartRow, value: string) => {
    const current = ensureSizeChart();
    onChangeSizeChart({
      ...current,
      rows: current.rows.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    });
  };

  const removeSizeChartRow = (idx: number) => {
    const current = ensureSizeChart();
    const nextRows = current.rows.filter((_, i) => i !== idx);
    onChangeSizeChart(nextRows.length > 0 ? { ...current, rows: nextRows } : null);
  };

  return (
    <div className="space-y-4">
      {/* Sizes & Colours Builder */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#059669]" />
          <h4 className="text-xs font-extrabold text-[#064E3B] uppercase tracking-wider">
            {isHi ? 'साइज़ और रंग वैरिएंट (Sizes & Colours)' : 'Sizes & Colour Variants'}
          </h4>
        </div>

        {/* Size chips */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            {isHi ? 'साइज़ चुनें' : 'Select Sizes'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...STANDARD_SIZES, ...selectedSizes])).map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSize(sz)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customSize}
              onChange={(e) => setCustomSize(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomSize();
                }
              }}
              placeholder={isHi ? 'कस्टम साइज़ (जैसे: 32, 34, 6-7Y)' : 'Custom size (e.g. 32, 34, 6-7Y)'}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={addCustomSize}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100"
            >
              {isHi ? 'जोड़ें' : 'Add'}
            </button>
          </div>
        </div>

        {/* Colours */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#059669]" />
            <span>{isHi ? 'रंग जोड़ें' : 'Add Colours'}</span>
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={colourInput}
              onChange={(e) => setColourInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addColour();
                }
              }}
              placeholder={isHi ? 'जैसे: काला, नीला, लाल' : 'e.g. Black, Navy Blue, Red'}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={addColour}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100"
            >
              {isHi ? 'जोड़ें' : 'Add'}
            </button>
          </div>
          {colours.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {colours.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-emerald-200 text-[#064E3B] text-xs font-semibold"
                >
                  {c}
                  <button
                    type="button"
                    onClick={() => removeColour(c)}
                    className="text-emerald-700 hover:text-rose-600"
                    aria-label={`Remove ${c}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={generateMatrix}
          disabled={selectedSizes.length === 0 && colours.length === 0}
          className="px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold transition-colors"
        >
          {isHi ? 'वैरिएंट टेबल बनाएं / अपडेट करें' : 'Generate / Update Variant Matrix'}
        </button>

        {/* Variant Matrix Table */}
        {variants.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold">
                <tr>
                  <th className="px-2.5 py-2">{isHi ? 'साइज़' : 'Size'}</th>
                  <th className="px-2.5 py-2">{isHi ? 'रंग' : 'Colour'}</th>
                  <th className="px-2.5 py-2">SKU</th>
                  <th className="px-2.5 py-2">{isHi ? 'अलग कीमत (₹)' : 'Price Override'}</th>
                  <th className="px-2.5 py-2">{isHi ? 'स्टॉक' : 'Stock'}</th>
                  <th className="px-2.5 py-2">{isHi ? 'उपलब्ध' : 'Avail.'}</th>
                  <th className="px-2.5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {variants.map((v, idx) => (
                  <tr key={v.id}>
                    <td className="px-2.5 py-1.5 font-semibold">{v.size || '—'}</td>
                    <td className="px-2.5 py-1.5">{v.colour || '—'}</td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="text"
                        value={v.sku || ''}
                        onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-mono"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder="Default"
                        value={v.priceOverride ?? ''}
                        onChange={(e) =>
                          updateVariant(idx, {
                            priceOverride: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-mono"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="number"
                        min="0"
                        value={v.stock}
                        onChange={(e) =>
                          updateVariant(idx, { stock: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-mono"
                      />
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="checkbox"
                        checked={v.isAvailable}
                        onChange={(e) => updateVariant(idx, { isAvailable: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                    </td>
                    <td className="px-2.5 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        aria-label="Remove variant"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Editable Size Chart Builder */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-[#059669]" />
            <h4 className="text-xs font-extrabold text-[#064E3B] uppercase tracking-wider">
              {isHi ? 'साइज़ चार्ट (असली माप)' : 'Size Chart (Actual Measurements)'}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            {sizeChart && (
              <select
                value={sizeChart.unit}
                onChange={(e) =>
                  onChangeSizeChart({
                    ...sizeChart,
                    unit: e.target.value === 'CM' ? 'CM' : 'IN',
                  })
                }
                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold"
              >
                <option value="IN">Inches (in)</option>
                <option value="CM">Centimetres (cm)</option>
              </select>
            )}
            <button
              type="button"
              onClick={addSizeChartRow}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100"
            >
              <Plus className="w-3 h-3" />
              <span>{isHi ? 'पंक्ति जोड़ें' : 'Add Row'}</span>
            </button>
          </div>
        </div>

        {!sizeChart || sizeChart.rows.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            {isHi
              ? 'कोई भी नकली माप अपने-आप नहीं जोड़ा जाता। चाहें तो "पंक्ति जोड़ें" से सही माप दर्ज करें।'
              : 'No measurements are auto-filled. Click "Add Row" to enter verified product measurements.'}
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold">
                <tr>
                  <th className="px-2 py-1.5">{isHi ? 'साइज़' : 'Size'}</th>
                  <th className="px-2 py-1.5">{isHi ? 'चेस्ट' : 'Chest'}</th>
                  <th className="px-2 py-1.5">{isHi ? 'लंबाई' : 'Length'}</th>
                  <th className="px-2 py-1.5">{isHi ? 'कमर' : 'Waist'}</th>
                  <th className="px-2 py-1.5">{isHi ? 'हिप' : 'Hip'}</th>
                  <th className="px-2 py-1.5">{isHi ? 'कंधा' : 'Shoulder'}</th>
                  <th className="px-2 py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sizeChart.rows.map((row, idx) => (
                  <tr key={idx}>
                    {(['size', 'chest', 'length', 'waist', 'hip', 'shoulder'] as Array<keyof SizeChartRow>).map(
                      (field) => (
                        <td key={field} className="px-1.5 py-1">
                          <input
                            type="text"
                            value={row[field] || ''}
                            onChange={(e) => updateSizeChartRow(idx, field, e.target.value)}
                            placeholder={field === 'size' ? 'M' : sizeChart.unit.toLowerCase()}
                            className="w-16 rounded border border-slate-200 px-1.5 py-1 text-[11px]"
                          />
                        </td>
                      )
                    )}
                    <td className="px-1.5 py-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeSizeChartRow(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        aria-label="Remove size row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
