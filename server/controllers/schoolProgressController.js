import School from '../models/School.js';
import SchoolProgress from '../models/SchoolProgress.js';
import { generateText } from '../services/gemini.js';
import { ResourceRequest } from '../models/resource-allocation/resourcerequest.model.js';
import { EmergencyRequest } from '../models/resource-allocation/emergencyRequest.model.js';
// Import mongoose instead of requiring it
import mongoose from 'mongoose';

export const getSchoolProgress = async (req, res) => {
  try {
    const { schoolId } = req.params;

    // Get school and progress data
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }

    let progress = await SchoolProgress.findOne({ schoolId });
    const metrics = await calculateMetrics(school);

    if (!progress) {
      const recommendations = await generateRecommendations(school);
      const milestones = await generateMilestones(recommendations);

      progress = await SchoolProgress.create({
        schoolId,
        metrics,
        recommendations,
        milestones,
      });
    } else {
      progress.metrics = metrics;
      progress.lastUpdated = new Date();
      await progress.save();
    }

    res.json(progress);
  } catch (error) {
    console.error('Error in getSchoolProgress:', error); // Changed to console.error
    res.status(500).json({ message: error.message });
  }
};

export const updateMilestone = async (req, res) => {
  try {
    const { schoolId, milestoneId } = req.params;
    const { status } = req.body;

    if (!['completed', 'in-progress', 'upcoming'].includes(status)) {
      return res.status(400).json({ message: 'Invalid milestone status' });
    }

    const progress = await SchoolProgress.findOneAndUpdate(
      {
        schoolId,
        'milestones._id': milestoneId,
      },
      {
        $set: {
          'milestones.$.status': status,
          'milestones.$.completedAt': status === 'completed' ? new Date() : null,
          'milestones.$.updatedAt': new Date(),
        },
      },
      { new: true }
    );

    if (!progress) {
      return res
        .status(404)
        .json({ message: 'Progress or milestone not found' });
    }

    res.json(progress);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

async function calculateMetrics(school) {
  const currentMonth = new Date();
  const lastMonth = new Date(currentMonth);
  lastMonth.setMonth(lastMonth.getMonth() - 1);

  // Get historical data
  const lastMonthData = school.history.find((entry) => {
    const entryDate = new Date(entry.updatedAt);
    return (
      entryDate.getMonth() === lastMonth.getMonth() &&
      entryDate.getFullYear() === lastMonth.getFullYear()
    );
  });

  // Calculate infrastructure progress
  const infrastructureScore = calculateInfrastructureScore(school);
  const prevInfrastructureScore = lastMonthData
    ? calculateInfrastructureScore(lastMonthData)
    : infrastructureScore - 5;

  // Calculate staff training progress
  const staffTrainingScore = calculateStaffTrainingScore(school);
  const prevStaffTrainingScore = lastMonthData
    ? calculateStaffTrainingScore(lastMonthData)
    : staffTrainingScore - 3;

  // Calculate compliance progress
  const complianceScore = calculateComplianceScore(school);
  const prevComplianceScore = lastMonthData
    ? calculateComplianceScore(lastMonthData)
    : complianceScore - 2;

  // Calculate overall progress
  const overallScore =
    (infrastructureScore + staffTrainingScore + complianceScore) / 3;
  const prevOverallScore =
    (prevInfrastructureScore + prevStaffTrainingScore + prevComplianceScore) /
    3;

  return {
    overall: {
      current: Math.round(overallScore),
      previous: Math.round(prevOverallScore),
    },
    infrastructure: {
      current: Math.round(infrastructureScore),
      previous: Math.round(prevInfrastructureScore),
    },
    staffTraining: {
      current: Math.round(staffTrainingScore),
      previous: Math.round(prevStaffTrainingScore),
    },
    compliance: {
      current: Math.round(complianceScore),
      previous: Math.round(prevComplianceScore),
    },
  };
}

const FACILITY_WEIGHTS = {
  'Drinking Water': 20,
  Electricity: 20,
  Library: 15,
  'Computer Lab': 15,
  Playground: 10,
  'Science Lab': 10,
  'Smart Classroom': 10,
};
const TOTAL_FACILITY_WEIGHT = Object.values(FACILITY_WEIGHTS).reduce((a, b) => a + b, 0);

function calculateInfrastructureScore(schoolData) {
  const owned = new Set(schoolData.facilities ?? []);
  const score = Object.entries(FACILITY_WEIGHTS).reduce(
    (sum, [facility, weight]) => sum + (owned.has(facility) ? weight : 0),
    0
  );
  return (score / TOTAL_FACILITY_WEIGHT) * 100;
}

// RTE norm: at most 30 pupils per teacher
function calculateStaffTrainingScore(schoolData) {
  const students = Number(schoolData.studentCount) || 0;
  const teachers = Number(schoolData.teacherCount) || 0;
  if (students === 0) return teachers > 0 ? 100 : 0;
  if (teachers === 0) return 0;
  return Math.min(100, (30 / (students / teachers)) * 100);
}

function calculateComplianceScore(schoolData) {
  const baseScore =
    schoolData.performanceBand === 'Excellent'
      ? 90
      : schoolData.performanceBand === 'Good'
      ? 75
      : schoolData.performanceBand === 'Average'
      ? 60
      : 40;

  return baseScore;
}

async function generateRecommendations(school) {
  try {
    const prompt = `
      Return ONLY a valid JSON array containing 3-4 specific recommendations based on analyzing this school data:
      ${JSON.stringify({
        facilities: school.facilities,
        studentCount: school.studentCount,
        teacherCount: school.teacherCount,
        performanceBand: school.performanceBand,
        currentStructure: school.currentStructure,
        recommendedStructure: school.recommendedStructure,
      })}

      Each object in the array must follow EXACTLY this structure:
      {
        "title": "Brief title",
        "description": "Detailed description",
        "priority": "high|medium|low",
        "impact": "Expected impact of implementing this recommendation"
      }

      Do not include any explanatory text, markdown, or formatting - ONLY the JSON array.
    `;


    let responseText = await generateText(prompt);


    // More aggressive cleaning
    responseText = responseText
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\*\*/g, '') // Remove markdown bold
      .replace(/\*/g, '') // Remove markdown italic
      .replace(/^[^[{]*/, '') // Remove any text before the first [ or {
      .replace(/[^}\]]*$/, '') // Remove any text after the last } or ]
      .trim();


    // Validate JSON array structure
    if (!responseText.startsWith('[') || !responseText.endsWith(']')) {
      console.error('Response is not a valid JSON array');
      return [];
    }

    try {
      const recommendations = JSON.parse(responseText);
      if (!Array.isArray(recommendations)) {
        console.error('Response is not an array');
        return [];
      }

      // Validate each recommendation object
      const validRecommendations = recommendations.filter((rec) => {
        return (
          rec.title &&
          rec.description &&
          rec.priority &&
          rec.impact &&
          ['high', 'medium', 'low'].includes(rec.priority.toLowerCase())
        );
      });

      return validRecommendations;
    } catch (parseError) {
      console.error(
        'JSON parsing error:',
        parseError,
        'Response:',
        responseText
      );
      return [];
    }
  } catch (error) {
    console.error('Error generating recommendations:', error);
    return [];
  }
}
async function generateMilestones(recommendations) {
  try {
    const prompt = `
      You must return ONLY a valid JSON array containing 4-6 milestones based on these recommendations:
      ${JSON.stringify(recommendations)}

      Each object in the array must follow EXACTLY this structure:
      {
        "title": "Milestone title",
        "status": "upcoming",
        "dueDate": "YYYY-MM-DD",
        "description": "Detailed description of the milestone"
      }

      Do not include any explanatory text, markdown, or formatting - ONLY the JSON array.
    `;

    let responseText = await generateText(prompt);

    // More aggressive cleaning
    responseText = responseText
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\*\*/g, '') // Remove markdown bold
      .replace(/\*/g, '') // Remove markdown italic
      .replace(/^[^[{]*/, '') // Remove any text before the first [ or {
      .replace(/[^}\]]*$/, '') // Remove any text after the last } or ]
      .trim();


    try {
      const milestones = JSON.parse(responseText);
      if (!Array.isArray(milestones)) {
        console.error('Response is not an array');
        return [];
      }
      return milestones;
    } catch (parseError) {
      console.error(
        'JSON parsing error:',
        parseError,
        'Response:',
        responseText
      );
      return [];
    }
  } catch (error) {
    console.error('Error generating milestones:', error);
    return [];
  }
}

export const getRecentActivity = async (req, res) => {
  try {
    const { schoolId } = req.params;
    if (!mongoose.isValidObjectId(schoolId)) {
      return res.status(400).json({ error: 'Invalid school ID format' });
    }

    const school = await School.findById(schoolId).lean();
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    const [progress, requests, emergencies] = await Promise.all([
      SchoolProgress.findOne({ schoolId }).lean(),
      ResourceRequest.find({ schoolUdiseCode: school.schoolUDISECode }).sort({ createdAt: -1 }).limit(10).lean(),
      EmergencyRequest.find({ schoolUdiseCode: school.schoolUDISECode }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const requestStatus = { pending: 'pending', approved: 'in-progress', completed: 'completed', rejected: 'completed' };
    const activities = [
      ...(school.history ?? []).map((entry) => ({
        date: entry.updatedAt ?? entry.lastUpdated,
        title: 'School profile updated',
        type: 'update',
        status: 'completed',
        description: `Structure: ${entry.currentStructure ?? school.currentStructure}; ${entry.studentCount ?? '—'} students, ${entry.teacherCount ?? '—'} teachers.`,
      })),
      ...(progress?.milestones ?? [])
        .filter((m) => m.status !== 'upcoming')
        .map((m) => ({
          date: m.completedAt ?? m.updatedAt ?? m.createdAt,
          title: m.title,
          type: 'milestone',
          status: m.status === 'completed' ? 'completed' : 'in-progress',
          description: m.description ?? '',
        })),
      ...requests.map((r) => ({
        date: r.updatedAt ?? r.createdAt,
        title: `${r.requestType} request ${r.status}`,
        type: 'task',
        status: requestStatus[r.status] ?? 'pending',
        description: `${r.quantity} × ${r.requestType}${r.extra && r.extra !== 'none' ? ` — ${r.extra}` : ''}`,
      })),
      ...emergencies.map((e) => ({
        date: e.updatedAt ?? e.createdAt,
        title: `Emergency request ${e.status}`,
        type: 'task',
        status: e.status === 'resolved' ? 'completed' : e.status === 'pending' ? 'pending' : 'in-progress',
        description: e.resourcesNeeded.join(', '),
      })),
    ]
      .filter((a) => a.date)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);

    res.json(activities);
  } catch (error) {
    console.error('Error in getRecentActivity:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const regeneratePlan = async (req, res) => {
  try {
    const { schoolId } = req.params;
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({ message: 'School not found' });
    }
    if (req.user?.role === 'SCHOOL_ADMIN' && String(req.user.schoolId) !== String(school.schoolUDISECode)) {
      return res.status(403).json({ message: 'You can only update your own school' });
    }

    const recommendations = await generateRecommendations(school);
    if (recommendations.length === 0) {
      return res.status(503).json({ message: 'The AI service is busy. Please try again in a minute.' });
    }
    const milestones = await generateMilestones(recommendations);

    const progress = await SchoolProgress.findOneAndUpdate(
      { schoolId },
      { metrics: await calculateMetrics(school), recommendations, milestones, lastUpdated: new Date() },
      { new: true, upsert: true }
    );
    res.json(progress);
  } catch (error) {
    console.error('Error regenerating plan:', error);
    res.status(500).json({ message: error.message });
  }
};
