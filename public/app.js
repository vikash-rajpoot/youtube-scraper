const API_BASE_URL = 'http://localhost:3000/api';

// State
let currentPage = 1;
let currentLimit = 10;
let searchFilter = '';
let currentView = 'library';
let currentFolder = 'all';
let jobsInterval = null;
let folders = [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadFolders();
    loadJobs();
    loadVideos();
    startJobsPolling();
});

// Setup Event Listeners
function setupEventListeners() {
    // Navigation tabs
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            switchView(e.target.closest('.nav-tab').dataset.view);
        });
    });

    // Forms
    document.getElementById('searchForm')?.addEventListener('submit', handleSearchSubmit);
    document.getElementById('channelForm')?.addEventListener('submit', handleChannelSubmit);
    document.getElementById('singleVideoForm')?.addEventListener('submit', handleSingleVideoSubmit);

    // Refresh button
    document.getElementById('refreshBtn')?.addEventListener('click', () => {
        currentPage = 1;
        loadVideos();
    });

    // Search input
    document.getElementById('searchInput')?.addEventListener('input', debounce((e) => {
        searchFilter = e.target.value;
        currentPage = 1;
        loadVideos();
    }, 500));

    // Filter select
    document.getElementById('filterSelect')?.addEventListener('change', () => {
        currentPage = 1;
        loadVideos();
    });

    // Player modal
    document.querySelector('.player-close')?.addEventListener('click', closePlayer);
    document.getElementById('playerModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'playerModal') closePlayer();
    });
}

// Switch View
function switchView(view) {
    currentView = view;

    // Update active tab
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.view === view);
    });

    // Show/hide views
    document.querySelectorAll('.view').forEach(v => {
        v.classList.toggle('active', v.id === `${view}View`);
    });

    // Close jobs sidebar when switching views
    document.querySelector('.jobs-sidebar')?.classList.remove('show');

    // Load folders when switching to library
    if (view === 'library') {
        loadFolders();
    }
}

// Load Folders
async function loadFolders() {
    try {
        const response = await fetch(`${API_BASE_URL}/videos/folders/list`);
        folders = await response.json();
    } catch (error) {
        console.error('Error loading folders:', error);
    }
}

// Toggle Folder
function toggleFolder(folderName) {
    const section = document.getElementById(`folder-${folderName}`);
    const btn = document.getElementById(`toggle-${folderName}`);

    if (section.classList.contains('collapsed')) {
        section.classList.remove('collapsed');
        btn.innerHTML = '▼ ' + (folderName === 'imported' ? '📥 Imported' : `🔍 ${folderName.replace(/_/g, ' ')}`);
    } else {
        section.classList.add('collapsed');
        btn.innerHTML = '▶ ' + (folderName === 'imported' ? '📥 Imported' : `🔍 ${folderName.replace(/_/g, ' ')}`);
    }
}

// Handle Search Submit
async function handleSearchSubmit(e) {
    e.preventDefault();

    const query = document.getElementById('searchQuery').value;
    const maxVideos = parseInt(document.getElementById('searchMaxVideos').value);
    const filter = document.getElementById('searchFilter').value || null;

    try {
        const response = await fetch(`${API_BASE_URL}/scrape/query/videos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, maxVideos, filter })
        });

        const data = await response.json();

        if (response.ok) {
            showToast(`✅ Scraping started for: ${query}`);
            document.getElementById('searchForm').reset();
            switchView('library');
            loadJobs();
        } else {
            showToast(`❌ ${data.error || 'Failed to start scraping'}`);
        }
    } catch (error) {
        showToast(`❌ Error: ${error.message}`);
    }
}

// Handle Channel Submit
async function handleChannelSubmit(e) {
    e.preventDefault();

    const channel = document.getElementById('channelName').value;
    const maxVideos = parseInt(document.getElementById('channelMaxVideos').value);

    try {
        const response = await fetch(`${API_BASE_URL}/scrape/channel`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channel, maxVideos })
        });

        const data = await response.json();

        if (response.ok) {
            showToast(`✅ Scraping started for channel: ${channel}`);
            document.getElementById('channelForm').reset();
            switchView('library');
            loadJobs();
        } else {
            showToast(`❌ ${data.error || 'Failed to start scraping'}`);
        }
    } catch (error) {
        showToast(`❌ Error: ${error.message}`);
    }
}

// Handle Single Video Submit
async function handleSingleVideoSubmit(e) {
    e.preventDefault();

    const url = document.getElementById('videoUrl').value;

    try {
        const response = await fetch(`${API_BASE_URL}/videos/download`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });

        const data = await response.json();

        if (response.ok) {
            showToast('✅ Download started!');
            document.getElementById('singleVideoForm').reset();
            switchView('library');
            loadJobs();
        } else {
            showToast(`❌ ${data.error || 'Failed to start download'}`);
        }
    } catch (error) {
        showToast(`❌ Error: ${error.message}`);
    }
}

// Load Jobs
async function loadJobs() {
    try {
        const response = await fetch(`${API_BASE_URL}/jobs`);
        const jobs = await response.json();

        const jobsList = document.getElementById('jobsList');

        if (jobs.length === 0) {
            jobsList.innerHTML = '<p class="empty-message">No active jobs</p>';
            return;
        }

        jobsList.innerHTML = jobs.map(job => {
            const progress = job.totalVideos ? Math.round((job.videosCompleted / job.totalVideos) * 100) : 0;
            const title = job.type === 'search-query' ? job.query :
                job.type === 'channel' ? job.channel :
                    'Video';

            return `
                <div class="job-item ${job.status}">
                    <div class="job-header">
                        <div>${title}</div>
                        <span class="job-status ${job.status}">${job.status}</span>
                    </div>
                    <div style="font-size: 0.8rem; margin: 8px 0; color: var(--text-secondary);">
                        ${job.videosCompleted}/${job.totalVideos || '?'} completed
                    </div>
                    ${job.totalVideos ? `
                        <div class="job-progress-bar">
                            <div class="job-progress-fill" style="width: ${progress}%"></div>
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        // Refresh videos if jobs active
        if (jobs.some(j => j.status === 'running')) {
            setTimeout(() => loadVideos(), 1000);
        }

    } catch (error) {
        console.error('Error loading jobs:', error);
    }
}

// Load Videos
async function loadVideos() {
    try {
        const filter = document.getElementById('filterSelect')?.value || '';

        // Get all videos without pagination to group by folder
        let url = `${API_BASE_URL}/videos?limit=1000&skip=0`;

        if (searchFilter) {
            url += `&searchQuery=${encodeURIComponent(searchFilter)}`;
        }
        if (filter) {
            url += `&type=${filter}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        const videosList = document.getElementById('videosList');

        if (!data.videos || data.videos.length === 0) {
            videosList.innerHTML = '<p class="empty-message">No videos found</p>';
            return;
        }

        // Group videos by folder
        const groupedVideos = {};
        data.videos.forEach(video => {
            const folder = video.folder || 'imported';
            if (!groupedVideos[folder]) {
                groupedVideos[folder] = [];
            }
            groupedVideos[folder].push(video);
        });

        // Build HTML with folder sections
        let html = '';

        // Sort folders: imported last
        const sortedFolders = Object.keys(groupedVideos).sort((a, b) => {
            if (a === 'imported') return 1;
            if (b === 'imported') return -1;
            return a.localeCompare(b);
        });

        sortedFolders.forEach(folder => {
            const videos = groupedVideos[folder];
            const displayName = folder === 'imported' ? '📥 Imported' : `🔍 ${folder.replace(/_/g, ' ')}`;

            html += `
                <div class="folder-section">
                    <button id="toggle-${folder}" class="folder-toggle" onclick="toggleFolder('${folder}')">
                        ▼ ${displayName} (${videos.length})
                    </button>
                    <div id="folder-${folder}" class="folder-videos">
            `;

            // Add videos for this folder
            videos.forEach(video => {
                const getGradient = (str) => {
                    let hash = 0;
                    for (let i = 0; i < str.length; i++) {
                        hash = str.charCodeAt(i) + ((hash << 5) - hash);
                    }
                    const colors = [
                        'linear-gradient(135deg, #FF6B6B 0%, #C92A2A 100%)',
                        'linear-gradient(135deg, #4ECDC4 0%, #44A08D 100%)',
                        'linear-gradient(135deg, #FFE66D 0%, #FF6B35 100%)',
                        'linear-gradient(135deg, #95E1D3 0%, #38A3A5 100%)',
                        'linear-gradient(135deg, #C44569 0%, #5F0F40 100%)',
                        'linear-gradient(135deg, #667EEA 0%, #764BA2 100%)',
                        'linear-gradient(135deg, #F093FB 0%, #F5576C 100%)',
                        'linear-gradient(135deg, #4FACFE 0%, #00F2FE 100%)',
                    ];
                    return colors[Math.abs(hash) % colors.length];
                };

                let thumbnail = '';
                if (video.thumbnail && video.thumbnail.trim() !== '') {
                    thumbnail = `<img src="${video.thumbnail}" alt="${escapeHtml(video.title)}" style="width:100%;height:100%;object-fit:cover;" crossorigin="anonymous" loading="lazy" onerror="this.style.display='none'; this.parentElement.style.background='${getGradient(video.title)}'; this.parentElement.style.display='flex'; this.parentElement.style.alignItems='center'; this.parentElement.style.justifyContent='center';">`;
                } else {
                    thumbnail = `<div style="width: 100%; height: 100%; background: ${getGradient(video.title)}; display: flex; align-items: center; justify-content: center; font-size: 3.5rem; text-shadow: 0 2px 4px rgba(0,0,0,0.3);">▶</div>`;
                }

                html += `
                    <div class="video-card" onclick="playVideo('${escapeHtml(video.title)}', '${escapeHtml(video.channel?.name || video.searchQuery || 'Unknown')}', '${video.downloadPath ? encodeURIComponent(video.downloadPath.split('/').pop()) : ''}')">
                        <div class="video-thumbnail">
                            ${thumbnail}
                            ${video.duration ? `<div class="video-duration">${formatDuration(video.duration)}</div>` : ''}
                        </div>
                        <div class="video-info">
                            <div class="video-title">${escapeHtml(video.title)}</div>
                            <div class="video-channel">${escapeHtml(video.channel?.name || video.searchQuery || 'Unknown')}</div>
                            <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 8px;">
                                👁️ ${formatNumber(video.viewCount)} • 👍 ${formatNumber(video.likes)}
                            </div>
                            <div style="margin-top: 8px;">
                                <span class="video-source">${video.type === 'channel' ? '📺 Channel' : '🔍 Query'}</span>
                            </div>
                        </div>
                    </div>
                `;
            });

            html += `
                    </div>
                </div>
            `;
        });

        videosList.innerHTML = html;

    } catch (error) {
        console.error('Error loading videos:', error);
        document.getElementById('videosList').innerHTML = '<p class="empty-message">Error loading videos</p>';
    }
}

// Video Player Functions
function playVideo(title, channel, filename) {
    if (!filename) {
        showToast('❌ Cannot play this video');
        return;
    }

    const modal = document.getElementById('playerModal');
    const player = document.getElementById('videoPlayer');
    const titleEl = document.getElementById('playerTitle');
    const channelEl = document.getElementById('playerChannel');

    titleEl.textContent = title;
    channelEl.textContent = channel;
    player.src = `/api/videos/play/${filename}`;

    modal.classList.remove('hidden');
    player.play().catch(e => {
        console.error('Error playing video:', e);
        showToast('❌ Error playing video');
    });
}

function closePlayer() {
    const modal = document.getElementById('playerModal');
    const player = document.getElementById('videoPlayer');

    player.pause();
    player.src = '';
    modal.classList.add('hidden');
}

function formatDuration(seconds) {
    if (!seconds) return '0:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Toggle Jobs Sidebar
function toggleJobsSidebar() {
    const sidebar = document.querySelector('.jobs-sidebar');
    sidebar?.classList.toggle('show');
}

// Start Jobs Polling
function startJobsPolling() {
    jobsInterval = setInterval(loadJobs, 3000);
}

// Utility Functions
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function debounce(func, wait) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
    };
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatNumber(num) {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}
