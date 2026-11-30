import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { motion } from 'framer-motion';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Circle,
  CircleDot,
  ClipboardList,
  Flag,
  History,
  Lightbulb,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import api from '../../../services/api';
import { useMySchool } from '../../../hooks/useMySchool';
import { useLiveUpdates } from '../../../hooks/useLiveUpdates';
import { resourceRequestService, ResourceRequestItem } from '../../../services/resourceRequestService';
import { School } from '../../../types/school';

type MilestoneStatus = 'upcoming' | 'in-progress' | 'completed';

interface Milestone {
  _id: string;
  title: string;
  description?: string;
  status: MilestoneStatus;
  priority?: 'high' | 'medium' | 'low';
  dueDate?: string;
  completedAt?: string;
}

interface Recommendation {
  _id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  impact?: string;
}

interface ProgressRecord {
  metrics?: Record<'overall' | 'infrastructure' | 'staffTraining' | 'compliance', { current: number; previous: number }>;
  milestones: Milestone[];
  recommendations: Recommendation[];
  lastUpdated?: string;
}

interface Activity {
  date: string;
  title: string;
  type: string;
  status: string;
  description: string;
}

const NEXT_STATUS: Record<MilestoneStatus, MilestoneStatus> = {
  upcoming: 'in-progress',
  'in-progress': 'completed',
  completed: 'upcoming',
};

const PRIORITY_DOT: Record<string, string> = { high: 'bg-rose-500', medium: 'bg-amber-500', low: 'bg-emerald-500' };

function MetricCard({
  label,
  icon: Icon,
  metric,
  hint,
}: {
  label: string;
  icon: React.ElementType;
  metric?: { current: number; previous: number };
  hint: string;
}) {
  const current = Math.round(metric?.current ?? 0);
  const change = Math.round((metric?.current ?? 0) - (metric?.previous ?? 0));
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <Icon className="h-5 w-5 text-indigo-500" />
      </div>
      <p className="mt-2 text-3xl font-bold text-gray-900">{current}%</p>
      <div className="mt-2 h-1.5 rounded-full bg-gray-100">
        <motion.div className="h-1.5 rounded-full bg-indigo-500" initial={{ width: 0 }} animate={{ width: `${Math.min(current, 100)}%` }} />
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
        {change !== 0 &&
          (change > 0 ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />
          ))}
        <span className={change > 0 ? 'text-emerald-700' : change < 0 ? 'text-rose-700' : ''}>
          {change === 0 ? 'No change' : `${change > 0 ? '+' : ''}${change} pts`}
        </span>
        <span>· {hint}</span>
      </p>
    </div>
  );
}

function Journey({ school }: { school: School }) {
  const standard = school.currentStructure?.toLowerCase().includes('standard');
  const steps = [
    { label: 'School analyzed', done: true },
    { label: standard ? 'Standard structure confirmed' : 'Structure gaps identified', done: true },
    { label: 'Transition in progress', done: school.transitionStatus !== 'pending' },
    { label: 'Standardized', done: school.transitionStatus === 'completed' },
  ];
  const activeIndex = steps.findIndex((s) => !s.done);

  return (
    <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {steps.map((step, i) => {
        const state = step.done ? 'done' : i === activeIndex ? 'active' : 'todo';
        return (
          <li key={step.label} className="relative">
            <div className="flex items-center gap-2">
              {state === 'done' ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              ) : state === 'active' ? (
                <CircleDot className="h-6 w-6 text-indigo-600" />
              ) : (
                <Circle className="h-6 w-6 text-gray-300" />
              )}
              {i < steps.length - 1 && (
                <div className={`hidden h-0.5 flex-1 sm:block ${step.done ? 'bg-emerald-300' : 'bg-gray-200'}`} />
              )}
            </div>
            <p className={`mt-2 text-sm ${state === 'todo' ? 'text-gray-400' : 'font-medium text-gray-800'}`}>{step.label}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function SchoolAdminProgress() {
  const mySchool = useMySchool();
  const [school, setSchool] = useState<School & { _id: string } | null>(null);
  const [progress, setProgress] = useState<ProgressRecord | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [requests, setRequests] = useState<ResourceRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  const loadActivity = useCallback(async (schoolId: string) => {
    try {
      const [activityRes, requestList] = await Promise.all([
        api.get<Activity[]>(`/school-progress/${schoolId}/activity`),
        resourceRequestService.list(),
      ]);
      setActivity(activityRes.data);
      setRequests(requestList);
    } catch {
      /* secondary panels; keep previous data */
    }
  }, []);

  const load = useCallback(async () => {
    if (!mySchool.udise) return;
    setLoading(true);
    setError(null);
    try {
      const { data: card } = await api.get(`/schools/udise/${mySchool.udise}`);
      setSchool(card);
      const { data } = await api.get<ProgressRecord>(`/school-progress/${card._id}`);
      setProgress(data);
      await loadActivity(card._id);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(status === 404 ? 'not-analyzed' : 'Could not load your progress right now.');
    } finally {
      setLoading(false);
    }
  }, [mySchool.udise, loadActivity]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveUpdates(['resource-requests', 'emergency-requests'], (event) => {
    if (school && (!event.school || event.school === mySchool.udise)) loadActivity(school._id);
  });

  const regenerate = async () => {
    if (!school) return;
    setRegenerating(true);
    try {
      const { data } = await api.post<ProgressRecord>(`/school-progress/${school._id}/plan`);
      setProgress(data);
      toast.success('Your improvement plan has been refreshed.');
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || 'Could not refresh the plan. Please try again.');
    } finally {
      setRegenerating(false);
    }
  };

  const cycleMilestone = async (milestone: Milestone) => {
    if (!school || !progress) return;
    const status = NEXT_STATUS[milestone.status];
    setUpdating(milestone._id);
    const previous = progress;
    setProgress({ ...progress, milestones: progress.milestones.map((m) => (m._id === milestone._id ? { ...m, status } : m)) });
    try {
      const { data } = await api.patch<ProgressRecord>(`/school-progress/${school._id}/milestones/${milestone._id}`, { status });
      setProgress(data);
      loadActivity(school._id);
    } catch {
      setProgress(previous);
      toast.error('Could not update the milestone.');
    } finally {
      setUpdating(null);
    }
  };

  const qualityTrend = useMemo(() => {
    if (!school) return [];
    const points = [
      ...(school.history ?? []).map((h: Record<string, unknown>) => ({
        date: String(h.updatedAt ?? h.lastUpdated ?? ''),
        score: Number(h.qualityScore),
      })),
      { date: String(school.lastUpdated ?? new Date().toISOString()), score: Number(school.qualityScore) },
    ].filter((p) => p.date && Number.isFinite(p.score));
    return points
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({ ...p, label: new Date(p.date).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), score: Math.round(p.score) }));
  }, [school]);

  if (mySchool.loading || (loading && !error)) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!mySchool.udise || error === 'not-analyzed' || mySchool.notAnalyzed) {
    return (
      <div className="p-10 text-center">
        <Target className="mx-auto h-10 w-10 text-gray-300" />
        <h2 className="mt-3 text-lg font-semibold">
          {mySchool.udise ? 'Your school hasn’t been analyzed yet' : 'Your account isn’t linked to a school'}
        </h2>
        <p className="mt-1 text-gray-600">
          {mySchool.udise
            ? 'Analyze your school first; your progress dashboard is built from that analysis.'
            : 'Ask a super admin to link your account to your school’s UDISE code.'}
        </p>
        {mySchool.udise && (
          <Link to="/my-school" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Go to My School <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    );
  }

  if (error || !school || !progress) {
    return (
      <div className="m-6 flex items-center justify-between rounded-lg bg-rose-50 p-4 text-rose-700">
        <span>{error ?? 'Could not load your progress.'}</span>
        <button onClick={load} className="text-sm font-medium underline">
          Try again
        </button>
      </div>
    );
  }

  const milestones = progress.milestones ?? [];
  const completed = milestones.filter((m) => m.status === 'completed').length;
  const milestonePct = milestones.length ? Math.round((completed / milestones.length) * 100) : 0;
  const requestCounts = requests.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {} as Record<string, number>);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">My school’s progress</p>
          <h2 className="mt-1 text-2xl font-bold text-gray-900">{school.name}</h2>
          <p className="text-sm text-gray-500">
            UDISE {mySchool.udise}
            {progress.lastUpdated && ` · Metrics updated ${new Date(progress.lastUpdated).toLocaleString('en-IN')}`}
          </p>
        </div>
        <Link to="/my-school" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800">
          View school profile <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 font-semibold text-gray-900">
          <Flag className="h-5 w-5 text-indigo-600" /> Standardization journey
        </h3>
        <Journey school={school} />
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Overall progress" icon={Target} metric={progress.metrics?.overall} hint="vs last month" />
        <MetricCard label="Infrastructure" icon={Building2} metric={progress.metrics?.infrastructure} hint="essential facilities" />
        <MetricCard label="Staffing" icon={Users} metric={progress.metrics?.staffTraining} hint="against 30:1 PTR" />
        <MetricCard label="Compliance" icon={ShieldCheck} metric={progress.metrics?.compliance} hint="performance band" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm xl:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <ClipboardList className="h-5 w-5 text-indigo-600" /> Milestones
            </h3>
            <span className="text-sm text-gray-500">
              {completed} of {milestones.length} done · {milestonePct}%
            </span>
          </div>
          <div className="mb-4 h-2 rounded-full bg-gray-100">
            <motion.div className="h-2 rounded-full bg-emerald-500" initial={{ width: 0 }} animate={{ width: `${milestonePct}%` }} />
          </div>
          {milestones.length === 0 ? (
            <p className="text-sm text-gray-500">No milestones yet. Generate an improvement plan to create them.</p>
          ) : (
            <ul className="space-y-2">
              {milestones.map((m) => (
                <li key={m._id} className="flex items-start gap-3 rounded-xl border border-gray-100 p-3">
                  <button
                    onClick={() => cycleMilestone(m)}
                    disabled={updating === m._id}
                    title={`Mark as ${NEXT_STATUS[m.status]}`}
                    aria-label={`${m.title}: ${m.status}. Mark as ${NEXT_STATUS[m.status]}`}
                    className="mt-0.5 flex-shrink-0 disabled:opacity-50"
                  >
                    {m.status === 'completed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    ) : m.status === 'in-progress' ? (
                      <CircleDot className="h-5 w-5 text-amber-500" />
                    ) : (
                      <Circle className="h-5 w-5 text-gray-300 hover:text-indigo-400" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium ${m.status === 'completed' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{m.title}</p>
                    {m.description && <p className="text-sm text-gray-600">{m.description}</p>}
                    <p className="mt-1 text-xs text-gray-500">
                      {m.status === 'completed' && m.completedAt
                        ? `Completed ${new Date(m.completedAt).toLocaleDateString('en-IN')}`
                        : m.dueDate
                        ? `Due ${new Date(m.dueDate).toLocaleDateString('en-IN')}`
                        : m.status.replace('-', ' ')}
                    </p>
                  </div>
                  {m.priority && <span className={`mt-2 h-2 w-2 flex-shrink-0 rounded-full ${PRIORITY_DOT[m.priority]}`} title={`${m.priority} priority`} />}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-gray-500">Click a circle to move a milestone forward: upcoming → in progress → done.</p>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <Lightbulb className="h-5 w-5 text-amber-500" /> AI improvement plan
            </h3>
            <button
              onClick={regenerate}
              disabled={regenerating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {progress.recommendations?.length ? 'Regenerate' : 'Generate plan'}
            </button>
          </div>
          {progress.recommendations?.length ? (
            <ul className="space-y-3">
              {progress.recommendations.map((r) => (
                <li key={r._id} className="rounded-xl bg-gray-50 p-3">
                  <p className="flex items-center gap-2 font-medium text-gray-900">
                    <span className={`h-2 w-2 rounded-full ${PRIORITY_DOT[r.priority] ?? 'bg-gray-400'}`} /> {r.title}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">{r.description}</p>
                  {r.impact && (
                    <p className="mt-1 flex items-start gap-1 text-xs text-indigo-700">
                      <Sparkles className="mt-0.5 h-3 w-3 flex-shrink-0" /> {r.impact}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">
              No plan yet. Generate one to get AI recommendations and matching milestones for your school.
            </p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-gray-900">
            <History className="h-5 w-5 text-indigo-600" /> Recent activity
          </h3>
          {activity.length === 0 ? (
            <p className="text-sm text-gray-500">Activity appears here as milestones move and resource requests are reviewed.</p>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-gray-100 pl-5">
              {activity.map((a, i) => (
                <li key={`${a.date}-${i}`} className="relative">
                  <span
                    className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                      a.status === 'completed' ? 'bg-emerald-500' : a.status === 'in-progress' ? 'bg-amber-500' : 'bg-gray-300'
                    }`}
                  />
                  <p className="text-sm font-medium text-gray-900">{a.title}</p>
                  {a.description && <p className="text-sm text-gray-600">{a.description}</p>}
                  <p className="text-xs text-gray-400">{new Date(a.date).toLocaleString('en-IN')}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-semibold text-gray-900">Resource requests</h3>
            <div className="grid grid-cols-2 gap-2 text-center">
              {[
                ['pending', 'Pending', 'text-amber-600'],
                ['approved', 'Approved', 'text-emerald-600'],
                ['completed', 'Delivered', 'text-indigo-600'],
                ['rejected', 'Rejected', 'text-rose-600'],
              ].map(([key, label, tone]) => (
                <div key={key} className="rounded-lg bg-gray-50 p-2">
                  <p className={`text-xl font-bold ${tone}`}>{requestCounts[key] ?? 0}</p>
                  <p className="text-xs text-gray-500">{label}</p>
                </div>
              ))}
            </div>
            <Link
              to="/resources/allocation?tab=my-requests"
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              Open Resource Center <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          {qualityTrend.length >= 2 && (
            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <h3 className="mb-3 font-semibold text-gray-900">Quality score over time</h3>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={qualityTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} width={28} />
                    <Tooltip />
                    <Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
