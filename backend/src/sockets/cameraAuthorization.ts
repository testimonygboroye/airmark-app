import { Membership } from "../models/Membership.model";

export async function hasActiveTeamMembership(userId: string, teamId: string): Promise<boolean> {
  if (!userId || !teamId) return false;
  const membership = await Membership.findOne({ userId, teamId, status: "active" })
    .select("_id")
    .lean();
  return Boolean(membership);
}
