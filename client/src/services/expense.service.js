import api from "./api.js";

export const expenseService = {
  async getByGroup(groupId, params = {}) {
    const { data } = await api.get(`/groups/${groupId}/expenses`, { params });
    return data.data.expenses;
  },
  async create(groupId, payload) {
    const { data } = await api.post(`/groups/${groupId}/expenses`, payload);
    return data.data.expense;
  },
  async update(groupId, expenseId, payload) {
    const { data } = await api.patch(`/groups/${groupId}/expenses/${expenseId}`, payload);
    return data.data.expense;
  },
  async remove(groupId, expenseId) {
    const { data } = await api.delete(`/groups/${groupId}/expenses/${expenseId}`);
    return data;
  }
};
