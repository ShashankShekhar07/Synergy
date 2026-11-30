import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardList,
  DollarSign,
  Globe,
  Inbox,
  Map,
  Share2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useMySchool } from '../hooks/useMySchool';
import { useLiveUpdates } from '../hooks/useLiveUpdates';
import { resourceRequestService } from '../services/resourceRequestService';
import { RequestReviewBoard, SchoolRequestsDashboard } from '../components/resource-allocation/RequestsView';
import { EmergencyResourceCenter } from '../components/resource-allocation/EmergencyResourceCenter';
import { ResourceMatchingSystem } from '../components/resource-allocation/ResourceMatchingSystem';
import { ResourceSharingHub } from '../components/resource-allocation/ResourceSharingHub';
import { FinancialTransparency } from '../components/resource-allocation/FinancialTransparency';
import { PublicResourceDashboard } from '../components/resource-allocation/PublicResourceDashboard';
import { ResourceAllocationMap } from '../components/resource-allocation/ResourceAllocationMap';
import { ResourceImpactSimulator } from '../components/resource-allocation/ResourceImpactSimulator';

type TabId = 'my-requests' | 'review' | 'emergency' | 'matching' | 'sharing' | 'finance' | 'public' | 'map' | 'simulator';

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ElementType;
  group: string;
  badge?: number;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  SCHOOL_ADMIN: 'School admin',
  POLICY_MAKER: 'Policy maker',
  SUPPORT_STAFF: 'Support staff',
  AUDITOR: 'Auditor',
  NORMAL: 'Visitor',
};

/** Live counts that need a super admin's attention, shown as nav badges. */
function useAttentionCounts(enabled: boolean) {
  const [counts, setCounts] = useState({ requests: 0, emergencies: 0 });

  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      const [pending, emergencies] = await Promise.all([
        resourceRequestService.list({ status: 'pending' }),
        resourceRequestService.listEmergencies(),
      ]);
      setCounts({
        requests: pending.length,
        emergencies: emergencies.filter((e) => !['resolved', 'rejected'].includes(e.status)).length,
      });
    } catch {
      /* badges are best-effort */
    }
  }, [enabled]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveUpdates(enabled ? ['resource-requests', 'emergency-requests'] : [], () => load());

  return counts;
}

export function ResourceAllocationPage() {
  const { user } = useAuth();
  const role = user?.role ?? 'NORMAL';
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const isSchoolAdmin = role === 'SCHOOL_ADMIN';
  const mySchool = useMySchool();
  const attention = useAttentionCounts(isSuperAdmin);
  const [params, setParams] = useSearchParams();

  const navItems = useMemo<NavItem[]>(() => {
    if (isSuperAdmin) {
      return [
        { id: 'review', label: 'Requests', icon: Inbox, group: 'Review', badge: attention.requests },
        { id: 'emergency', label: 'Emergency Center', icon: AlertTriangle, group: 'Review', badge: attention.emergencies },
        { id: 'finance', label: 'Financial Overview', icon: DollarSign, group: 'Overview' },
        { id: 'public', label: 'Public Dashboard', icon: Globe, group: 'Overview' },
        { id: 'map', label: 'Allocation Map', icon: Map, group: 'Overview' },
        { id: 'matching', label: 'Resource Matching', icon: Share2, group: 'Collaboration' },
        { id: 'sharing', label: 'Resource Sharing', icon: Users, group: 'Collaboration' },
        { id: 'simulator', label: 'Impact Simulator', icon: TrendingUp, group: 'Planning' },
      ];
    }
    if (isSchoolAdmin) {
      return [
        { id: 'my-requests', label: 'My Requests', icon: ClipboardList, group: 'My school' },
        { id: 'emergency', label: 'Emergency Center', icon: AlertTriangle, group: 'My school' },
        { id: 'matching', label: 'Resource Matching', icon: Share2, group: 'Collaboration' },
        { id: 'sharing', label: 'Resource Sharing', icon: Users, group: 'Collaboration' },
        { id: 'finance', label: 'Financial Overview', icon: DollarSign, group: 'Transparency' },
        { id: 'public', label: 'Public Dashboard', icon: Globe, group: 'Transparency' },
        { id: 'simulator', label: 'Impact Simulator', icon: TrendingUp, group: 'Planning' },
      ];
    }
    return [
      { id: 'finance', label: 'Financial Overview', icon: DollarSign, group: 'Transparency' },
      { id: 'public', label: 'Public Dashboard', icon: Globe, group: 'Transparency' },
      { id: 'simulator', label: 'Impact Simulator', icon: TrendingUp, group: 'Planning' },
    ];
  }, [isSuperAdmin, isSchoolAdmin, attention]);

  const requested = params.get('tab') as TabId | null;
  const activeTab: TabId = navItems.some((n) => n.id === requested) ? requested! : navItems[0].id;
  const setActiveTab = (id: TabId) => setParams({ tab: id }, { replace: true });
  const groups = [...new Set(navItems.map((n) => n.group))];

  const renderContent = () => {
    switch (activeTab) {
      case 'my-requests':
        return <SchoolRequestsDashboard />;
      case 'review':
        return <RequestReviewBoard />;
      case 'emergency':
        return <EmergencyResourceCenter />;
      case 'matching':
        return <ResourceMatchingSystem />;
      case 'sharing':
        return <ResourceSharingHub />;
      case 'public':
        return <PublicResourceDashboard />;
      case 'map':
        return <ResourceAllocationMap onMarkerClick={() => {}} />;
      case 'simulator':
        return <ResourceImpactSimulator />;
      case 'finance':
      default:
        return <FinancialTransparency />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-500 px-6 py-7 text-white shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
          {ROLE_LABELS[role] ?? 'Resource Center'}
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Resource Center</h1>
        <p className="mt-1 text-indigo-100">
          {isSchoolAdmin
            ? mySchool.name
              ? `Request, share and track resources for ${mySchool.name}`
              : 'Request, share and track resources for your school'
            : isSuperAdmin
            ? 'Review school requests, respond to emergencies and monitor funding — all updated live'
            : 'See how education resources are funded and allocated'}
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <nav className="lg:w-60 lg:flex-shrink-0" aria-label="Resource Center sections">
          <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {navItems.map(({ id, label, icon: Icon, badge }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex flex-shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                  activeTab === id ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 shadow-sm'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {!!badge && <span className="rounded-full bg-rose-500 px-1.5 text-xs text-white">{badge}</span>}
              </button>
            ))}
          </div>

          <div className="sticky top-4 hidden rounded-xl bg-white p-3 shadow-sm lg:block">
            {groups.map((group) => (
              <div key={group} className="mb-4 last:mb-0">
                <h2 className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">{group}</h2>
                {navItems
                  .filter((n) => n.group === group)
                  .map(({ id, label, icon: Icon, badge }) => (
                    <button
                      key={id}
                      onClick={() => setActiveTab(id)}
                      aria-current={activeTab === id ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                        activeTab === id ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="flex-1 text-left">{label}</span>
                      {!!badge && (
                        <span className="min-w-[1.25rem] rounded-full bg-rose-500 px-1.5 py-0.5 text-center text-xs font-semibold text-white">
                          {badge}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </nav>

        <main className="min-w-0 flex-1 rounded-xl bg-white p-4 shadow-sm sm:p-6">{renderContent()}</main>
      </div>
    </div>
  );
}
