import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Lightbulb,
  School,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

interface SuccessStory {
  id: string;
  schoolName: string;
  location: string;
  imageUrl: string;
  metrics: {
    label: string;
    value: string;
    icon: React.ElementType;
  }[];
  description: string;
  duration: string;
  challenge: string;
  approach: string[];
  outcomes: string[];
  milestones: { period: string; title: string }[];
  quote: { text: string; author: string };
}

const successStories: SuccessStory[] = [
  {
    id: '1',
    schoolName: 'Delhi Public School',
    location: 'New Delhi',
    imageUrl:
      'https://images.unsplash.com/photo-1680084521631-e4e6d77704d8?auto=format&fit=crop&w=1200&q=80',
    metrics: [
      { label: 'Student Performance', value: '+25%', icon: TrendingUp },
      { label: 'Resource Efficiency', value: '+40%', icon: School },
      { label: 'Teacher Satisfaction', value: '95%', icon: Users },
    ],
    description:
      'Transformed from an odd structure to a standardized model, improving student outcomes and resource utilization.',
    duration: '18 months',
    challenge:
      'Classes I–X were split across two campuses with overlapping grade ranges, so labs, libraries and teachers were duplicated in some grades and missing in others.',
    approach: [
      'Mapped every grade, section and facility against the standardized category framework',
      'Consolidated grades into a single continuous structure with shared labs and library',
      'Re-deployed teachers based on subject-wise student-teacher ratios',
      'Tracked monthly progress on the Synergy dashboard with the district office',
    ],
    outcomes: [
      'Board results improved by a quarter within two academic years',
      'Lab and library utilization rose as duplicated facilities were merged',
      'Teacher workload evened out across sections',
    ],
    milestones: [
      { period: 'Month 1–3', title: 'Structure analysis and gap assessment' },
      { period: 'Month 4–9', title: 'Grade consolidation and facility sharing' },
      { period: 'Month 10–18', title: 'Teacher redeployment and outcome tracking' },
    ],
    quote: {
      text: 'Seeing every gap on one dashboard made the transition a plan we could follow, not a guess.',
      author: 'School Principal',
    },
  },
  {
    id: '2',
    schoolName: "St. Mary's School",
    location: 'Mumbai',
    imageUrl:
      'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80',
    metrics: [
      { label: 'Infrastructure Score', value: '+35%', icon: TrendingUp },
      { label: 'Student Enrollment', value: '+30%', icon: School },
      { label: 'Community Rating', value: '4.8/5', icon: Users },
    ],
    description:
      'Implemented comprehensive standardization leading to increased enrollment and community engagement.',
    duration: '2 years',
    challenge:
      'Ageing infrastructure and an irregular grade structure were pushing families to nearby schools, and enrollment had fallen for three years in a row.',
    approach: [
      'Prioritized infrastructure upgrades using the AI resource prioritization tool',
      'Partnered with local sponsors through the financial transparency module',
      'Introduced regular parent surveys and community feedback sessions',
      'Aligned grade structure with the recommended standard category',
    ],
    outcomes: [
      'Infrastructure score rose by over a third after targeted upgrades',
      'Enrollment recovered and grew by 30% across primary grades',
      'Parents rated the school 4.8 out of 5 in community surveys',
    ],
    milestones: [
      { period: 'Quarter 1', title: 'Infrastructure audit and sponsor outreach' },
      { period: 'Quarter 2–5', title: 'Classroom, lab and sanitation upgrades' },
      { period: 'Quarter 6–8', title: 'Structure alignment and community programs' },
    ],
    quote: {
      text: 'Our community could see where every rupee went, and that trust brought families back.',
      author: 'School Management Committee',
    },
  },
];

function StoryImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-gradient-to-br from-indigo-600 to-blue-500`}
        role="img"
        aria-label={alt}
      >
        <School className="h-16 w-16 text-white/70" />
      </div>
    );
  }

  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}

function StoryModal({ story, onClose }: { story: SuccessStory; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`story-title-${story.id}`}
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <StoryImage src={story.imageUrl} alt={story.schoolName} className="h-56 w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <button
            onClick={onClose}
            aria-label="Close story"
            className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-gray-700 hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-5 left-6 text-white">
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-200">
              Success story · {story.duration}
            </p>
            <h3 id={`story-title-${story.id}`} className="text-2xl font-bold">
              {story.schoolName}
            </h3>
            <p className="text-sm opacity-90">{story.location}</p>
          </div>
        </div>

        <div className="space-y-8 p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {story.metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className="rounded-xl bg-indigo-50 p-4 text-center">
                  <Icon className="mx-auto mb-2 h-6 w-6 text-indigo-600" />
                  <p className="text-2xl font-bold text-gray-900">{metric.value}</p>
                  <p className="text-sm text-gray-600">{metric.label}</p>
                </div>
              );
            })}
          </div>

          <section>
            <h4 className="mb-2 flex items-center gap-2 text-lg font-semibold text-gray-900">
              <Flag className="h-5 w-5 text-rose-500" /> The challenge
            </h4>
            <p className="text-gray-600">{story.challenge}</p>
          </section>

          <section>
            <h4 className="mb-3 flex items-center gap-2 text-lg font-semibold text-gray-900">
              <Lightbulb className="h-5 w-5 text-amber-500" /> What they did
            </h4>
            <ul className="space-y-2">
              {story.approach.map((step) => (
                <li key={step} className="flex gap-3 text-gray-600">
                  <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-indigo-500" />
                  {step}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h4 className="mb-4 text-lg font-semibold text-gray-900">Journey</h4>
            <ol className="relative space-y-5 border-l-2 border-indigo-100 pl-6">
              {story.milestones.map((m) => (
                <li key={m.period} className="relative">
                  <span className="absolute -left-[31px] top-1 h-4 w-4 rounded-full border-2 border-white bg-indigo-600 shadow" />
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{m.period}</p>
                  <p className="text-gray-700">{m.title}</p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h4 className="mb-3 flex items-center gap-2 text-lg font-semibold text-gray-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Results
            </h4>
            <ul className="space-y-2">
              {story.outcomes.map((o) => (
                <li key={o} className="flex gap-3 text-gray-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                  {o}
                </li>
              ))}
            </ul>
          </section>

          <blockquote className="rounded-xl border-l-4 border-indigo-500 bg-gray-50 p-5">
            <p className="italic text-gray-700">“{story.quote.text}”</p>
            <footer className="mt-2 text-sm font-medium text-gray-500">— {story.quote.author}</footer>
          </blockquote>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function SuccessStories() {
  const [openStory, setOpenStory] = useState<SuccessStory | null>(null);

  return (
    <div className="py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Success Stories</h2>
          <p className="text-lg text-gray-600">
            Discover how schools across India are transforming through standardization
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {successStories.map((story, index) => (
            <motion.div
              key={story.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.2 }}
              viewport={{ once: true }}
              className="group bg-white rounded-xl shadow-lg overflow-hidden flex flex-col"
            >
              <div className="relative overflow-hidden">
                <StoryImage
                  src={story.imageUrl}
                  alt={story.schoolName}
                  className="w-full h-48 object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-4 left-4 text-white">
                  <h3 className="text-xl font-semibold">{story.schoolName}</h3>
                  <p className="text-sm opacity-90">{story.location}</p>
                </div>
              </div>

              <div className="p-6 flex flex-col flex-1">
                <div className="grid grid-cols-3 gap-4 mb-6">
                  {story.metrics.map((metric) => {
                    const Icon = metric.icon;
                    return (
                      <div key={metric.label} className="text-center">
                        <Icon className="h-6 w-6 mx-auto mb-2 text-indigo-600" />
                        <p className="text-sm text-gray-600">{metric.label}</p>
                        <p className="font-semibold text-gray-900">{metric.value}</p>
                      </div>
                    );
                  })}
                </div>

                <p className="text-gray-600 mb-4 flex-1">{story.description}</p>

                <button
                  onClick={() => setOpenStory(story)}
                  className="inline-flex items-center self-start text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  Read Full Story
                  <ArrowRight className="h-4 w-4 ml-2 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {openStory && <StoryModal story={openStory} onClose={() => setOpenStory(null)} />}
      </AnimatePresence>
    </div>
  );
}
