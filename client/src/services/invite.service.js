import api from "./api.js";

export const inviteService = {
  async sendInvite(groupId, email) {
    const { data } = await api.post(`/groups/${groupId}/invites`, { email });
    return data;
  },
  async getGroupInvites(groupId) {
    const { data } = await api.get(`/groups/${groupId}/invites`);
    return data.data.invites;
  },
  async cancelInvite(groupId, inviteId) {
    const { data } = await api.delete(`/groups/${groupId}/invites/${inviteId}`);
    return data;
  },
  async getMyInvites() {
    const { data } = await api.get("/invites/me");
    return data.data.invites;
  },
  async acceptInvite(inviteId) {
    const { data } = await api.post(`/invites/${inviteId}/accept`);
    return data;
  },
  async declineInvite(inviteId) {
    const { data } = await api.post(`/invites/${inviteId}/decline`);
    return data;
  }
};
