import { jobs } from './scrapeController.js';

// Get job status by ID
export const getJobById = (req, res) => {
    const jobId = parseInt(req.params.jobId);
    const job = jobs.get(jobId);

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    res.json(job);
};

// Get all jobs
export const getAllJobs = (req, res) => {
    const allJobs = Array.from(jobs.values());
    res.json(allJobs);
};
