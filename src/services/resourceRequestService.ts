import api from './api';

export type RequestType = 'Infrastructure' | 'Teaching Staff' | 'Technology' | 'Learning Materials' | 'Others';
export type RequestPriority = 'low' | 'medium' | 'high' | 'critical';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface ResourceRequestItem {
  id: string;
  schoolUdiseCode: string;
  schoolName: string | null;
  district: string | null;
  state: string | null;
  requestType: RequestType;
  details: string;
  quantity: number;
  estimatedCost: number;
  priority: RequestPriority;
  status: RequestStatus;
  fromSharing: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewResourceRequest {
  schoolUdiseCode?: string;
  requestType: RequestType;
  details: string;
  quantity: number;
  estimatedCost: number;
  priority: RequestPriority;
}

export type EmergencyType = 'natural_disaster' | 'infrastructure_failure' | 'health_emergency' | 'other';
export type EmergencyPriority = 'critical' | 'high' | 'medium';
export type EmergencyStatus = 'pending' | 'approved' | 'dispatched' | 'resolved' | 'rejected';

export interface EmergencyRequestItem {
  id: string;
  schoolUdiseCode: string;
  schoolName: string;
  location: string;
  type: EmergencyType;
  resourcesNeeded: string[];
  description: string;
  priority: EmergencyPriority;
  status: EmergencyStatus;
  statusNote: string;
  requestedAt: string;
  updatedAt: string;
}

export interface NewEmergencyRequest {
  schoolUdiseCode?: string;
  type: EmergencyType;
  priority: EmergencyPriority;
  resourcesNeeded: string[];
  description: string;
}

export interface SchoolMatch {
  schoolId: string;
  schoolName: string;
  matchScore: number;
  potentialResources: string[];
  reasonForMatch: string;
  location: { state: string; district: string };
}

export interface SharedResourceItem {
  id: string;
  schoolId: string;
  schoolName: string;
  location: { district: string; state: string } | null;
  resourceType: string;
  resourceLabel: string;
  totalQuantity: number;
  sharedQuantity: number;
  description: string;
  availableTo?: string;
  status: 'available' | 'shared' | 'unavailable';
  createdAt: string;
}

export interface NewSharedResource {
  schoolId?: string;
  resourceType: string;
  totalQuantity: number;
  sharedQuantity: number;
  description: string;
  availableTo?: string;
}

const BASE = '/resource-plans';

export function apiErrorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return message || fallback;
}

export const resourceRequestService = {
  async list(params: { school?: string; status?: RequestStatus } = {}) {
    const { data } = await api.get<ResourceRequestItem[]>(`${BASE}/requests`, { params });
    return data;
  },
  async create(request: NewResourceRequest) {
    const { data } = await api.post<ResourceRequestItem>(`${BASE}/requests`, request);
    return data;
  },
  async setStatus(id: string, status: RequestStatus) {
    const { data } = await api.patch<ResourceRequestItem>(`${BASE}/requests/${id}/status`, { status });
    return data;
  },

  async listEmergencies() {
    const { data } = await api.get<EmergencyRequestItem[]>(`${BASE}/emergency`);
    return data;
  },
  async createEmergency(request: NewEmergencyRequest) {
    const { data } = await api.post<EmergencyRequestItem>(`${BASE}/emergency`, request);
    return data;
  },
  async setEmergencyStatus(id: string, status: EmergencyStatus, note = '') {
    const { data } = await api.patch<EmergencyRequestItem>(`${BASE}/emergency/${id}/status`, { status, note });
    return data;
  },

  async findMatches(schoolId: string) {
    const { data } = await api.get<SchoolMatch[]>(`${BASE}/matches/${encodeURIComponent(schoolId)}`);
    return data;
  },
  async requestMatch(payload: { requestingSchoolId?: string; matchedSchoolId: string; resources: string[]; matchScore: number }) {
    const { data } = await api.post<ResourceRequestItem>(`${BASE}/matches`, payload);
    return data;
  },

  async listAvailableShared(schoolId?: string) {
    const { data } = await api.get<SharedResourceItem[]>(`${BASE}/available`, { params: { schoolId } });
    return data;
  },
  async listMyShared(schoolId?: string) {
    const { data } = await api.get<SharedResourceItem[]>(`${BASE}/shared/mine`, { params: { schoolId } });
    return data;
  },
  async share(resource: NewSharedResource) {
    const { data } = await api.post<SharedResourceItem>(`${BASE}/share`, resource);
    return data;
  },
  async requestShared(resourceId: string, requestingSchoolId?: string) {
    const { data } = await api.post<ResourceRequestItem>(`${BASE}/request-shared`, { resourceId, requestingSchoolId });
    return data;
  },
};
