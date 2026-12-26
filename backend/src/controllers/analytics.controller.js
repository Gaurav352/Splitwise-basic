import { getGroupAnalytics } from "../services/analytics.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getGroupDashboardAnalytics = asyncHandler(async (req, res) => {
  const analytics = await getGroupAnalytics(req.group._id, req.user._id);

  res.status(200).json({
    success: true,
    data: analytics
  });
});
