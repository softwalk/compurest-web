// Lightweight fetch wrapper (axios-compatible interface)
const BASE = '/api';

const request = async (method, url, data) => {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (data) opts.body = JSON.stringify(data);
    const res = await fetch(`${BASE}${url}`, opts);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw { response: { status: res.status, data: json } };
    return { data: json, status: res.status };
};

export default {
    get: (url) => request('GET', url),
    post: (url, data) => request('POST', url, data),
    put: (url, data) => request('PUT', url, data),
    delete: (url) => request('DELETE', url),
};
