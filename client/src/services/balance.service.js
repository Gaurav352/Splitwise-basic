import api from "./api.js";

export const balanceService = {
  async getGroupBalances(groupId) {
    const { data } = await api.get(`/groups/${groupId}/balances`);
    return data.data;
  },
  async getGroupSuggestions(groupId) {
    const { data } = await api.get(`/groups/${groupId}/settlements/suggestions`);
    return data.data;
  },
  async getMySuggestions() {
    const { data } = await api.get("/balances/me/suggestions");
    return data.data;
  }
};
