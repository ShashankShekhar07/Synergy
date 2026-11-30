import React, { useMemo, useState } from 'react';
import { ProgressTab, ProgressTabs } from '../components/progress/ProgressTabs';
import { RegionalProgress } from '../components/progress/regional/RegionalProgress';
import { ChallengesDashboard } from '../components/progress/challenges/ChallengesDashboard';
import { ReportsDashboard } from '../components/progress/reports/ReportsDashboard';
import { SchoolAdminProgress } from '../components/progress/school/SchoolAdminProgress';
import { useAuth } from '../contexts/AuthContext';

export function ProgressPage() {
  const { user } = useAuth();
  const role = user?.role;

  const availableTabs = useMemo<ProgressTab[]>(() => {
    if (role === 'SCHOOL_ADMIN') return ['school', 'regional', 'challenges'];
    if (role === 'SUPER_ADMIN') return ['regional', 'challenges', 'reports'];
    return ['regional', 'challenges'];
  }, [role]);

  const [chosenTab, setActiveTab] = useState<ProgressTab | null>(null);
  const activeTab = chosenTab && availableTabs.includes(chosenTab) ? chosenTab : availableTabs[0];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'school':
        return <SchoolAdminProgress />;
      case 'challenges':
        return <ChallengesDashboard />;
      case 'reports':
        return <ReportsDashboard />;
      case 'regional':
      default:
        return <RegionalProgress />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-indigo-600 to-blue-500 rounded-xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-4">
          {role === 'SCHOOL_ADMIN' ? 'School Progress Dashboard' : 'Progress Monitoring Dashboard'}
        </h1>
        <p className="text-lg opacity-90">
          {role === 'SCHOOL_ADMIN'
            ? 'Track your school’s standardization journey, milestones and resource requests in one place'
            : 'Track, analyze, and optimize school standardization progress across the nation'}
        </p>
      </div>

      <ProgressTabs activeTab={activeTab} onTabChange={setActiveTab} availableTabs={availableTabs} />

      <div className="bg-white rounded-lg shadow-md">{renderTabContent()}</div>
    </div>
  );
}
