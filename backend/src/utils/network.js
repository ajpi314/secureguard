export const isIpAddress = (value) => {
    if (!value) return false;
    // Simple regex for IPv4, can be improved
    return /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(value);
};

export const normalizeDestination = (value) => {
    if (!value) return null;
    let text = `${value}`.trim().toLowerCase();
    // Remove protocol if present
    text = text.replace(/^https?:\/\//, '');
    // Remove path
    text = text.split('/')[0];
    // Remove port
    text = text.split(':')[0];
    return text || null;
};

export const classifyDestination = (destination) => {
    if (!destination) return 'unknown';
    if (isIpAddress(destination)) return 'ip_address';
    // Simple heuristic
    if (destination.includes('google') || destination.includes('k8s') || destination.includes('aws')) return 'cloud';
    if (destination.includes('facebook') || destination.includes('twitter') || destination.includes('instagram') || destination.includes('tiktok') || destination.includes('linkedin')) return 'social';
    if (destination.includes('youtube') || destination.includes('netflix') || destination.includes('twitch') || destination.includes('vimeo') || destination.includes('spotify')) return 'streaming';
    if (destination.includes('discord') || destination.includes('steam') || destination.includes('telegram') || destination.includes('whatsapp')) return 'messaging_gaming';
    return 'unknown';
};

export const CLOUD_DOMAINS = [
    { match: 'google', name: 'Google Workspace' },
    { match: 'dropbox', name: 'Dropbox' },
    { match: 'onedrive', name: 'OneDrive' },
    { match: 'box.com', name: 'Box' },
    { match: 'slack', name: 'Slack' },
    { match: 'zoom', name: 'Zoom' },
    { match: 'teams', name: 'Microsoft Teams' },
    { match: 'aws', name: 'AWS' },
    { match: 'azure', name: 'Azure' }
];
