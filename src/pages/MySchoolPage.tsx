import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  MapPin,
  Monitor,
  School as SchoolIcon,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useMySchool } from '../hooks/useMySchool';
import { School } from '../types/school';
import { AnalyzeSchoolDialog } from '../components/school/AnalyzeSchoolDialog';

type Flags = Record<string, unknown>;

const first = <T,>(value: T | T[] | undefined): Partial<T> =>
  (Array.isArray(value) ? value[0] : value) ?? ({} as Partial<T>);
const stripCode = (value?: string) => (value ?? '').replace(/^\d+-/, '').trim();

const READINESS_AREAS: { id: string; title: string; icon: React.ElementType; items: [string, string][] }[] = [
  {
    id: 'infrastructure',
    title: 'Infrastructure & safety',
    icon: Building2,
    items: [
      ['drinkingWaterAvailable', 'Drinking water'],
      ['electricityAvailability', 'Electricity'],
      ['boysWashrooms', 'Boys’ washrooms'],
      ['girlsWashrooms', 'Girls’ washrooms'],
      ['boundaryWall', 'Boundary wall'],
      ['playgroundAvailable', 'Playground'],
      ['kitchensForMidDayMeal', 'Mid-day meal kitchen'],
      ['separateRoomForHM', 'Head teacher’s room'],
      ['safetyStandardsCompliance', 'Earthquake & fire safety'],
      ['ecoFriendlyConstruction', 'Rainwater harvesting / solar'],
    ],
  },
  {
    id: 'teaching',
    title: 'Teaching & learning',
    icon: BookOpen,
    items: [
      ['qualifiedTeachersRTEAct', 'RTE-qualified teachers'],
      ['qualifiedAndTrainedTeachers', 'Trained teachers'],
      ['libraryAvailable', 'Library'],
      ['ICTIntegration', 'ICT / computer lab'],
      ['curriculumImplementation', 'Curriculum implementation'],
      ['supportiveLearningEnvironment', 'Supportive learning environment'],
      ['vocationalTrainingAvailability', 'Vocational training'],
      ['studentLearningOutcomes', 'Learning outcomes tracked'],
    ],
  },
  {
    id: 'inclusion',
    title: 'Inclusion & access',
    icon: Users,
    items: [
      ['universalAccess', 'Within reach of habitation'],
      ['inclusiveEnvironment', 'Ramps & barrier-free access'],
      ['supportForCWSN', 'Support for CWSN'],
      ['transportationForRemoteAreas', 'Transport for remote areas'],
      ['nonDiscrimination', 'Non-discrimination'],
      ['noPunitivePractices', 'No punitive practices'],
      ['childProtectionPolicies', 'Child protection policy'],
    ],
  },
  {
    id: 'governance',
    title: 'Governance & finance',
    icon: Layers,
    items: [
      ['activeSchoolManagementCommittee', 'Active SMC'],
      ['communityParticipation', 'Community participation'],
      ['timelyFundUtilization', 'Timely fund utilization'],
      ['fundsAuditedAnnually', 'Annual fund audit'],
      ['annualMaintenance', 'Annual maintenance grant'],
      ['studentTracking', 'Student tracking (SDMIS)'],
      ['monitoringAndEvaluationPractices', 'Monitoring & evaluation'],
      ['dataManagementAndReporting', 'Data management & reporting'],
    ],
  },
];

const FACILITIES: [string, string][] = [
  ['library', 'Library'],
  ['computerLab', 'Computer lab'],
  ['scienceLab', 'Science lab'],
  ['smartClassroom', 'Smart classroom'],
  ['internet', 'Internet'],
  ['digitalLibrary', 'Digital library'],
  ['drinkingWater', 'Drinking water'],
  ['electricity', 'Electricity'],
  ['playground', 'Playground'],
  ['auditorium', 'Auditorium'],
];

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444'];

function bandFor(score: number) {
  if (score >= 85) return { label: 'Excellent', color: '#059669' };
  if (score >= 70) return { label: 'Good', color: '#2563eb' };
  if (score >= 50) return { label: 'Average', color: '#d97706' };
  return { label: 'Needs attention', color: '#dc2626' };
}

function ScoreGauge({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const band = bandFor(score);
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 128 128" className="h-36 w-36 -rotate-90">
          <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="10" />
          <motion.circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="#fff"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - Math.min(score, 100) / 100) }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold">{Math.round(score)}</span>
          <span className="text-xs uppercase tracking-wide text-indigo-100">of 100</span>
        </div>
      </div>
      <span className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-semibold" style={{ color: band.color }}>
        {band.label}
      </span>
    </div>
  );
}

function Card({ title, icon: Icon, children, action }: { title: string; icon: React.ElementType; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-gray-900">
          <Icon className="h-5 w-5 text-indigo-600" /> {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, sub, tone = 'text-gray-900' }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

function AnalyzeCallToAction({ udise, onDone }: { udise: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-indigo-100 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50">
        <Sparkles className="h-7 w-7 text-indigo-600" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-gray-900">Let’s analyze your school</h1>
      <p className="mt-2 text-gray-600">
        We’ll fetch the official UDISE+ report card for <strong>UDISE {udise}</strong>, rate your school, and show exactly
        where it stands against the standardization framework.
      </p>
      <button
        onClick={() => setOpen(true)}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700"
      >
        <Sparkles className="h-5 w-5" /> Analyze my school
      </button>
      <AnalyzeSchoolDialog
        open={open}
        udise={udise}
        onClose={() => setOpen(false)}
        onSuccess={() => {
          setOpen(false);
          toast.success('Your school has been analyzed.');
          onDone();
        }}
      />
    </div>
  );
}

export function MySchoolPage() {
  const { user, loading: authLoading } = useAuth();
  const { udise, detail, loading, notAnalyzed, error, reload } = useMySchool();
  const [card, setCard] = useState<School | null>(null);

  useEffect(() => {
    if (!udise || !detail) return;
    axios
      .get(`${import.meta.env.VITE_BACKEND_LINK}/api/schools/udise/${udise}`)
      .then((res) => setCard(res.data))
      .catch(() => setCard(null));
  }, [udise, detail]);

  const flags = (detail ?? {}) as Flags;
  const readiness = useMemo(
    () =>
      READINESS_AREAS.map((area) => {
        const met = area.items.filter(([key]) => flags[key] === true);
        const missing = area.items.filter(([key]) => flags[key] !== true);
        return { ...area, met, missing, score: Math.round((met.length / area.items.length) * 100) };
      }),
    [flags]
  );

  if (authLoading) return null;
  if (user?.role !== 'SCHOOL_ADMIN') return <Navigate to="/schools" replace />;

  if (!udise) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
        <SchoolIcon className="mx-auto h-10 w-10 text-gray-300" />
        <h1 className="mt-3 text-xl font-semibold">Your account isn’t linked to a school</h1>
        <p className="mt-1 text-gray-600">Ask a super admin to link your account to your school’s UDISE code.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
      </div>
    );
  }
  if (error) return <div className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</div>;
  if (notAnalyzed || !detail) return <AnalyzeCallToAction udise={udise} onDone={reload} />;

  const students = Number(detail.totalStudents) || 0;
  const teachers = Number(detail.totalTeachers) || 0;
  const classrooms = Number(detail.totalClassrooms) || 0;
  const ptr = teachers ? Math.round(students / teachers) : null;
  const perRoom = classrooms ? Math.round(students / classrooms) : null;
  const score = Number(card?.qualityScore ?? detail.qualityScore) || 0;

  const facilities = first(detail.availableFacilities) as Record<string, boolean>;
  const distribution = first(detail.resourceDistribution) as Record<string, { current: number; required: number }>;
  const condition = first(detail.classroomCondition) as Record<string, number>;
  const equipment = first(detail.digitalEquipment) as Record<string, number>;
  const demographics = first(detail.studentDemographics) as Record<string, number>;
  const qualifications = first(detail.teacherQualifications) as Record<string, number>;

  const gapRows = [
    ['teachingStaff', 'Teachers'],
    ['classrooms', 'Classrooms'],
    ['labs', 'Labs'],
  ].map(([key, label]) => ({
    label,
    current: Number(distribution[key]?.current) || 0,
    required: Number(distribution[key]?.required) || 0,
  }));

  const demographicData = Object.entries({ General: demographics.general, SC: demographics.SC, ST: demographics.ST, OBC: demographics.OBC })
    .map(([name, value]) => ({ name, value: Number(value) || 0 }))
    .filter((d) => d.value > 0);

  const qualificationData = [
    { name: 'PhD', value: Number(qualifications.PhD) || 0 },
    { name: 'Post-grad', value: Number(qualifications.postGraduate) || 0 },
    { name: 'Graduate', value: Number(qualifications.graduate) || 0 },
    { name: 'Other', value: Number(qualifications.other) || 0 },
  ];

  const conditionTotal = (condition.goodCondition || 0) + (condition.minorRepair || 0) + (condition.majorRepair || 0);
  const priorityGaps = readiness.flatMap((area) => area.missing.map(([, label]) => ({ area: area.title, label }))).slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-blue-500 p-6 text-white shadow-lg sm:p-8"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">My School · UDISE {detail.schoolID}</p>
            <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{detail.schoolName}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-indigo-100">
              <MapPin className="h-4 w-4 flex-shrink-0" />
              {[detail.villageCity, detail.block, detail.district, detail.state].filter(Boolean).join(', ')}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {[stripCode(detail.schoolCategory), stripCode(detail.schoolManagement), stripCode(detail.ruralUrban), stripCode(detail.schoolType)]
                .filter(Boolean)
                .map((tag) => (
                  <span key={tag} className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">
                    {tag}
                  </span>
                ))}
            </div>
            {card && (
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                <span className="rounded-lg bg-white/10 px-3 py-2">
                  <span className="text-indigo-200">Current:</span> {card.currentStructure}
                </span>
                <ArrowRight className="h-4 w-4 text-indigo-200" />
                <span className="rounded-lg bg-white/10 px-3 py-2">
                  <span className="text-indigo-200">Recommended:</span> {card.recommendedStructure}
                </span>
                <span className="rounded-full bg-amber-400/90 px-3 py-1 text-xs font-semibold capitalize text-amber-950">
                  {card.transitionStatus?.replace('-', ' ')}
                </span>
              </div>
            )}
          </div>
          <ScoreGauge score={score} />
        </div>
      </motion.section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Students" value={students.toLocaleString('en-IN')} />
        <Stat label="Teachers" value={teachers} />
        <Stat
          label="Pupil–teacher ratio"
          value={ptr ? `${ptr}:1` : '—'}
          tone={ptr && ptr > 30 ? 'text-rose-600' : 'text-emerald-600'}
          sub={ptr ? (ptr > 30 ? 'Above the RTE norm of 30:1' : 'Within the RTE norm of 30:1') : undefined}
        />
        <Stat label="Classrooms" value={classrooms} sub={perRoom ? `${perRoom} students per room` : undefined} />
        <Stat label="Grades" value={`${detail.lowestClass}–${detail.highestClass}`} sub="Lowest to highest class" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card title="Standardization readiness" icon={TrendingUp}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {readiness.map((area) => {
                const Icon = area.icon;
                return (
                  <div key={area.id} className="rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-2 text-sm font-medium text-gray-800">
                        <Icon className="h-4 w-4 text-gray-500" /> {area.title}
                      </p>
                      <span className="text-sm font-semibold text-gray-900">{area.score}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-gray-100">
                      <motion.div
                        className={`h-2 rounded-full ${area.score >= 70 ? 'bg-emerald-500' : area.score >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${area.score}%` }}
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      {area.met.length} of {area.items.length} in place
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <Card
          title="Priority gaps"
          icon={ClipboardList}
          action={
            <Link to="/resources/allocation?tab=my-requests" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              Request resources →
            </Link>
          }
        >
          {priorityGaps.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Every tracked requirement is in place.
            </p>
          ) : (
            <ul className="space-y-2">
              {priorityGaps.map((gap) => (
                <li key={`${gap.area}-${gap.label}`} className="flex items-start gap-2 text-sm">
                  <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-500" />
                  <span>
                    <span className="font-medium text-gray-900">{gap.label}</span>
                    <span className="block text-xs text-gray-500">{gap.area}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Facilities" icon={Building2}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FACILITIES.map(([key, label]) => {
              const available = facilities[key] === true;
              return (
                <div
                  key={key}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                    available ? 'bg-emerald-50 text-emerald-800' : 'bg-gray-50 text-gray-500'
                  }`}
                >
                  {available ? <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> : <XCircle className="h-4 w-4 flex-shrink-0" />}
                  {label}
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Resources: current vs required" icon={Layers}>
          {gapRows.every((r) => r.required === 0 && r.current === 0) ? (
            <p className="text-sm text-gray-500">No resource requirement data in the report card.</p>
          ) : (
            <div className="space-y-4">
              {gapRows.map((row) => {
                const max = Math.max(row.current, row.required, 1);
                const short = row.required - row.current;
                return (
                  <div key={row.label}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium text-gray-800">{row.label}</span>
                      <span className={short > 0 ? 'font-medium text-rose-600' : 'text-emerald-600'}>
                        {row.current} / {row.required} {short > 0 ? `· short by ${short}` : '· sufficient'}
                      </span>
                    </div>
                    <div className="relative h-3 rounded-full bg-gray-100">
                      <div className="absolute h-3 rounded-full bg-indigo-500" style={{ width: `${(row.current / max) * 100}%` }} />
                      <div className="absolute top-[-3px] h-[18px] w-0.5 bg-gray-800" style={{ left: `${(row.required / max) * 100}%` }} title="Required" />
                    </div>
                  </div>
                );
              })}
              <p className="text-xs text-gray-500">The dark marker shows what’s required.</p>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Classroom condition" icon={SchoolIcon}>
          {conditionTotal === 0 ? (
            <p className="text-sm text-gray-500">Not reported.</p>
          ) : (
            <>
              <div className="flex h-4 overflow-hidden rounded-full">
                <div className="bg-emerald-500" style={{ width: `${((condition.goodCondition || 0) / conditionTotal) * 100}%` }} />
                <div className="bg-amber-400" style={{ width: `${((condition.minorRepair || 0) / conditionTotal) * 100}%` }} />
                <div className="bg-rose-500" style={{ width: `${((condition.majorRepair || 0) / conditionTotal) * 100}%` }} />
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                <li className="flex justify-between"><span className="text-gray-600">Good</span><strong>{condition.goodCondition || 0}</strong></li>
                <li className="flex justify-between"><span className="text-gray-600">Minor repair</span><strong>{condition.minorRepair || 0}</strong></li>
                <li className="flex justify-between"><span className="text-gray-600">Major repair</span><strong>{condition.majorRepair || 0}</strong></li>
              </ul>
            </>
          )}
        </Card>

        <Card title="Students by category" icon={Users}>
          {demographicData.length === 0 ? (
            <p className="text-sm text-gray-500">Not reported.</p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={demographicData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                    {demographicData.map((d, i) => (
                      <Cell key={d.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Teacher qualifications" icon={GraduationCap}>
          {qualificationData.every((q) => q.value === 0) ? (
            <p className="text-sm text-gray-500">Not reported.</p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={qualificationData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Teachers" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card title="Digital equipment" icon={Monitor}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['desktops', 'Desktops'],
            ['laptops', 'Laptops'],
            ['projectors', 'Projectors'],
            ['smartBoards', 'Smart boards'],
            ['printers', 'Printers'],
          ].map(([key, label]) => (
            <div key={key} className="rounded-xl bg-gray-50 p-3 text-center">
              <p className="text-2xl font-bold text-gray-900">{Number(equipment[key]) || 0}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { to: `/school/detail/${detail.schoolID}`, title: 'Full report card', text: 'Every detail from the UDISE+ report', icon: FileText },
          { to: '/progress', title: 'Progress dashboard', text: 'Milestones, AI plan and activity', icon: TrendingUp },
          { to: '/resources/allocation', title: 'Resource Center', text: 'Request, share and track resources', icon: Layers },
        ].map(({ to, title, text, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
          >
            <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <Icon className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block font-medium text-gray-900">{title}</span>
              <span className="block text-sm text-gray-500">{text}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
          </Link>
        ))}
      </div>
    </div>
  );
}
