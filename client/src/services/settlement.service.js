import api from "./api.js";

export const settlementService = {
  async getByGroup(groupId) {
    const { data } = await api.get(`/groups/${groupId}/settlements`);
    return data.data.settlements;
  },
  async create(groupId, payload) {
    const { data } = await api.post(`/groups/${groupId}/settlements`, payload);
    return data.data;
  }
};
