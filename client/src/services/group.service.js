import api from "./api.js";

export const groupService = {
  async getAll() {
    const { data } = await api.get("/groups");
    return data.data.groups;
  },
  async getById(groupId) {
    const { data } = await api.get(`/groups/${groupId}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post("/groups", payload);
    return data.data.group;
  },
  async addMember(groupId, payload) {
    const { data } = await api.post(`/groups/${groupId}/members`, payload);
    return data.data.group;
  },
  async removeMember(groupId, memberId) {
    const { data } = await api.delete(`/groups/${groupId}/members/${memberId}`);
    return data.data.group;
  }
};
