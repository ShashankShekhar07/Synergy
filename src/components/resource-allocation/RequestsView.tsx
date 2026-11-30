import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  Inbox,
  Loader2,
  MapPin,
  PackageCheck,
  Plus,
  Radio,
  Search,
  XCircle,
} from 'lucide-react';
import { useMySchool } from '../../hooks/useMySchool';
import { useLiveUpdates } from '../../hooks/useLiveUpdates';
import {
  apiErrorMessage,
  RequestStatus,
  ResourceRequestItem,
  resourceRequestService,
} from '../../services/resourceRequestService';
import { NewRequestModal } from './NewRequestModal';
import {
  EmptyState,
  formatINR,
  inputClass,
  PriorityBadge,
  SectionHeader,
  StatTile,
  StatusBadge,
  timeAgo,
} from './shared';

function useResourceRequests(school?: string | null) {
  const [requests, setRequests] = useState<ResourceRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setRequests(await resourceRequestService.list(school ? { school } : {}));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load requests.'));
    } finally {
      setLoading(false);
    }
  }, [school]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveUpdates(['resource-requests'], (event) => {
    if (!school || !event.school || event.school === school) load();
  });

  const upsert = (item: ResourceRequestItem) =>
    setRequests((prev) => [item, ...prev.filter((r) => r.id !== item.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

  return { requests, loading, error, upsert, reload: load };
}

function LiveIndicator() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
      <Radio className="h-3.5 w-3.5 animate-pulse" /> Live
    </span>
  );
}

function RequestRow({
  request,
  showSchool,
  actions,
}: {
  request: ResourceRequestItem;
  showSchool: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <li className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-gray-900">{request.requestType}</h4>
            <StatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
            {request.fromSharing && (
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">Via sharing</span>
            )}
          </div>
          {showSchool && (
            <p className="mt-1 flex items-center gap-1 text-sm text-gray-600">
              <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="truncate">
                {request.schoolName ?? 'Unknown school'} · UDISE {request.schoolUdiseCode}
                {request.district && ` · ${request.district}, ${request.state}`}
              </span>
            </p>
          )}
          {request.details && <p className="mt-2 text-sm text-gray-600">{request.details}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-500">
            <span>
              Qty <strong className="text-gray-800">{request.quantity}</strong>
            </span>
            <span>
              Est. <strong className="text-gray-800">{formatINR(request.estimatedCost)}</strong>
            </span>
            <span title={new Date(request.createdAt).toLocaleString()}>Submitted {timeAgo(request.createdAt)}</span>
            {request.updatedAt !== request.createdAt && request.status !== 'pending' && (
              <span title={new Date(request.updatedAt).toLocaleString()}>Updated {timeAgo(request.updatedAt)}</span>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}

const STATUS_FILTERS: ('all' | RequestStatus)[] = ['all', 'pending', 'approved', 'completed', 'rejected'];

function countBy(requests: ResourceRequestItem[]) {
  return requests.reduce(
    (acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }),
    {} as Record<string, number>
  );
}

/** School admin: submit requests and follow their status. */
export function SchoolRequestsDashboard() {
  const mySchool = useMySchool();
  const { requests, loading, error, upsert } = useResourceRequests(mySchool.udise);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'all' | RequestStatus>('all');
  const counts = useMemo(() => countBy(requests), [requests]);
  const visible = filter === 'all' ? requests : requests.filter((r) => r.status === filter);

  if (!mySchool.loading && !mySchool.udise) {
    return (
      <EmptyState
        icon={Inbox}
        title="Your account isn't linked to a school"
        description="Ask a super admin to link your account to your school's UDISE code."
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title={mySchool.name ?? 'My resource requests'}
        description={
          mySchool.udise
            ? `UDISE ${mySchool.udise}${mySchool.location ? ` · ${mySchool.location}` : ''}`
            : 'Loading your school…'
        }
        actions={
          <>
            <LiveIndicator />
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Submit new request
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Pending" value={counts.pending ?? 0} icon={Clock} tone="amber" />
        <StatTile label="Approved" value={counts.approved ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatTile label="Completed" value={counts.completed ?? 0} icon={PackageCheck} tone="indigo" />
        <StatTile label="Rejected" value={counts.rejected ?? 0} icon={XCircle} tone="rose" />
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
              filter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {s} {s !== 'all' && counts[s] ? `(${counts[s]})` : ''}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={requests.length === 0 ? 'No requests yet' : `No ${filter} requests`}
          description="Requests you submit appear here, and their status updates automatically when they're reviewed."
          action={
            requests.length === 0 && (
              <button onClick={() => setShowForm(true)} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
                Submit your first request →
              </button>
            )
          }
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <RequestRow key={r.id} request={r} showSchool={false} />
          ))}
        </ul>
      )}

      <NewRequestModal open={showForm} onClose={() => setShowForm(false)} onCreated={upsert} />
    </div>
  );
}

/** Super admin: review every school's requests as they arrive. */
export function RequestReviewBoard() {
  const { requests, loading, error, upsert } = useResourceRequests(null);
  const [filter, setFilter] = useState<'all' | RequestStatus>('pending');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const counts = useMemo(() => countBy(requests), [requests]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter(
      (r) =>
        (filter === 'all' || r.status === filter) &&
        (!q ||
          [r.schoolName, r.schoolUdiseCode, r.requestType, r.details, r.district, r.state]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)))
    );
  }, [requests, filter, query]);

  const pendingValue = requests.filter((r) => r.status === 'pending').reduce((sum, r) => sum + (r.estimatedCost || 0), 0);

  const changeStatus = async (request: ResourceRequestItem, status: RequestStatus) => {
    setBusy(request.id);
    const previous = request;
    upsert({ ...request, status, updatedAt: new Date().toISOString() });
    try {
      upsert(await resourceRequestService.setStatus(request.id, status));
      toast.success(`Request ${status}.`);
    } catch (err) {
      upsert(previous);
      toast.error(apiErrorMessage(err, 'Could not update the request.'));
    } finally {
      setBusy(null);
    }
  };

  const actionsFor = (r: ResourceRequestItem) => {
    const disabled = busy === r.id;
    const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50';
    if (r.status === 'pending') {
      return (
        <>
          <button disabled={disabled} onClick={() => changeStatus(r, 'approved')} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
            <CheckCircle2 className="h-4 w-4" /> Approve
          </button>
          <button disabled={disabled} onClick={() => changeStatus(r, 'rejected')} className={`${btn} bg-white text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50`}>
            <XCircle className="h-4 w-4" /> Reject
          </button>
        </>
      );
    }
    if (r.status === 'approved') {
      return (
        <button disabled={disabled} onClick={() => changeStatus(r, 'completed')} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-700`}>
          <PackageCheck className="h-4 w-4" /> Mark delivered
        </button>
      );
    }
    return (
      <button disabled={disabled} onClick={() => changeStatus(r, 'pending')} className={`${btn} text-gray-600 hover:bg-gray-100`}>
        Reopen
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Resource requests"
        description="New requests from schools appear here instantly — no refresh needed."
        actions={
          <>
            <LiveIndicator />
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Plus className="h-4 w-4" /> Request for a school
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Awaiting review" value={counts.pending ?? 0} icon={Clock} tone="amber" />
        <StatTile label="Approved" value={counts.approved ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatTile label="Delivered" value={counts.completed ?? 0} icon={PackageCheck} tone="indigo" />
        <StatTile label="Pending value" value={formatINR(pendingValue)} icon={IndianRupee} tone="sky" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
                filter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s} {s === 'all' ? `(${requests.length})` : counts[s] ? `(${counts[s]})` : ''}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search school, UDISE, type…"
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={filter === 'pending' && !query ? 'All caught up' : 'No matching requests'}
          description={filter === 'pending' && !query ? 'New requests will pop up here as soon as schools submit them.' : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <RequestRow key={r.id} request={r} showSchool actions={actionsFor(r)} />
          ))}
        </ul>
      )}

      <NewRequestModal open={showForm} onClose={() => setShowForm(false)} onCreated={upsert} />
    </div>
  );
}
