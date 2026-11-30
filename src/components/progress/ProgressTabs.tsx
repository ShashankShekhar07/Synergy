import React from 'react';
import { AlertTriangle, BarChart2, FileText, Globe2, Map, School } from 'lucide-react';

export type ProgressTab = 'national' | 'regional' | 'school' | 'comparative' | 'challenges' | 'reports';

const TAB_META: Record<ProgressTab, { label: string; icon: React.ElementType }> = {
  school: { label: 'My School Progress', icon: School },
  regional: { label: 'Regional Progress', icon: Map },
  challenges: { label: 'Challenges', icon: AlertTriangle },
  comparative: { label: 'Comparative Analysis', icon: BarChart2 },
  reports: { label: 'Reports', icon: FileText },
  national: { label: 'National Overview', icon: Globe2 },
};

interface ProgressTabsProps {
  activeTab: ProgressTab;
  onTabChange: (tab: ProgressTab) => void;
  availableTabs: ProgressTab[];
}

export function ProgressTabs({ activeTab, onTabChange, availableTabs }: ProgressTabsProps) {
  return (
    <div className="bg-white rounded-lg shadow-md p-1">
      <nav className="flex gap-2 overflow-x-auto" role="tablist">
        {availableTabs.map((id) => {
          const { label, icon: Icon } = TAB_META[id];
          return (
            <button
              key={id}
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => onTabChange(id)}
              className={`flex flex-shrink-0 items-center gap-2 px-4 py-3 rounded-lg transition-colors ${
                activeTab === id ? 'bg-indigo-50 text-indigo-600' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="font-medium">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
