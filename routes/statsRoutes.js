import express from 'express';
import * as videoController from '../controllers/videoController.js';

const router = express.Router();

// GET /api/stats - Get statistics
router.get('/', videoController.getStats);

export default router;
