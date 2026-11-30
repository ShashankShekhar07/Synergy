import { ResourceRequest, SharedResource } from '../models/resource-allocation/resourcerequest.model.js';
import { EmergencyRequest } from '../models/resource-allocation/emergencyRequest.model.js';
import SchoolDetail from '../models/SchoolDetail.js';
import { publish } from '../services/events.js';

const REQUEST_TYPES = ['Infrastructure', 'Teaching Staff', 'Technology', 'Learning Materials', 'Others'];
const REQUEST_PRIORITIES = ['low', 'medium', 'high', 'critical'];
const REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'completed'];
const EMERGENCY_TYPES = ['natural_disaster', 'infrastructure_failure', 'health_emergency', 'other'];
const EMERGENCY_PRIORITIES = ['critical', 'high', 'medium'];
const EMERGENCY_STATUSES = ['pending', 'approved', 'dispatched', 'resolved', 'rejected'];

const SHAREABLE_FACILITIES = {
  library: 'Library',
  computerLab: 'Computer lab',
  scienceLab: 'Science lab',
  smartClassroom: 'Smart classroom',
  playground: 'Playground',
  auditorium: 'Auditorium',
  digitalLibrary: 'Digital library',
  internet: 'Internet',
};
const EQUIPMENT = {
  desktops: 'Desktops',
  laptops: 'Laptops',
  projectors: 'Projectors',
  smartBoards: 'Smart boards',
  printers: 'Printers',
};
const DISTRIBUTION = { teachingStaff: 'Teachers', classrooms: 'Classrooms', labs: 'Labs' };

const SHARE_TYPE_TO_REQUEST_TYPE = {
  teachingStaff: 'Teaching Staff',
  library: 'Learning Materials',
  digitalLibrary: 'Technology',
  computerLab: 'Technology',
  smartClassroom: 'Technology',
  internet: 'Technology',
  desktops: 'Technology',
  laptops: 'Technology',
  projectors: 'Technology',
  smartBoards: 'Technology',
  printers: 'Technology',
};

const first = (value) => (Array.isArray(value) ? value[0] ?? {} : value ?? {});
const OTHER_LABELS = { drinkingWater: 'Drinking water', electricity: 'Electricity' };
const labelFor = (key) =>
  SHAREABLE_FACILITIES[key] ?? EQUIPMENT[key] ?? DISTRIBUTION[key] ?? OTHER_LABELS[key] ??
  String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const isSchoolAdmin = (user) => user?.role === 'SCHOOL_ADMIN';
const isSuperAdmin = (user) => user?.role === 'SUPER_ADMIN';

// School admins may only act for their own school; everyone else must name one.
function resolveSchoolId(req, provided) {
  if (isSchoolAdmin(req.user)) return req.user.schoolId ? String(req.user.schoolId) : null;
  return provided ? String(provided).trim() : null;
}

async function schoolInfoByCode(codes) {
  const unique = [...new Set(codes.filter(Boolean).map(String))];
  if (unique.length === 0) return new Map();
  const details = await SchoolDetail.find(
    { schoolID: { $in: unique } },
    'schoolID schoolName district state villageCity'
  ).lean();
  return new Map(details.map((d) => [String(d.schoolID), d]));
}

function formatRequest(doc, info) {
  const school = info.get(String(doc.schoolUdiseCode));
  return {
    id: String(doc._id),
    schoolUdiseCode: doc.schoolUdiseCode,
    schoolName: school?.schoolName ?? null,
    district: school?.district ?? null,
    state: school?.state ?? null,
    requestType: doc.requestType,
    details: doc.extra && doc.extra !== 'none' ? doc.extra : '',
    quantity: doc.quantity,
    estimatedCost: doc.estimatedcost,
    priority: doc.priority,
    status: doc.status,
    aiAnalysis: doc.aiAnalysis ?? null,
    fromSharing: (doc.sharedResources ?? []).some((r) => r.schoolId !== doc.schoolUdiseCode),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// Older versions stored a school's own shared resources inside a placeholder request.
const isLegacyShareHolder = (doc) =>
  (doc.sharedResources ?? []).length > 0 &&
  doc.estimatedcost === 0 &&
  doc.sharedResources.every((r) => r.schoolId === doc.schoolUdiseCode);

// ---------- Resource requests ----------

export const listRequests = async (req, res) => {
  try {
    const filter = {};
    const school = resolveSchoolId(req, req.query.school);
    if (isSchoolAdmin(req.user) && !school) return res.json([]);
    if (school) filter.schoolUdiseCode = school;
    if (req.query.status && REQUEST_STATUSES.includes(req.query.status)) filter.status = req.query.status;

    const docs = (await ResourceRequest.find(filter).sort({ createdAt: -1 }).lean()).filter(
      (doc) => !isLegacyShareHolder(doc)
    );
    const info = await schoolInfoByCode(docs.map((d) => d.schoolUdiseCode));
    res.json(docs.map((doc) => formatRequest(doc, info)));
  } catch (error) {
    console.error('Error listing resource requests:', error);
    res.status(500).json({ message: 'Could not load resource requests' });
  }
};

export const createRequest = async (req, res) => {
  try {
    const schoolUdiseCode = resolveSchoolId(req, req.body.schoolUdiseCode);
    if (!schoolUdiseCode) return res.status(400).json({ message: 'A school UDISE code is required' });

    const { requestType, details = '', priority } = req.body;
    const quantity = Number(req.body.quantity);
    const estimatedcost = Number(req.body.estimatedCost);

    if (!REQUEST_TYPES.includes(requestType)) return res.status(400).json({ message: 'Invalid request type' });
    if (!REQUEST_PRIORITIES.includes(priority)) return res.status(400).json({ message: 'Invalid priority' });
    if (!Number.isFinite(quantity) || quantity <= 0) return res.status(400).json({ message: 'Quantity must be greater than 0' });
    if (!Number.isFinite(estimatedcost) || estimatedcost < 0) return res.status(400).json({ message: 'Estimated cost cannot be negative' });
    if (requestType === 'Others' && !String(details).trim()) {
      return res.status(400).json({ message: 'Describe what you need for "Others" requests' });
    }

    const school = await SchoolDetail.findOne({ schoolID: schoolUdiseCode }, 'schoolID').lean();
    if (!school) return res.status(404).json({ message: 'No school found with this UDISE code' });

    const doc = await ResourceRequest.create({
      schoolUdiseCode,
      requestType,
      extra: String(details).trim() || 'none',
      quantity,
      estimatedcost,
      priority,
      status: 'pending',
    });

    const info = await schoolInfoByCode([schoolUdiseCode]);
    const formatted = formatRequest(doc.toObject(), info);
    publish('resource-requests', { action: 'created', id: formatted.id, school: schoolUdiseCode });
    res.status(201).json(formatted);
  } catch (error) {
    console.error('Error creating resource request:', error);
    res.status(500).json({ message: 'Could not submit the request' });
  }
};

export const updateRequestStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!REQUEST_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const doc = await ResourceRequest.findByIdAndUpdate(
      req.params.id,
      { status, updatedAt: new Date() },
      { new: true, runValidators: true }
    ).lean();
    if (!doc) return res.status(404).json({ message: 'Resource request not found' });

    const info = await schoolInfoByCode([doc.schoolUdiseCode]);
    const formatted = formatRequest(doc, info);
    publish('resource-requests', { action: 'updated', id: formatted.id, school: doc.schoolUdiseCode, status });
    res.json(formatted);
  } catch (error) {
    console.error('Error updating resource request:', error);
    res.status(500).json({ message: 'Could not update the request' });
  }
};

// ---------- Emergency requests ----------

const formatEmergency = (doc) => ({
  id: String(doc._id),
  schoolUdiseCode: doc.schoolUdiseCode,
  schoolName: doc.schoolName,
  location: doc.location,
  type: doc.type,
  resourcesNeeded: doc.resourcesNeeded,
  description: doc.description,
  priority: doc.priority,
  status: doc.status,
  statusNote: doc.statusNote,
  requestedAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const listEmergencies = async (req, res) => {
  try {
    const filter = {};
    if (isSchoolAdmin(req.user)) {
      if (!req.user.schoolId) return res.json([]);
      filter.schoolUdiseCode = String(req.user.schoolId);
    }
    const docs = await EmergencyRequest.find(filter).sort({ createdAt: -1 }).lean();
    res.json(docs.map(formatEmergency));
  } catch (error) {
    console.error('Error listing emergency requests:', error);
    res.status(500).json({ message: 'Could not load emergency requests' });
  }
};

export const createEmergency = async (req, res) => {
  try {
    const schoolUdiseCode = resolveSchoolId(req, req.body.schoolUdiseCode);
    if (!schoolUdiseCode) return res.status(400).json({ message: 'A school UDISE code is required' });

    const { type, priority, description = '' } = req.body;
    if (!EMERGENCY_TYPES.includes(type)) return res.status(400).json({ message: 'Invalid emergency type' });
    if (!EMERGENCY_PRIORITIES.includes(priority)) return res.status(400).json({ message: 'Invalid priority' });

    const resourcesNeeded = (Array.isArray(req.body.resourcesNeeded) ? req.body.resourcesNeeded : [])
      .map((r) => String(r).trim())
      .filter(Boolean)
      .slice(0, 20);
    if (resourcesNeeded.length === 0) return res.status(400).json({ message: 'List at least one resource needed' });

    const school = await SchoolDetail.findOne(
      { schoolID: schoolUdiseCode },
      'schoolName villageCity district state'
    ).lean();
    if (!school) return res.status(404).json({ message: 'No school found with this UDISE code' });

    const location = [school.villageCity, school.district, school.state].filter(Boolean).join(', ');
    const doc = await EmergencyRequest.create({
      schoolUdiseCode,
      schoolName: school.schoolName,
      location,
      type,
      priority,
      description: String(description).trim(),
      resourcesNeeded,
      createdBy: req.user?.id,
    });

    publish('emergency-requests', { action: 'created', id: String(doc._id), school: schoolUdiseCode, priority });
    res.status(201).json(formatEmergency(doc.toObject()));
  } catch (error) {
    console.error('Error creating emergency request:', error);
    res.status(500).json({ message: 'Could not submit the emergency request' });
  }
};

export const updateEmergencyStatus = async (req, res) => {
  try {
    const { status, note = '' } = req.body;
    if (!EMERGENCY_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const doc = await EmergencyRequest.findByIdAndUpdate(
      req.params.id,
      { status, statusNote: String(note).trim() },
      { new: true, runValidators: true }
    ).lean();
    if (!doc) return res.status(404).json({ message: 'Emergency request not found' });

    publish('emergency-requests', { action: 'updated', id: String(doc._id), school: doc.schoolUdiseCode, status });
    res.json(formatEmergency(doc));
  } catch (error) {
    console.error('Error updating emergency request:', error);
    res.status(500).json({ message: 'Could not update the emergency request' });
  }
};

// ---------- Resource matching ----------

function resourceProfile(detail) {
  const facilities = first(detail.availableFacilities);
  const equipment = first(detail.digitalEquipment);
  const distribution = first(detail.resourceDistribution);
  const gaps = {};
  const surplus = {};
  for (const key of Object.keys(DISTRIBUTION)) {
    const current = Number(distribution[key]?.current) || 0;
    const required = Number(distribution[key]?.required) || 0;
    gaps[key] = Math.max(0, required - current);
    surplus[key] = Math.max(0, current - required);
  }
  return { facilities, equipment, gaps, surplus, students: Number(detail.totalStudents) || 0 };
}

function scoreMatch(requester, candidate, candidateDetail, requesterDetail) {
  const offers = [];

  for (const key of Object.keys(SHAREABLE_FACILITIES)) {
    if (candidate.facilities[key] === true && requester.facilities[key] !== true) offers.push(key);
  }
  for (const key of Object.keys(EQUIPMENT)) {
    const theirs = Number(candidate.equipment[key]) || 0;
    const ours = Number(requester.equipment[key]) || 0;
    if (theirs >= 2 && theirs - ours >= 2) offers.push(key);
  }
  for (const key of Object.keys(DISTRIBUTION)) {
    if (requester.gaps[key] > 0 && candidate.surplus[key] > 0) offers.push(key);
  }
  if (offers.length === 0) return null;

  const complement = Math.min(60, offers.length * 12);
  const sameState =
    String(candidateDetail.state ?? '').trim().toLowerCase() === String(requesterDetail.state ?? '').trim().toLowerCase();
  const sameDistrict =
    sameState &&
    String(candidateDetail.district ?? '').trim().toLowerCase() ===
      String(requesterDetail.district ?? '').trim().toLowerCase();
  const proximity = sameDistrict ? 25 : sameState ? 12 : 0;

  const larger = Math.max(requester.students, candidate.students, 1);
  const similarity = Math.round(15 * (Math.min(requester.students, candidate.students) / larger));

  const reasons = [
    `Has ${offers.slice(0, 3).map(labelFor).join(', ').toLowerCase()}${offers.length > 3 ? ` and ${offers.length - 3} more` : ''} your school could use`,
    sameDistrict ? `same district (${candidateDetail.district})` : sameState ? `same state (${candidateDetail.state})` : null,
  ].filter(Boolean);

  return {
    schoolId: String(candidateDetail.schoolID),
    schoolName: candidateDetail.schoolName,
    matchScore: Math.min(100, complement + proximity + similarity),
    potentialResources: offers.map(labelFor),
    resourceKeys: offers,
    reasonForMatch: `${reasons.join('; ')}.`,
    location: { state: candidateDetail.state, district: candidateDetail.district },
  };
}

export const findMatches = async (req, res) => {
  try {
    const schoolId = resolveSchoolId(req, req.params.schoolId);
    if (!schoolId) return res.status(400).json({ message: 'A school UDISE code is required' });

    const fields = 'schoolID schoolName state district totalStudents availableFacilities digitalEquipment resourceDistribution';
    const requesterDetail = await SchoolDetail.findOne({ schoolID: schoolId }, fields).lean();
    if (!requesterDetail) return res.status(404).json({ message: 'School not found' });

    const requester = resourceProfile(requesterDetail);
    const others = await SchoolDetail.find({ schoolID: { $ne: schoolId } }, fields).lean();

    const matches = others
      .map((detail) => scoreMatch(requester, resourceProfile(detail), detail, requesterDetail))
      .filter(Boolean)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 6);

    res.json(matches);
  } catch (error) {
    console.error('Error finding resource matches:', error);
    res.status(500).json({ message: 'Could not find matches' });
  }
};

export const requestMatch = async (req, res) => {
  try {
    const requestingSchoolId = resolveSchoolId(req, req.body.requestingSchoolId);
    const { matchedSchoolId, resources = [], matchScore = 0 } = req.body;
    if (!requestingSchoolId || !matchedSchoolId) {
      return res.status(400).json({ message: 'Both schools are required' });
    }

    const info = await schoolInfoByCode([requestingSchoolId, matchedSchoolId]);
    const partner = info.get(String(matchedSchoolId));
    if (!info.get(String(requestingSchoolId)) || !partner) return res.status(404).json({ message: 'School not found' });

    const resourceList = (Array.isArray(resources) ? resources : []).map(String).slice(0, 10);
    const doc = await ResourceRequest.create({
      schoolUdiseCode: requestingSchoolId,
      requestType: 'Others',
      extra: `Resource sharing with ${partner.schoolName} (${matchedSchoolId})${resourceList.length ? `: ${resourceList.join(', ')}` : ''}`,
      quantity: Math.max(1, resourceList.length),
      estimatedcost: 0,
      priority: 'medium',
      status: 'pending',
      resourceMatches: [
        {
          requestingSchoolId,
          matchedSchoolId: String(matchedSchoolId),
          resourceType: resourceList.join(', ') || 'General',
          matchScore: Number(matchScore) || 0,
        },
      ],
    });

    const formatted = formatRequest(doc.toObject(), info);
    publish('resource-requests', { action: 'created', id: formatted.id, school: requestingSchoolId });
    res.status(201).json(formatted);
  } catch (error) {
    console.error('Error requesting resource match:', error);
    res.status(500).json({ message: 'Could not send the sharing request' });
  }
};

// ---------- Resource sharing ----------

async function allSharedResources() {
  const [standalone, legacyHolders] = await Promise.all([
    SharedResource.find().lean(),
    ResourceRequest.find({ 'sharedResources.0': { $exists: true } }, 'schoolUdiseCode estimatedcost sharedResources').lean(),
  ]);
  const legacy = legacyHolders
    .filter(isLegacyShareHolder)
    .flatMap((doc) => doc.sharedResources.map((r) => ({ ...r, legacy: true })));
  return [...standalone, ...legacy];
}

async function withSchoolInfo(resources) {
  const info = await schoolInfoByCode(resources.map((r) => r.schoolId));
  return resources.map((r) => {
    const school = info.get(String(r.schoolId));
    return {
      id: String(r._id),
      schoolId: r.schoolId,
      schoolName: school?.schoolName ?? r.schoolId,
      location: school ? { district: school.district, state: school.state } : null,
      resourceType: r.resourceType,
      resourceLabel: labelFor(r.resourceType),
      totalQuantity: r.totalQuantity,
      sharedQuantity: r.sharedQuantity,
      description: r.description ?? '',
      availableFrom: r.availableFrom,
      availableTo: r.availableTo,
      status: r.status,
      createdAt: r.createdAt,
    };
  });
}

export const listAvailableShared = async (req, res) => {
  try {
    const exclude = resolveSchoolId(req, req.query.schoolId);
    const resources = (await allSharedResources()).filter(
      (r) => r.status === 'available' && (!exclude || String(r.schoolId) !== exclude)
    );
    res.json(await withSchoolInfo(resources.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))));
  } catch (error) {
    console.error('Error listing available resources:', error);
    res.status(500).json({ message: 'Could not load available resources' });
  }
};

export const listMyShared = async (req, res) => {
  try {
    const schoolId = resolveSchoolId(req, req.query.schoolId);
    if (!schoolId) return res.json([]);
    const resources = (await allSharedResources()).filter((r) => String(r.schoolId) === schoolId);
    res.json(await withSchoolInfo(resources.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))));
  } catch (error) {
    console.error('Error listing shared resources:', error);
    res.status(500).json({ message: 'Could not load your shared resources' });
  }
};

export const shareResources = async (req, res) => {
  try {
    const schoolId = resolveSchoolId(req, req.body.schoolId);
    if (!schoolId) return res.status(400).json({ message: 'A school UDISE code is required' });

    const { resourceType, description = '', availableTo } = req.body;
    const totalQuantity = Number(req.body.totalQuantity);
    const sharedQuantity = Number(req.body.sharedQuantity);

    if (!resourceType) return res.status(400).json({ message: 'Choose a resource to share' });
    if (!(totalQuantity > 0) || !(sharedQuantity > 0)) {
      return res.status(400).json({ message: 'Quantities must be greater than 0' });
    }
    if (sharedQuantity > totalQuantity) {
      return res.status(400).json({ message: 'Shared quantity cannot exceed total quantity' });
    }

    const school = await SchoolDetail.findOne({ schoolID: schoolId }, 'availableFacilities').lean();
    if (!school) return res.status(404).json({ message: 'School not found' });
    if (resourceType in SHAREABLE_FACILITIES && first(school.availableFacilities)[resourceType] !== true) {
      return res.status(400).json({ message: `Your school does not list ${labelFor(resourceType).toLowerCase()} as available` });
    }

    const doc = await SharedResource.create({
      schoolId,
      resourceType,
      totalQuantity,
      sharedQuantity,
      description: String(description).trim(),
      availableFrom: new Date(),
      availableTo: availableTo ? new Date(availableTo) : undefined,
      status: 'available',
    });

    publish('shared-resources', { action: 'created', id: String(doc._id), school: schoolId });
    const [formatted] = await withSchoolInfo([doc.toObject()]);
    res.status(201).json(formatted);
  } catch (error) {
    console.error('Error sharing resources:', error);
    res.status(500).json({ message: 'Could not share the resource' });
  }
};

export const requestSharedResource = async (req, res) => {
  try {
    const requestingSchoolId = resolveSchoolId(req, req.body.requestingSchoolId);
    const { resourceId } = req.body;
    if (!requestingSchoolId || !resourceId) {
      return res.status(400).json({ message: 'A requesting school and resource are required' });
    }

    let shared = await SharedResource.findOneAndUpdate(
      { _id: resourceId, status: 'available', schoolId: { $ne: requestingSchoolId } },
      { status: 'shared', updatedAt: new Date() },
      { new: true }
    ).lean();

    if (!shared) {
      const holder = await ResourceRequest.findOneAndUpdate(
        { sharedResources: { $elemMatch: { _id: resourceId, status: 'available' } } },
        { $set: { 'sharedResources.$.status': 'shared', 'sharedResources.$.updatedAt': new Date() } },
        { new: true }
      ).lean();
      shared = holder?.sharedResources.find((r) => String(r._id) === String(resourceId)) ?? null;
    }
    if (!shared) return res.status(409).json({ message: 'This resource is no longer available' });

    const info = await schoolInfoByCode([shared.schoolId, requestingSchoolId]);
    const owner = info.get(String(shared.schoolId));
    const doc = await ResourceRequest.create({
      schoolUdiseCode: requestingSchoolId,
      requestType: SHARE_TYPE_TO_REQUEST_TYPE[shared.resourceType] ?? 'Infrastructure',
      extra: `Shared ${labelFor(shared.resourceType).toLowerCase()} from ${owner?.schoolName ?? shared.schoolId} (${shared.schoolId})`,
      quantity: shared.sharedQuantity,
      estimatedcost: 0,
      priority: 'medium',
      status: 'pending',
      sharedResources: [{ ...shared, _id: undefined, status: 'unavailable' }],
    });

    publish('shared-resources', { action: 'claimed', id: String(resourceId), school: shared.schoolId });
    publish('resource-requests', { action: 'created', id: String(doc._id), school: requestingSchoolId });
    res.status(201).json(formatRequest(doc.toObject(), info));
  } catch (error) {
    console.error('Error requesting shared resource:', error);
    res.status(500).json({ message: 'Could not request this resource' });
  }
};

export const requireSuperAdmin = (req, res, next) =>
  isSuperAdmin(req.user) ? next() : res.status(403).json({ message: 'Only super admins can do this' });
