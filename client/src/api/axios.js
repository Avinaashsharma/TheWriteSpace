import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'writespace_token';
export const VISITOR_ID_STORAGE_KEY = 'writespace_visitor_id';
export const UNAUTHORIZED_EVENT = 'writespace:unauthorized';

const generateVisitorId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
};

export const getVisitorId = () => {
  if (typeof localStorage === 'undefined') return '';
  let visitorId = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
  if (!visitorId) {
    visitorId = generateVisitorId();
    localStorage.setItem(VISITOR_ID_STORAGE_KEY, visitorId);
  }
  return visitorId;
};

const rawBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
  .trim()
  .replace(/\/+$/, '');

const api = axios.create({
  baseURL: rawBaseUrl.endsWith('/api') ? rawBaseUrl : `${rawBaseUrl}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const visitorId = getVisitorId();
  if (visitorId) {
    config.headers['X-Visitor-Id'] = visitorId;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const hadAuthHeader = Boolean(error?.config?.headers?.Authorization);
    const requestUrl = error?.config?.url || '';
    if (status === 401 && hadAuthHeader && !requestUrl.includes('/auth/login') && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  }
);

export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || error?.message || fallback;

export const isValidHttpUrl = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed) || !/^https?:\/\/[^/]/i.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
};

const MAX_AVATAR_DATA_URL_LENGTH = 200_000;
const AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export const isValidAvatarUrl = (value) => {
  if (isValidHttpUrl(value)) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH && AVATAR_DATA_URL_REGEX.test(trimmed);
};

export default api;
