import React, { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2, FolderPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Button } from './ui/Button.js';

interface Category {
  id: string;
  name: string;
  description: string | null;
  _count?: {
    products: number;
  };
}

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryChanged: () => void;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  onCategoryChanged,
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchCategories = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest<Category[]>('/categories');
      setCategories(data);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load categories' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
      setStatusMsg(null);
    }
  }, [isOpen]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setStatusMsg(null);

    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName.trim() }),
      });
      setNewCatName('');
      setStatusMsg({ type: 'success', text: 'Category created successfully!' });
      fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to create category' });
    }
  };

  const handleUpdateCategory = async (id: string) => {
    if (!editName.trim()) return;
    try {
      await apiRequest(`/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editName.trim() }),
      });
      setEditingId(null);
      setStatusMsg({ type: 'success', text: 'Category updated successfully!' });
      fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update category' });
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      setStatusMsg({ type: 'success', text: 'Category deleted!' });
      fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to delete category' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[85dvh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Categories</h3>
              <p className="text-xs text-slate-500">सामान की श्रेणियां प्रबंधित करें</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Add Category Form */}
          <form onSubmit={handleAddCategory} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2">
            <h4 className="text-xs font-bold text-slate-700">Add New Category</h4>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Category Name (e.g. Spices & Masala)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
              <Button type="submit" size="sm" icon={<Plus className="w-3.5 h-3.5" />}>
                Add
              </Button>
            </div>
          </form>

          {/* Categories List */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              Existing Categories ({categories.length})
            </h4>

            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading categories...</div>
            ) : categories.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">No categories created yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 px-2 flex items-center justify-between hover:bg-slate-50 rounded-lg group">
                    {editingId === cat.id ? (
                      <div className="flex items-center space-x-2 flex-1 mr-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                        />
                        <button
                          onClick={() => handleUpdateCategory(cat.id)}
                          className="bg-indigo-600 text-white text-[11px] px-2.5 py-1 rounded font-medium"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-slate-500 text-[11px] px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-xs font-semibold text-slate-800">{cat.name}</p>
                          <p className="text-[10px] text-slate-500">
                            {cat._count?.products || 0} active products
                          </p>
                        </div>
                        <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100">
                          <button
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                            }}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-100"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
