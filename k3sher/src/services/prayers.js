
import api from './api';

// Extrai listas tanto de respostas paginadas quanto não paginadas.
function getList(response) {
  const data = response?.data ?? response;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;

  return [];
}

// ======================================================
// PEDIDOS PESSOAIS
// ======================================================

export const getPrayerRequests = async () => {
  const response = await api.get('/prayers/requests/');
  return response.data;
};

export const createPrayerRequest = async (data) => {
  const response = await api.post('/prayers/requests/', data);
  return response.data;
};

export const updatePrayerRequest = async (id, data) => {
  const response = await api.patch(`/prayers/requests/${id}/`, data);
  return response.data;
};

export const thankPrayerRequest = async (id) => {
  const response = await api.post(`/prayers/requests/${id}/answer/`);
  return response.data;
};

// ======================================================
// COMPARTILHAMENTO
// ======================================================

export const sharePrayerRequest = async (id, isAnonymous = false) => {
  const response = await api.post(
    `/prayers/requests/${id}/share/`,
    {
      is_anonymous: Boolean(isAnonymous),
    }
  );

  return response.data;
};

export const unsharePrayerRequest = async (id) => {
  const response = await api.post(
    `/prayers/requests/${id}/unshare/`
  );

  return response.data;
};

export const getPublicPrayers = async () => {
  const response = await api.get('/prayers/public/');
  return response.data;
};

// ======================================================
// ADOÇÃO E INTERCESSÃO
// ======================================================

export const adoptPrayerRequest = async (id, data = {}) => {
  const response = await api.post(
    `/prayers/public/${id}/adopt/`,
    data
  );

  return response.data;
};

export const getPrayerIntercessions = async () => {
  const response = await api.get('/prayers/intercessions/');
  return response.data;
};

export const completePrayerIntercession = async (id) => {
  const response = await api.post(
    `/prayers/intercessions/${id}/complete/`
  );

  return response.data;
};

export const getPrayerIntercessionHistory = async () => {
  const response = await api.get('/prayers/intercessions/history/');
  return response.data;
};

// ======================================================
// AGRADECIMENTOS E HISTÓRICO DE INTERCESSÕES
// ======================================================

export const getThanksPrayers = async () => {
  const [thanksResponse, intercessionsResponse] = await Promise.all([
    api.get('/prayers/thanks/'),
    api.get('/prayers/intercessions/history/'),
  ]);

  const thanks = getList(thanksResponse).map(item => ({
    ...item,
    record_type: 'thankfulness',
    answered_at: item.answered_at || item.created_at,
  }));

  const intercessions = getList(intercessionsResponse).map(item => ({
    ...item,
    id: `intercession-${item.id}`,
    record_type: 'intercession',
    answered_at: item.completed_at || item.answered_at || item.created_at,
  }));

  return [...thanks, ...intercessions].sort(
    (a, b) =>
      new Date(b.answered_at).getTime() -
      new Date(a.answered_at).getTime()
  );
};
