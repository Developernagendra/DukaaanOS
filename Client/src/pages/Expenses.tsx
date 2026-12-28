import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Search,
  Plus,
  RefreshCw,
  Calendar,
  IndianRupee,
  Edit2,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { Expense, ExpenseModal } from '../components/ExpenseModal.js';
import { Badge, Button, Card, EmptyState, ConfirmModal } from '../components/ui/index.js';

export const Expenses: React.FC = () => {
  const { t } = useLanguage();
  const { activeShop } = useAuth();
  const { showToast } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [summary, setSummary] = useState<{
    today: { totalAmount: number; count: number };
    thisMonth: { totalAmount: number; count: number };
    allTime: { totalAmount: number; count: number };
    categoryBreakdown: Array<{ category: string; totalAmount: number; count: number; percentage: number }>;
  }>({
    today: { totalAmount: 0, count: 0 },
    thisMonth: { totalAmount: 0, count: 0 },
    allTime: { totalAmount: 0, count: 0 },
    categoryBreakdown: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (categoryFilter) params.append('category', categoryFilter);
      if (paymentMethodFilter) params.append('paymentMethod', paymentMethodFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      params.append('limit', '50');

      const [data, summaryData] = await Promise.all([
        apiRequest<{ expenses: Expense[]; pagination: { total: number } }>(`/expenses?${params.toString()}`),
        apiRequest<any>('/expenses/summary'),
      ]);

      setExpenses(data.expenses || []);
      setTotalCount(data.pagination?.total || 0);
      if (summaryData) {
        setSummary(summaryData);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchExpenses();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, categoryFilter, paymentMethodFilter, startDate, endDate, activeShop]);

  const handleOpenAdd = () => {
    setEditingExpense(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpenseId) return;
    try {
      await apiRequest(`/expenses/${deletingExpenseId}`, { method: 'DELETE' });
      setDeletingExpenseId(null);
      fetchExpenses();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete expense', 'error');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t('expensesTitle')}
            </h1>
            <Badge variant="neutral">
              {totalCount} Records
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t('expensesSubtitle')}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenAdd}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          <span>{t('addExpense')}</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Today's Expenses */}
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t('todayExpenses')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-rose-600 mt-1">
            ₹{summary.today.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {summary.today.count} expense records today
          </span>
        </Card>

        {/* This Month's Expenses */}
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t('thisMonthExpenses')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
            ₹{summary.thisMonth.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {summary.thisMonth.count} monthly operating costs
          </span>
        </Card>

        {/* All-Time Expenses */}
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t('allTimeExpenses')}
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
            ₹{summary.allTime.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Lifetime recorded expenses
          </span>
        </Card>
      </div>

      {/* Category Breakdown Badges */}
      {summary.categoryBreakdown.length > 0 && (
        <Card className="p-4 space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
            Monthly Category Breakdown
          </span>
          <div className="flex flex-wrap gap-2">
            {summary.categoryBreakdown.map((item) => (
              <div
                key={item.category}
                className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono"
              >
                <span className="font-sans font-medium text-slate-700">{item.category}:</span>
                <span className="font-bold text-slate-900">₹{item.totalAmount.toFixed(0)}</span>
                <span className="text-[10px] text-slate-400">({item.percentage}%)</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Search & Filters */}
      <Card className="p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, payee, notes..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
          >
            <option value="">All Categories</option>
            {['Rent', 'Electricity', 'Staff salary', 'Transport', 'Packaging', 'Repairs', 'Internet/mobile', 'Tea/Snacks', 'Other'].map(
              (cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              )
            )}
          </select>

          {/* Payment Method Filter */}
          <select
            value={paymentMethodFilter}
            onChange={(e) => setPaymentMethodFilter(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
          >
            <option value="">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CARD">Card / Other</option>
          </select>

          {/* Date Range Inputs */}
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
            title="End Date"
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={fetchExpenses}
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {/* Main Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
            Loading expenses...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-600 text-xs flex items-center justify-center space-x-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        ) : expenses.length === 0 ? (
          <div className="py-16">
            <EmptyState
              icon={<Wallet className="w-10 h-10 text-slate-400" />}
              title="No Expense Records Found"
              description="Start tracking daily store overheads like tea, rent, electricity and transport."
              action={{
                label: 'Record First Expense',
                onClick: handleOpenAdd
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200 text-[11px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Title / Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Payment Mode</th>
                  <th className="py-3 px-4">Payee / Supplier</th>
                  <th className="py-3 px-4">Reference / Notes</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 text-slate-500 font-mono">
                      {new Date(exp.expenseDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900 block">{exp.title}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="neutral" size="sm">
                        {exp.category}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-sm">
                      ₹{exp.amount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                        {exp.paymentMethod}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      {exp.payeeName || exp.supplier?.name || <span className="text-slate-400">—</span>}
                    </td>

                    <td className="py-3.5 px-4 text-slate-500">
                      {exp.referenceNumber && (
                        <span className="font-mono text-slate-700 block text-[11px]">
                          Ref: {exp.referenceNumber}
                        </span>
                      )}
                      <span>{exp.notes || '—'}</span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => handleOpenEdit(exp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Edit Expense"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingExpenseId(exp.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Expense"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Expense Modal */}
      <ExpenseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchExpenses}
        expense={editingExpense}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingExpenseId)}
        onClose={() => setDeletingExpenseId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense Record"
        message="Are you sure you want to permanently delete this expense record from the ledger? This action cannot be undone."
        confirmText="Delete Expense"
        variant="danger"
      />
    </div>
  );
};
