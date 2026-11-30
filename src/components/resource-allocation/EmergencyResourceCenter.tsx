import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Plus,
  ShieldAlert,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMySchool } from '../../hooks/useMySchool';
import { useLiveUpdates } from '../../hooks/useLiveUpdates';
import {
  apiErrorMessage,
  EmergencyPriority,
  EmergencyRequestItem,
  EmergencyStatus,
  EmergencyType,
  resourceRequestService,
} from '../../services/resourceRequestService';
import {
  EmptyState,
  Field,
  inputClass,
  Modal,
  PickedSchool,
  PriorityBadge,
  SchoolPicker,
  SectionHeader,
  StatTile,
  StatusBadge,
  timeAgo,
} from './shared';

const TYPE_LABELS: Record<EmergencyType, string> = {
  natural_disaster: 'Natural disaster',
  infrastructure_failure: 'Infrastructure failure',
  health_emergency: 'Health emergency',
  other: 'Other emergency',
};

const QUICK_RESOURCES = [
  'Temporary classrooms',
  'First aid kits',
  'Drinking water',
  'Structural assessment',
  'Food supplies',
  'Tarpaulins',
  'Generator',
  'Medical team',
];

const NEXT_STEPS: Partial<Record<EmergencyStatus, { status: EmergencyStatus; label: string; icon: React.ElementType; style: string }[]>> = {
  pending: [
    { status: 'approved', label: 'Approve', icon: CheckCircle2, style: 'bg-emerald-600 text-white hover:bg-emerald-700' },
    { status: 'rejected', label: 'Reject', icon: X, style: 'bg-white text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50' },
  ],
  approved: [{ status: 'dispatched', label: 'Mark dispatched', icon: Truck, style: 'bg-sky-600 text-white hover:bg-sky-700' }],
  dispatched: [{ status: 'resolved', label: 'Mark resolved', icon: CheckCircle2, style: 'bg-indigo-600 text-white hover:bg-indigo-700' }],
};

function NewEmergencyModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (item: EmergencyRequestItem) => void;
}) {
  const { user } = useAuth();
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const mySchool = useMySchool();
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [type, setType] = useState<EmergencyType>('natural_disaster');
  const [priority, setPriority] = useState<EmergencyPriority>('high');
  const [resources, setResources] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setType('natural_disaster');
      setPriority('high');
      setResources([]);
      setCustom('');
      setDescription('');
      if (!isSchoolAdmin) setSchool(null);
    }
  }, [open, isSchoolAdmin]);

  const toggle = (r: string) => setResources((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  const addCustom = () => {
    const value = custom.trim();
    if (value && !resources.includes(value)) setResources((prev) => [...prev, value]);
    setCustom('');
  };

  const udise = isSchoolAdmin ? mySchool.udise : school?.udise;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!udise) {
      toast.error(isSchoolAdmin ? 'Your account is not linked to a school.' : 'Choose a school first.');
      return;
    }
    if (resources.length === 0) {
      toast.error('Select at least one resource you need.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await resourceRequestService.createEmergency({
        schoolUdiseCode: isSchoolAdmin ? undefined : udise,
        type,
        priority,
        resourcesNeeded: resources,
        description,
      });
      toast.success('Emergency request sent. Responders have been notified.');
      onCreated(created);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not send the emergency request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="New emergency request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {isSchoolAdmin ? (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {mySchool.loading ? 'Loading your school…' : mySchool.name ?? 'School profile not analyzed yet'}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-600">
                  <MapPin className="h-3.5 w-3.5" /> {mySchool.location || '—'} · UDISE {mySchool.udise ?? '—'}
                </p>
              </div>
              <Lock className="h-4 w-4 flex-shrink-0 text-gray-400" aria-label="Filled from your school profile" />
            </div>
          </div>
        ) : (
          <Field label="School" hint="School name and location are filled from the school's profile">
            <SchoolPicker value={school} onChange={setSchool} />
          </Field>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Emergency type">
            <select value={type} onChange={(e) => setType(e.target.value as EmergencyType)} className={inputClass}>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 p-1">
              {(['medium', 'high', 'critical'] as EmergencyPriority[]).map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`rounded-md py-1.5 text-sm font-medium capitalize ${
                    priority === p ? (p === 'critical' ? 'bg-rose-600 text-white' : 'bg-white text-gray-900 shadow-sm') : 'text-gray-600'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <Field label="Resources needed">
          <div className="flex flex-wrap gap-2">
            {[...new Set([...QUICK_RESOURCES, ...resources])].map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => toggle(r)}
                className={`rounded-full px-3 py-1 text-sm ${
                  resources.includes(r) ? 'bg-rose-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustom();
                }
              }}
              placeholder="Add something else…"
              className={inputClass}
            />
            <button type="button" onClick={addCustom} className="rounded-lg bg-gray-100 px-3 text-sm font-medium text-gray-700 hover:bg-gray-200">
              Add
            </button>
          </div>
        </Field>

        <Field label="What happened? (optional)">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={600}
            className={inputClass}
            placeholder="Briefly describe the situation and how many students are affected"
          />
        </Field>

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !udise}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
            Send emergency request
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function EmergencyResourceCenter() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const [items, setItems] = useState<EmergencyRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | EmergencyPriority>('all');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await resourceRequestService.listEmergencies());
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not load emergency requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useLiveUpdates(['emergency-requests'], (event) => {
    if (isSuperAdmin && event.action === 'created' && event.priority === 'critical') {
      toast.error('New critical emergency request received', { toastId: event.id });
    }
    load();
  });

  const upsert = (item: EmergencyRequestItem) => setItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);

  const setStatus = async (item: EmergencyRequestItem, status: EmergencyStatus) => {
    setBusy(item.id);
    try {
      upsert(await resourceRequestService.setEmergencyStatus(item.id, status));
      toast.success(`Marked as ${status}.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not update the emergency request.'));
    } finally {
      setBusy(null);
    }
  };

  const active = items.filter((i) => !['resolved', 'rejected'].includes(i.status));
  const visible = useMemo(
    () => items.filter((i) => filter === 'all' || i.priority === filter),
    [items, filter]
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Emergency Resource Center"
        description={
          isSuperAdmin
            ? 'Every emergency reported by schools, updated live.'
            : 'Report an emergency at your school and track the response.'
        }
        actions={
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
          >
            <Plus className="h-4 w-4" /> New emergency request
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Active" value={active.length} icon={ShieldAlert} tone="rose" />
        <StatTile label="Critical active" value={active.filter((i) => i.priority === 'critical').length} icon={AlertTriangle} tone="rose" />
        <StatTile label="Dispatched" value={items.filter((i) => i.status === 'dispatched').length} icon={Truck} tone="sky" />
        <StatTile label="Resolved" value={items.filter((i) => i.status === 'resolved').length} icon={CheckCircle2} tone="emerald" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'critical', 'high', 'medium'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
              filter === f ? 'bg-rose-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No emergency requests"
          description="Hopefully it stays that way. If something happens, report it here and responders are notified immediately."
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <li
              key={item.id}
              className={`rounded-xl border bg-white p-4 shadow-sm ${
                item.priority === 'critical' && !['resolved', 'rejected'].includes(item.status)
                  ? 'border-rose-200 ring-1 ring-rose-100'
                  : 'border-gray-100'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={item.priority} />
                    <StatusBadge status={item.status} />
                    <span className="text-sm font-medium text-gray-700">{TYPE_LABELS[item.type]}</span>
                  </div>
                  <h3 className="mt-2 font-semibold text-gray-900">{item.schoolName}</h3>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {item.location}
                    </span>
                    <span className="flex items-center gap-1" title={new Date(item.requestedAt).toLocaleString()}>
                      <Clock className="h-3.5 w-3.5" /> {timeAgo(item.requestedAt)}
                    </span>
                  </div>
                  {item.description && <p className="mt-2 text-sm text-gray-600">{item.description}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.resourcesNeeded.map((r) => (
                      <span key={r} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                {isSuperAdmin && NEXT_STEPS[item.status] && (
                  <div className="flex flex-wrap gap-2">
                    {NEXT_STEPS[item.status]!.map(({ status, label, icon: Icon, style }) => (
                      <button
                        key={status}
                        disabled={busy === item.id}
                        onClick={() => setStatus(item, status)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${style}`}
                      >
                        <Icon className="h-4 w-4" /> {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <NewEmergencyModal open={showForm} onClose={() => setShowForm(false)} onCreated={upsert} />
    </div>
  );
}
