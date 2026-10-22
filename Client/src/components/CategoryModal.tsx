import React, { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2, FolderPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';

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
  const [newCatDesc, setNewCatDesc] = useState('');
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
        body: JSON.stringify({
          name: newCatName.trim(),
          description: newCatDesc.trim() || undefined,
        }),
      });
      setNewCatName('');
      setNewCatDesc('');
      setStatusMsg({ type: 'success', text: 'Category created successfully!' });
      await fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to create category' });
    }
  };

  const handleUpdateCategory = async (id: string) => {
    if (!editName.trim()) return;
    setStatusMsg(null);

    try {
      await apiRequest(`/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editName.trim() }),
      });
      setEditingId(null);
      setStatusMsg({ type: 'success', text: 'Category updated successfully!' });
      await fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update category' });
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    setStatusMsg(null);

    try {
      await apiRequest(`/categories/${id}`, {
        method: 'DELETE',
      });
      setStatusMsg({ type: 'success', text: `Category "${name}" deleted successfully!` });
      await fetchCategories();
      onCategoryChanged();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to delete category' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FolderPlus className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Categories Management (कैटेगरी)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-4">
          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Add Category Form */}
          <form onSubmit={handleAddCategory} className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl space-y-2">
            <h4 className="text-xs font-bold text-slate-300">Add New Category</h4>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Category Name (e.g. Spices & Masala)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-1.5 rounded-lg flex items-center justify-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {/* Categories List */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
              Existing Categories ({categories.length})
            </h4>

            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading categories...</div>
            ) : categories.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">No categories created yet.</div>
            ) : (
              <div className="divide-y divide-slate-800 max-h-60 overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 px-2 flex items-center justify-between hover:bg-slate-800/40 rounded-lg group">
                    {editingId === cat.id ? (
                      <div className="flex items-center space-x-2 flex-1 mr-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          onClick={() => handleUpdateCategory(cat.id)}
                          className="bg-emerald-600 text-white text-[11px] px-2 py-1 rounded"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-slate-400 text-[11px] px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-xs font-semibold text-slate-200">{cat.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {cat._count?.products || 0} active products
                          </p>
                        </div>
                        <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100">
                          <button
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                            }}
                            className="p-1.5 text-slate-400 hover:text-emerald-400 rounded hover:bg-slate-800"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800"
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
        <div className="p-3 bg-slate-950/60 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 rounded-xl border border-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
