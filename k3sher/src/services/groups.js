import api from './api';

// Busca todos os grupos que o usuário participa
export const getGroups = async () => {
  const response = await api.get('/groups/');
  return response.data;
};

// Cria um novo grupo
export const createGroup = async (groupData) => {
  const response = await api.post('/groups/', groupData);
  return response.data;
};

// Entra em um grupo usando o código de convite
export const joinGroup = async (code) => {
  const response = await api.post('/groups/join/', { code });
  return response.data;
};

// Busca mensagens de um grupo, com paginação.
export const getGroupMessages = async (groupId, page = 1) => {
  const response = await api.get(
    `/groups/${groupId}/messages/`,
    {
      params: { page },
    }
  );

  return response.data;
};

// Envia uma mensagem para o grupo
export const sendGroupMessage = async (groupId, text) => {
  const response = await api.post(`/groups/${groupId}/messages/`, { text });
  return response.data;
};

// Pega os detalhes atualizados do grupo (incluindo membros e se é dono)
export const getGroupDetails = async (groupId) => {
  const response = await api.get(`/groups/${groupId}/`);
  return response.data;
};

export const updateGroupInfo = async (groupId, data) => {
  const response = await api.patch(`/groups/${groupId}/`, data);
  return response.data;
};

export const deleteGroup = async (groupId) => {
  const response = await api.delete(`/groups/${groupId}/`);
  return response.data;
};

export const leaveGroup = async (groupId) => {
  const response = await api.post(`/groups/${groupId}/leave/`);
  return response.data;
};

export const removeGroupMember = async (groupId, userId) => {
  const response = await api.delete(`/groups/${groupId}/members/${userId}/`);
  return response.data;
};
