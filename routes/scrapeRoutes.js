import express from 'express';
import * as scrapeController from '../controllers/scrapeController.js';

const router = express.Router();

// POST /api/scrape/query - Scrape by search query
router.post('/query/videos', scrapeController.scrapeByQueryVideos);

router.post('/query/reels', scrapeController.scrapeByQueryReels);

// POST /api/scrape/channel - Scrape by channel name
router.post('/channel', scrapeController.scrapeByChannel);

// POST /api/scrape - Scrape by URL (legacy)
router.post('/', scrapeController.scrapeByURL);

export default router;
