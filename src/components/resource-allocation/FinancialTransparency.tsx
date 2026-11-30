import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../../contexts/AuthContext';
import { useLiveUpdates } from '../../hooks/useLiveUpdates';
import api from '../../services/api';
import { apiErrorMessage } from '../../services/resourceRequestService';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { DollarSign, TrendingUp, AlertTriangle } from 'lucide-react';
import { financialService, BudgetOverview, AllocationData, FundingSource } from '../../services/financialService';
import { LoadingSpinner } from '../common/LoadingSpinner';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#8b5cf6', '#ec4899', '#14b8a6'];

export function FinancialTransparency() {
  const { user } = useAuth();
  const canAddSponsor = user?.role === 'SUPER_ADMIN';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [budgetData, setBudgetData] = useState<BudgetOverview | null>(null);
  const [allocationData, setAllocationData] = useState<AllocationData[]>([]);
  const [fundingData, setFundingData] = useState<FundingSource[]>([]);
  const [newFunding, setNewFunding] = useState<{ name: string; value: string }>({ name: '', value: '' });
  const [saving, setSaving] = useState(false);

  const fetchFinancialData = useCallback(async () => {
    try {
      const [budget, allocation, funding] = await Promise.all([
        financialService.getBudgetOverview().catch(() => null),
        financialService.getAllocationUtilization(),
        financialService.getFundingSources(),
      ]);
      setBudgetData(budget);
      setAllocationData(allocation);
      setFundingData(funding);
      setError(null);
    } catch (err) {
      setError('Failed to fetch financial data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFinancialData();
  }, [fetchFinancialData]);

  useLiveUpdates(['finance'], () => fetchFinancialData());

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(newFunding.value);
    if (!newFunding.name.trim() || !(value > 0)) {
      toast.error('Enter a sponsor name and an amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/resource-plans/addFundingSource', { name: newFunding.name.trim(), value });
      setNewFunding({ name: '', value: '' });
      await fetchFinancialData();
      toast.success('Sponsor added.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not add the sponsor.'));
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (amount: number) => {
    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(1)} Cr`;
    }
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)}L`;
    }
    return `₹${amount.toLocaleString()}`;
  };

  // Calculate total funding dynamically from fundingData
  const totalFunding = fundingData.reduce((total, source) => total + source.value, 0);

  if (loading) return <LoadingSpinner />;
  if (error) return <div className="text-red-600 p-4">{error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold">Financial Transparency</h2>
          <p className="text-gray-600 mt-1">Track resource allocation and utilization</p>
        </div>
      </div>

      {canAddSponsor && (
        <form onSubmit={handleAddSponsor} className="mb-6 rounded-xl border border-gray-100 bg-gray-50 p-4">
          <h3 className="text-base font-medium mb-3">Add new sponsor</h3>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              placeholder="Sponsor name"
              value={newFunding.name}
              onChange={(e) => setNewFunding({ ...newFunding, name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              min={1}
              placeholder="Amount (₹)"
              value={newFunding.value}
              onChange={(e) => setNewFunding({ ...newFunding, value: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm sm:max-w-[200px]"
              required
            />
            <button
              type="submit"
              disabled={saving}
              className="whitespace-nowrap rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Add sponsor'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-green-50 p-4 rounded-lg">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-100 rounded-lg">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <h3 className="font-medium">Total Funding</h3>
          </div>
          <p className="text-2xl font-bold text-green-600">
            {formatCurrency(totalFunding)}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {fundingData.length} funding {fundingData.length === 1 ? 'source' : 'sources'}
          </p>
        </div>

        <div className="bg-blue-50 p-4 rounded-lg">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-blue-600" />
            </div>
            <h3 className="font-medium">Utilization Rate</h3>
          </div>
          <p className="text-2xl font-bold text-blue-600">
            {budgetData ? `${budgetData.utilization_rate}%` : '—'}
          </p>
          <p className="text-sm text-gray-600 mt-1">Current fiscal year</p>
        </div>

        <div className="bg-yellow-50 p-4 rounded-lg">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <AlertTriangle className="h-6 w-6 text-yellow-600" />
            </div>
            <h3 className="font-medium">Cost Savings</h3>
          </div>
          <p className="text-2xl font-bold text-yellow-600">
            {budgetData ? formatCurrency(budgetData.savings) : '—'}
          </p>
          <p className="text-sm text-gray-600 mt-1">Through optimizations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-medium mb-4">Budget Allocation vs Utilization</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={allocationData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" />
                <YAxis tickFormatter={(value) => formatCurrency(Number(value))} width={80} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Legend />
                <Bar dataKey="allocated" name="Allocated Budget" fill="#4f46e5" />
                <Bar dataKey="utilized" name="Utilized Amount" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-medium mb-4">Funding Sources</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={fundingData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => (percent >= 0.05 ? `${name} (${(percent * 100).toFixed(0)}%)` : '')}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {fundingData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
