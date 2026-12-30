const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => request('/api/health'),
  getFarmers: () => request('/api/farmers'),
  registerFarmer: (payload) =>
    request('/api/farmers', { method: 'POST', body: JSON.stringify(payload) }),
  getFarmerProfile: (id) => request(`/api/farmers/${id}`),
  updateFarmer: (id, payload) =>
    request(`/api/farmers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  getOffers: ({ district, quantity = 30, moisture, includeExpired = true } = {}) => {
    const params = new URLSearchParams();
    if (district) params.set('district', district);
    params.set('quantity_quintals', String(quantity));
    if (moisture !== undefined && moisture !== null && moisture !== '') {
      params.set('moisture_pct', String(moisture));
    }
    params.set('include_expired', String(includeExpired));
    return request(`/api/offers?${params.toString()}`);
  },
  createOffer: (payload) =>
    request('/api/offers', { method: 'POST', body: JSON.stringify(payload) }),
  updateOffer: (id, payload) =>
    request(`/api/offers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteOffer: (id) => request(`/api/offers/${id}`, { method: 'DELETE' }),

  calculate: (payload) =>
    request('/api/calculate', { method: 'POST', body: JSON.stringify(payload) }),

  getMarketPrices: (district) => {
    const q = district ? `?district=${encodeURIComponent(district)}` : '';
    return request(`/api/market-prices${q}`);
  },
  addMarketPrice: (payload) =>
    request('/api/market-prices', { method: 'POST', body: JSON.stringify(payload) }),
  updateMsp: (id, payload) =>
    request(`/api/msp/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  getCentres: (district) => {
    const q = district ? `?district=${encodeURIComponent(district)}` : '';
    return request(`/api/centres${q}`);
  },
  updateCentre: (id, payload) =>
    request(`/api/centres/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getRules: (q) => request(`/api/rules${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  askAssistant: (payload) =>
    request('/api/assistant/query', { method: 'POST', body: JSON.stringify(payload) }),
  getRecommendations: () => request('/api/recommendations'),
  getQueries: () => request('/api/queries'),

  getVoiceStatus: () => request('/api/voice/status'),
  synthesizeTTS: (text, language = 'te') =>
    request('/api/voice/tts', {
      method: 'POST',
      body: JSON.stringify({ text, language }),
    }),

  adminOverview: () => request('/api/admin/overview'),
  resetDemoData: () => request('/api/admin/reset-demo', { method: 'POST' }),
};
