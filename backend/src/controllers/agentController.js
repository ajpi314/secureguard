import fs from 'fs';
// Actually PUBLIC_BASE_URL was in index.js env vars. 
// I'll assume it's process.env.PUBLIC_BASE_URL

const AGENT_MANIFEST_PATH = process.env.AGENT_MANIFEST_PATH || './data/agent-manifest.json';
const DOWNLOADS_DIR = process.env.DOWNLOADS_DIR || './data/downloads';

const loadAgentManifest = () => {
    try {
        const raw = fs.readFileSync(AGENT_MANIFEST_PATH, 'utf-8');
        const data = JSON.parse(raw);
        return data && typeof data === 'object' ? data : null;
    } catch {
        return null;
    }
};

export const getManifest = (req, res) => {
    const publicUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4000}`;
    const manifest = loadAgentManifest() || {
        version: '1.0.0',
        downloadUrl: `${publicUrl}/downloads/secureguard-agent.zip`,
        sha256: null
    };
    res.json(manifest);
};
