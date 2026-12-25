import mongoose from "mongoose";
import { CameraAssignment } from "../models/CameraAssignment.model";
import { ChecklistCompletion } from "../models/ChecklistCompletion.model";
import { ChecklistTemplate } from "../models/ChecklistTemplate.model";
import { DirectStreamConfig } from "../models/DirectStreamConfig.model";
import { EquipmentStatus } from "../models/EquipmentStatus.model";
import { Event } from "../models/Event.model";
import { HighlightMarker } from "../models/HighlightMarker.model";
import { LeaveRequest } from "../models/LeaveRequest.model";
import { Membership } from "../models/Membership.model";
import { Notification } from "../models/Notification.model";
import { ObsConnection } from "../models/ObsConnection.model";
import { Role } from "../models/Role.model";
import { RunOfShowSegment } from "../models/RunOfShowSegment.model";
import { ScheduleAssignment } from "../models/ScheduleAssignment.model";
import { Signal } from "../models/Signal.model";
import { TalkbackMessage } from "../models/TalkbackMessage.model";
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

      // Remove every team-scoped record before deleting the owning team.
      // MongoDB does not support parallel operations within a transaction.
      await ChecklistCompletion.deleteMany({ teamId }, { session });
      await ChecklistTemplate.deleteMany({ teamId }, { session });
      await DirectStreamConfig.deleteMany({ teamId }, { session });
      await EquipmentStatus.deleteMany({ teamId }, { session });
      await HighlightMarker.deleteMany({ teamId }, { session });
      await Notification.deleteMany({ teamId }, { session });
      await ObsConnection.deleteMany({ teamId }, { session });
      await RunOfShowSegment.deleteMany({ teamId }, { session });
      await ScheduleAssignment.deleteMany({ teamId }, { session });
      await Signal.deleteMany({ teamId }, { session });
      await TalkbackMessage.deleteMany({ teamId }, { session });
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
