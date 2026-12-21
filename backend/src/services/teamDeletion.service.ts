import mongoose from "mongoose";
import { CameraAssignment } from "../models/CameraAssignment.model";
import { Event } from "../models/Event.model";
import { LeaveRequest } from "../models/LeaveRequest.model";
import { Membership } from "../models/Membership.model";
import { Role } from "../models/Role.model";
import { Team } from "../models/Team.model";
import { TeamInvite } from "../models/TeamInvite.model";
import { ApiError } from "../utils/ApiError";
import { touchTeamLifecycle } from "./teamLifecycle.service";

/**
 * Delete a team and its owned records as one database operation.
 *
 * The controller performs the confirmation and permission checks. This
 * transaction repeats the active-member guard against the transaction's
 * snapshot so a failed cleanup cannot leave a partially deleted team.
 */
export async function deleteTeamData(teamId: string, requesterId: string): Promise<void> {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const team = await Team.findById(teamId).session(session);
      if (!team) throw ApiError.notFound("Team not found");
      const locked = await touchTeamLifecycle(teamId, session);
      if (!locked) throw ApiError.notFound("Team not found");

      const otherMembers = await Membership.countDocuments({
        teamId,
        status: "active",
        userId: { $ne: requesterId },
      }).session(session);

      if (otherMembers > 0) {
        throw ApiError.badRequest("Remove all other members from this team before deleting it");
      }

      // MongoDB does not support parallel operations within a transaction.
      await CameraAssignment.deleteMany({ teamId }, { session });
      await Event.deleteMany({ teamId }, { session });
      await Role.deleteMany({ teamId }, { session });
      await TeamInvite.deleteMany({ teamId }, { session });
      await Membership.deleteMany({ teamId }, { session });
      await LeaveRequest.deleteMany({ teamId }, { session });

      const deletion = await Team.deleteOne({ _id: teamId }, { session });
      if (deletion.deletedCount !== 1) {
        throw ApiError.notFound("Team not found");
      }
    });
  } finally {
    await session.endSession();
  }
}
