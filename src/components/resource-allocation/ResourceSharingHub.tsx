import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Gift, Loader2, MapPin, PackageOpen, Plus, Search, Send, Share2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMySchool } from '../../hooks/useMySchool';
import { useLiveUpdates } from '../../hooks/useLiveUpdates';
import { schoolDetailService } from '../../services/schoolDetailService';
import { apiErrorMessage, resourceRequestService, SharedResourceItem } from '../../services/resourceRequestService';
import { EmptyState, Field, inputClass, Modal, PickedSchool, SchoolPicker, SectionHeader, StatusBadge, timeAgo } from './shared';

const FACILITY_OPTIONS: Record<string, string> = {
  library: 'Library',
  computerLab: 'Computer lab',
  scienceLab: 'Science lab',
  smartClassroom: 'Smart classroom',
  playground: 'Playground',
  auditorium: 'Auditorium',
  digitalLibrary: 'Digital library',
  internet: 'Internet',
};
const OTHER_OPTIONS: Record<string, string> = {
  teachingStaff: 'Teachers',
  desktops: 'Desktops',
  laptops: 'Laptops',
  projectors: 'Projectors',
  smartBoards: 'Smart boards',
  printers: 'Printers',
};

function ShareForm({
  open,
  onClose,
  schoolId,
  facilities,
  onShared,
}: {
  open: boolean;
  onClose: () => void;
  schoolId: string | null;
  facilities: Record<string, boolean>;
  onShared: (item: SharedResourceItem) => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState({ resourceType: '', totalQuantity: '', sharedQuantity: '', description: '', availableTo: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) setForm({ resourceType: '', totalQuantity: '', sharedQuantity: '', description: '', availableTo: '' });
  }, [open]);

  const facilityChoices = Object.entries(FACILITY_OPTIONS).filter(([key]) => facilities[key] === true);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(form.sharedQuantity) > Number(form.totalQuantity)) {
      toast.error('You can’t share more than you have.');
      return;
    }
    setSubmitting(true);
    try {
      const item = await resourceRequestService.share({
        schoolId: user?.role === 'SCHOOL_ADMIN' ? undefined : schoolId ?? undefined,
        resourceType: form.resourceType,
        totalQuantity: Number(form.totalQuantity),
        sharedQuantity: Number(form.sharedQuantity),
        description: form.description,
        availableTo: form.availableTo || undefined,
      });
      toast.success('Resource listed. Other schools can request it now.');
      onShared(item);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not share the resource.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Share a resource" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Resource" hint={facilityChoices.length === 0 ? 'No shareable facilities are listed in this school’s profile.' : undefined}>
          <select value={form.resourceType} onChange={set('resourceType')} required className={inputClass}>
            <option value="" disabled>
              Choose what to share
            </option>
            {facilityChoices.length > 0 && (
              <optgroup label="Facilities">
                {facilityChoices.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Staff & equipment">
              {Object.entries(OTHER_OPTIONS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </optgroup>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="You have">
            <input type="number" min={1} value={form.totalQuantity} onChange={set('totalQuantity')} required className={inputClass} />
          </Field>
          <Field label="Willing to share">
            <input
              type="number"
              min={1}
              max={form.totalQuantity || undefined}
              value={form.sharedQuantity}
              onChange={set('sharedQuantity')}
              required
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Available until (optional)">
          <input type="date" value={form.availableTo} onChange={set('availableTo')} min={new Date().toISOString().slice(0, 10)} className={inputClass} />
        </Field>
        <Field label="Notes (optional)">
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={2}
            maxLength={300}
            className={inputClass}
            placeholder="e.g. Lab available on Saturdays; teacher available for 2 periods a week"
          />
        </Field>
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !schoolId}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Share resource
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResourceCard({ item, action }: { item: SharedResourceItem; action?: React.ReactNode }) {
  return (
    <li className="flex flex-col rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold text-gray-900">{item.resourceLabel}</h4>
          <p className="text-sm text-gray-600">
            {item.sharedQuantity} of {item.totalQuantity} available to share
          </p>
        </div>
        <StatusBadge status={item.status} />
      </div>
      <p className="mt-2 truncate text-sm font-medium text-gray-800" title={item.schoolName}>
        {item.schoolName}
      </p>
      {item.location && (
        <p className="flex items-center gap-1 text-xs text-gray-500">
          <MapPin className="h-3 w-3" /> {item.location.district}, {item.location.state}
        </p>
      )}
      {item.description && <p className="mt-2 text-sm text-gray-600">{item.description}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-gray-500">
        <span>
          Listed {timeAgo(item.createdAt)}
          {item.availableTo && ` · until ${new Date(item.availableTo).toLocaleDateString()}`}
        </span>
        {action}
      </div>
    </li>
  );
}

export function ResourceSharingHub() {
  const { user } = useAuth();
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const mySchool = useMySchool();
  const [picked, setPicked] = useState<PickedSchool | null>(null);
  const [pickedFacilities, setPickedFacilities] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [available, setAvailable] = useState<SharedResourceItem[]>([]);
  const [mine, setMine] = useState<SharedResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [requesting, setRequesting] = useState<string | null>(null);

  const schoolId = isSchoolAdmin ? mySchool.udise : picked?.udise ?? null;
  const facilities = useMemo(() => {
    if (!isSchoolAdmin) return pickedFacilities;
    const raw = mySchool.detail?.availableFacilities;
    return ((Array.isArray(raw) ? raw[0] : raw) ?? {}) as Record<string, boolean>;
  }, [isSchoolAdmin, mySchool.detail, pickedFacilities]);

  useEffect(() => {
    if (isSchoolAdmin || !picked) {
      setPickedFacilities({});
      return;
    }
    schoolDetailService
      .getSchoolDetails(picked.udise)
      .then((data) => {
        const record = Array.isArray(data) ? data[0] : data;
        const raw = record?.availableFacilities;
        setPickedFacilities(((Array.isArray(raw) ? raw[0] : raw) ?? {}) as Record<string, boolean>);
      })
      .catch(() => setPickedFacilities({}));
  }, [isSchoolAdmin, picked]);

  const load = useCallback(async () => {
    try {
      const [availableList, mineList] = await Promise.all([
        resourceRequestService.listAvailableShared(schoolId ?? undefined),
        schoolId ? resourceRequestService.listMyShared(isSchoolAdmin ? undefined : schoolId) : Promise.resolve([]),
      ]);
      setAvailable(availableList);
      setMine(mineList);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not load shared resources.'));
    } finally {
      setLoading(false);
    }
  }, [schoolId, isSchoolAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveUpdates(['shared-resources'], () => load());

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return available;
    return available.filter((r) =>
      [r.resourceLabel, r.schoolName, r.location?.district, r.location?.state].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [available, query]);

  const request = async (item: SharedResourceItem) => {
    if (!schoolId) {
      toast.error(isSchoolAdmin ? 'Your account is not linked to a school.' : 'Choose the requesting school first.');
      return;
    }
    setRequesting(item.id);
    try {
      await resourceRequestService.requestShared(item.id, isSchoolAdmin ? undefined : schoolId);
      setAvailable((prev) => prev.filter((r) => r.id !== item.id));
      toast.success(`Requested ${item.resourceLabel.toLowerCase()} from ${item.schoolName}. It’s now awaiting approval.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not request this resource.'));
      load();
    } finally {
      setRequesting(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Resource Sharing Hub"
        description="Lend what your school has spare and borrow what it lacks from schools in the network."
        actions={
          <button
            onClick={() => setShowForm(true)}
            disabled={!schoolId}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Share a resource
          </button>
        }
      />

      {!isSchoolAdmin && (
        <div className="max-w-xl rounded-xl border border-gray-100 bg-gray-50 p-4">
          <p className="mb-2 text-sm font-medium text-gray-700">Acting for school</p>
          <SchoolPicker value={picked} onChange={setPicked} />
        </div>
      )}

      <div className="flex gap-1 rounded-lg bg-gray-100 p-1 sm:w-fit">
        {[
          { id: 'browse' as const, label: `Available to borrow (${available.length})`, icon: PackageOpen },
          { id: 'mine' as const, label: `Shared by ${isSchoolAdmin ? 'my school' : 'this school'} (${mine.length})`, icon: Gift },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium ${
              tab === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : tab === 'browse' ? (
        <>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by resource, school or district" className={`${inputClass} pl-9`} />
          </div>
          {visible.length === 0 ? (
            <EmptyState icon={Share2} title="Nothing available right now" description="When schools list resources to share, they appear here instantly." />
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((item) => (
                <ResourceCard
                  key={item.id}
                  item={item}
                  action={
                    <button
                      onClick={() => request(item)}
                      disabled={requesting === item.id || !schoolId}
                      title={!schoolId ? 'Choose the requesting school first' : undefined}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {requesting === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Request
                    </button>
                  }
                />
              ))}
            </ul>
          )}
        </>
      ) : !schoolId ? (
        <EmptyState icon={Gift} title="Choose a school to see what it shares" />
      ) : mine.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="Nothing shared yet"
          description="Have a lab that's free on weekends, or spare projectors? List them so nearby schools can use them."
          action={
            <button onClick={() => setShowForm(true)} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
              Share a resource →
            </button>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((item) => (
            <ResourceCard key={item.id} item={item} />
          ))}
        </ul>
      )}

      <ShareForm
        open={showForm}
        onClose={() => setShowForm(false)}
        schoolId={schoolId}
        facilities={facilities}
        onShared={(item) => {
          setMine((prev) => [item, ...prev]);
          setTab('mine');
        }}
      />
    </div>
  );
}
