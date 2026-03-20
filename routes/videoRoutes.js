import express from 'express';
import * as videoController from '../controllers/videoController.js';

const router = express.Router();

// POST /api/videos/download - Download a single video
router.post('/download', videoController.downloadSingleVideo);

// GET /api/videos/folders - Get list of folders
router.get('/folders/list', videoController.getFolders);

// GET /api/videos - Get all videos
router.get('/', videoController.getAllVideos);

// GET /api/videos/:videoId - Get specific video
router.get('/:videoId', videoController.getVideoById);

// DELETE /api/videos/:videoId - Delete video
router.delete('/:videoId', videoController.deleteVideo);

export default router;
