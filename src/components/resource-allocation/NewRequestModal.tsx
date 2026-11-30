import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Loader2, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMySchool } from '../../hooks/useMySchool';
import {
  apiErrorMessage,
  RequestPriority,
  RequestType,
  ResourceRequestItem,
  resourceRequestService,
} from '../../services/resourceRequestService';
import { Field, inputClass, Modal, PickedSchool, SchoolPicker } from './shared';

const REQUEST_TYPES: { value: RequestType; hint: string }[] = [
  { value: 'Infrastructure', hint: 'Classrooms, toilets, boundary walls, repairs' },
  { value: 'Teaching Staff', hint: 'Additional or subject-specific teachers' },
  { value: 'Technology', hint: 'Computers, projectors, smart boards, internet' },
  { value: 'Learning Materials', hint: 'Books, lab kits, teaching aids' },
  { value: 'Others', hint: 'Anything else — describe it below' },
];

const PRIORITIES: RequestPriority[] = ['low', 'medium', 'high', 'critical'];

const emptyForm = {
  requestType: '' as RequestType | '',
  details: '',
  quantity: '',
  estimatedCost: '',
  priority: 'medium' as RequestPriority,
};

export function NewRequestModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (request: ResourceRequestItem) => void;
}) {
  const { user } = useAuth();
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const mySchool = useMySchool();
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setForm(emptyForm);
      if (!isSchoolAdmin) setSchool(null);
    }
  }, [open, isSchoolAdmin]);

  const udise = isSchoolAdmin ? mySchool.udise : school?.udise;
  const set = (key: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!udise) {
      toast.error(isSchoolAdmin ? 'Your account is not linked to a school.' : 'Choose a school first.');
      return;
    }
    if (!form.requestType) return;
    setSubmitting(true);
    try {
      const created = await resourceRequestService.create({
        schoolUdiseCode: isSchoolAdmin ? undefined : udise,
        requestType: form.requestType,
        details: form.details,
        quantity: Number(form.quantity),
        estimatedCost: Number(form.estimatedCost || 0),
        priority: form.priority,
      });
      toast.success('Request submitted. The super admin can see it now.');
      onCreated(created);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not submit the request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedType = REQUEST_TYPES.find((t) => t.value === form.requestType);

  return (
    <Modal open={open} title="Submit new resource request" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {isSchoolAdmin ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="School UDISE code">
              <div className="relative">
                <input value={mySchool.udise ?? 'Not linked'} disabled className={`${inputClass} pr-8`} />
                <Lock className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>
            </Field>
            <Field label="School">
              <input
                value={mySchool.loading ? 'Loading…' : mySchool.name ?? 'School profile not analyzed yet'}
                disabled
                className={inputClass}
              />
            </Field>
          </div>
        ) : (
          <Field label="School" hint="Submitting on behalf of a school">
            <SchoolPicker value={school} onChange={setSchool} />
          </Field>
        )}

        <Field label="Request type" hint={selectedType?.hint}>
          <select value={form.requestType} onChange={set('requestType')} required className={inputClass}>
            <option value="" disabled>
              Select a type
            </option>
            {REQUEST_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.value}
              </option>
            ))}
          </select>
        </Field>

        <Field label={form.requestType === 'Others' ? 'What do you need?' : 'Details (optional)'}>
          <textarea
            value={form.details}
            onChange={set('details')}
            required={form.requestType === 'Others'}
            rows={3}
            maxLength={500}
            className={inputClass}
            placeholder="Explain why this is needed and how it will be used"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Quantity">
            <input type="number" min={1} value={form.quantity} onChange={set('quantity')} required className={inputClass} />
          </Field>
          <Field label="Estimated cost (₹)">
            <input
              type="number"
              min={0}
              step="any"
              value={form.estimatedCost}
              onChange={set('estimatedCost')}
              required
              className={inputClass}
            />
          </Field>
          <Field label="Priority">
            <select value={form.priority} onChange={set('priority')} className={`${inputClass} capitalize`}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !udise}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit request
          </button>
        </div>
      </form>
    </Modal>
  );
}
