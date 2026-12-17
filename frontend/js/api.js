// The only place that fetches data
window.Api = {
  async get(path, params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== "" && value != null) query.set(key, value);
    });
    if (CONFIG.USE_SAMPLE) return SAMPLE_DATA[path];
    const response = await fetch(`${CONFIG.API_BASE}${path}?${query}`);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Request failed");
    return body;
  },
};
