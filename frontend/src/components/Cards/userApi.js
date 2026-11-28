import api from '../../services/api.js';
export async function getCurrentUser(options = {}) { return (await api.get('/api/v1/users/profile', options)).data.data; }
