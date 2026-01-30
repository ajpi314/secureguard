const safeParseJson = (value: string | null, fallback: any) => {
    if (!value) return fallback;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
};

const RAW_API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '';
const IS_DEV = Boolean((import.meta as any).env?.DEV);
const API_BASE_URL = IS_DEV && (!RAW_API_BASE_URL || RAW_API_BASE_URL === 'http://localhost:4000')
    ? ''
    : (RAW_API_BASE_URL || 'http://localhost:4000');
const API_KEY = (import.meta as any).env?.VITE_API_KEY || '';
export const USE_MOCKS = (import.meta as any).env?.VITE_USE_MOCKS === 'true';
export const getUseMocks = () => USE_MOCKS;
const AUTH_TOKEN_STORAGE_KEY = 'auth_token';
let memoryAuthToken: string | null = null;

export const setMemoryAuthToken = (token: string | null) => {
    memoryAuthToken = token;
};
export const setAuthToken = setMemoryAuthToken;

export const getStoredAuthToken = () => {
    if (memoryAuthToken) return memoryAuthToken;
    if (typeof window === 'undefined') return null;
    // App.tsx stores it as a raw string 'auth_token', not a JSON object
    // and using a different key 'sg-auth-token' was the bug.
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
};

const apiRequest = async (path: string, options: RequestInit = {}, requiresKey = false) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options.headers) {
        Object.assign(headers, options.headers as Record<string, string>);
    }
    const token = getStoredAuthToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    if (requiresKey && API_KEY) {
        headers['x-api-key'] = API_KEY;
    }
    const requestInit: RequestInit = { ...options, headers };
    if (!('cache' in requestInit)) {
        requestInit.cache = 'no-store';
    }
    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, requestInit);
    } catch (err) {
        const networkError = new Error('network_error');
        (networkError as any).status = 0;
        throw networkError;
    }
    if (!response.ok) {
        const text = await response.text();
        const error = new Error(text || `HTTP ${response.status}`);
        (error as any).status = response.status;
        throw error;
    }
    return response.json();
};

export const apiGet = (path: string) => apiRequest(path);
export const apiPost = (path: string, body: any, requiresKey = false) =>
    apiRequest(path, { method: 'POST', body: JSON.stringify(body) }, requiresKey);
export const apiPut = (path: string, body: any) =>
    apiRequest(path, { method: 'PUT', body: JSON.stringify(body) });
export const apiDelete = (path: string) => apiRequest(path, { method: 'DELETE' });
