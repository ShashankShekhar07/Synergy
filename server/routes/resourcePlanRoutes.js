import { Router } from "express";
import { addBudget, addFundingSource, addResourceAllocation, analyzeResourceRequests, dashboardService, getAllResourceRequests, getschooldistribution, resourcemap } from "../controllers/resourceallocation.controllers.js";
import { getBudgetOverview,getAllocationUtilization,getFundingSources } from "../controllers/resourceallocation.controllers.js";
import { getAllFeedback, submitFeedback, updateFeedbackStatus } from "../controllers/feedbackController.js";
import {
  createEmergency,
  createRequest,
  findMatches,
  listAvailableShared,
  listEmergencies,
  listMyShared,
  listRequests,
  requestMatch,
  requestSharedResource,
  requireSuperAdmin,
  shareResources,
  updateEmergencyStatus,
  updateRequestStatus,
} from "../controllers/resourceRequests.controller.js";
import { auth } from "../middleware/auth.js";
import { simulateImpact } from "../controllers/simulationController.js";
const router = Router();

router.post('/simulate', simulateImpact);

// Resource requests
router.get('/requests', auth, listRequests);
router.post('/requests', auth, createRequest);
router.patch('/requests/:id/status', auth, requireSuperAdmin, updateRequestStatus);

// Emergency requests
router.get('/emergency', auth, listEmergencies);
router.post('/emergency', auth, createEmergency);
router.patch('/emergency/:id/status', auth, requireSuperAdmin, updateEmergencyStatus);

// Dashboard Endpoints
router.post('/school-dashboard', dashboardService.getSchoolDashboardData);
router.post('/regional-dashboard', dashboardService.getRegionalDashboardData);
router.post('/national-dashboard', dashboardService.getNationalDashboardData);

// Insert Data Endpoints
router.post('/insert-resource-utilization', dashboardService.insertResourceUtilization);
router.post('/insert-region', dashboardService.insertRegion);
router.post('/insert-policy-compliance', dashboardService.insertPolicyCompliance);

router.get('/budget-overview', getBudgetOverview);
router.get('/allocation-utilization', getAllocationUtilization);
router.get('/funding-sources', getFundingSources);

router.post('/add-budget',addBudget);
router.post('/addFundingSource', auth, requireSuperAdmin, addFundingSource);
router.post('/addResourceAllocation',addResourceAllocation);

router.get('/feedback', getAllFeedback);
router.post('/feedback', submitFeedback);
router.put('/feedback/:id', updateFeedbackStatus);

router.get("/getallresourcerequests", getAllResourceRequests);

router.get('/matches/:schoolId', auth, findMatches);
router.post('/matches', auth, requestMatch);

router.post('/share', auth, shareResources);
router.get('/available', auth, listAvailableShared);
router.get('/shared/mine', auth, listMyShared);
router.post('/request-shared', auth, requestSharedResource);


router.get('/resourcemap',resourcemap);
router.get('/getdistribution',getschooldistribution);
router.get('/analyze',analyzeResourceRequests);



export default router;
