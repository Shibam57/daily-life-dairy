import api from '../../services/api.js';
export async function fetchSearchResults(query, { page = 1, limit = 20, signal } = {}) {
  const path = query.trim() ? '/api/v1/notes/search-notes' : '/api/v1/notes/get-notes';
  const params = { page, limit, sortBy: 'isPinned', sortType: 'desc', ...(query.trim() ? { query: query.trim() } : {}) };
  return (await api.get(path, { params, signal })).data.data;
}
