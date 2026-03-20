import express from 'express';
import * as jobController from '../controllers/jobController.js';

const router = express.Router();

// GET /api/jobs/:jobId - Get job status
router.get('/:jobId', jobController.getJobById);

// GET /api/jobs - Get all jobs
router.get('/', jobController.getAllJobs);

export default router;
