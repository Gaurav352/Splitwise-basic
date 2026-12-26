import api from "./api.js";

export const analyticsService = {
  async getGroupAnalytics(groupId) {
    const { data } = await api.get(`/groups/${groupId}/analytics`);
    return data.data;
  }
};
