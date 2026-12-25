import mongoose from "mongoose";
import { CameraAssignment } from "../src/models/CameraAssignment.model";
import { ChecklistCompletion } from "../src/models/ChecklistCompletion.model";
import { ChecklistTemplate } from "../src/models/ChecklistTemplate.model";
import { DirectStreamConfig } from "../src/models/DirectStreamConfig.model";
import { EquipmentStatus } from "../src/models/EquipmentStatus.model";
import { Event } from "../src/models/Event.model";
import { HighlightMarker } from "../src/models/HighlightMarker.model";
import { LeaveRequest } from "../src/models/LeaveRequest.model";
import { Membership } from "../src/models/Membership.model";
import { Notification } from "../src/models/Notification.model";
import { ObsConnection } from "../src/models/ObsConnection.model";
import { Role } from "../src/models/Role.model";
import { RunOfShowSegment } from "../src/models/RunOfShowSegment.model";
import { ScheduleAssignment } from "../src/models/ScheduleAssignment.model";
import { Signal } from "../src/models/Signal.model";
import { TalkbackMessage } from "../src/models/TalkbackMessage.model";
import { Team } from "../src/models/Team.model";
import { TeamInvite } from "../src/models/TeamInvite.model";
import { deleteTeamData } from "../src/services/teamDeletion.service";

const teamId = "64a000000000000000000001";
const requesterId = "64a000000000000000000002";

function makeSession() {
  return {
    withTransaction: jest.fn(async (callback: () => Promise<unknown>) => callback()),
    endSession: jest.fn(async () => undefined),
  };
}

function mockTeamAndMembershipQueries(otherMembers = 0) {
  const teamQuery = { session: jest.fn().mockResolvedValue({ _id: teamId }) };
  const membershipQuery = { session: jest.fn().mockResolvedValue(otherMembers) };
  const teamLock = jest.spyOn(Team, "updateOne").mockResolvedValue({ matchedCount: 1 } as never);
  jest.spyOn(Team, "findById").mockReturnValue(teamQuery as never);
  jest.spyOn(Membership, "countDocuments").mockReturnValue(membershipQuery as never);
  return { teamQuery, membershipQuery, teamLock };
}

describe("deleteTeamData", () => {
  afterEach(() => jest.restoreAllMocks());

  it("deletes all team-owned records sequentially in one transaction", async () => {
    const session = makeSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    const { teamQuery, membershipQuery, teamLock } = mockTeamAndMembershipQueries();

    const cleanupOperations: jest.SpyInstance[] = [
      jest.spyOn(ChecklistCompletion, "deleteMany"),
      jest.spyOn(ChecklistTemplate, "deleteMany"),
      jest.spyOn(DirectStreamConfig, "deleteMany"),
      jest.spyOn(EquipmentStatus, "deleteMany"),
      jest.spyOn(HighlightMarker, "deleteMany"),
      jest.spyOn(Notification, "deleteMany"),
      jest.spyOn(ObsConnection, "deleteMany"),
      jest.spyOn(RunOfShowSegment, "deleteMany"),
      jest.spyOn(ScheduleAssignment, "deleteMany"),
      jest.spyOn(Signal, "deleteMany"),
      jest.spyOn(TalkbackMessage, "deleteMany"),
      jest.spyOn(CameraAssignment, "deleteMany"),
      jest.spyOn(Event, "deleteMany"),
      jest.spyOn(Role, "deleteMany"),
      jest.spyOn(TeamInvite, "deleteMany"),
      jest.spyOn(Membership, "deleteMany"),
      jest.spyOn(LeaveRequest, "deleteMany"),
    ];
    cleanupOperations.forEach((operation) => operation.mockResolvedValue({ deletedCount: 1 } as never));
    const teamDelete = jest.spyOn(Team, "deleteOne").mockResolvedValue({ deletedCount: 1 } as never);

    await expect(deleteTeamData(teamId, requesterId)).resolves.toBeUndefined();

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(teamQuery.session).toHaveBeenCalledWith(session);
    expect(teamLock).toHaveBeenCalledWith(
      { _id: teamId },
      { $inc: { membershipRevision: 1 } },
      { session, timestamps: false },
    );
    expect(teamLock.mock.invocationCallOrder[0]).toBeLessThan(membershipQuery.session.mock.invocationCallOrder[0]);
    expect(membershipQuery.session).toHaveBeenCalledWith(session);
    for (const operation of cleanupOperations) {
      expect(operation).toHaveBeenCalledWith({ teamId }, { session });
    }
    expect(teamDelete).toHaveBeenCalledWith({ _id: teamId }, { session });
    const operationOrder = [...cleanupOperations, teamDelete]
      .map((operation) => operation.mock.invocationCallOrder[0]);
    expect(operationOrder).toEqual([...operationOrder].sort((left, right) => left - right));
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it("refuses deletion if another active member is present in the transaction", async () => {
    const session = makeSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    mockTeamAndMembershipQueries(1);
    const cameraDelete = jest.spyOn(CameraAssignment, "deleteMany");
    const teamDelete = jest.spyOn(Team, "deleteOne");

    await expect(deleteTeamData(teamId, requesterId)).rejects.toThrow(
      "Remove all other members from this team before deleting it",
    );

    expect(cameraDelete).not.toHaveBeenCalled();
    expect(teamDelete).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it("does not delete the team when a related-record cleanup fails", async () => {
    const session = makeSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    mockTeamAndMembershipQueries();
    jest.spyOn(ChecklistCompletion, "deleteMany").mockRejectedValue(new Error("checklist cleanup failed"));
    const teamDelete = jest.spyOn(Team, "deleteOne");

    await expect(deleteTeamData(teamId, requesterId)).rejects.toThrow("checklist cleanup failed");

    expect(teamDelete).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });


  it("fails closed when the team lifecycle guard cannot match the team", async () => {
    const session = makeSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    const teamQuery = { session: jest.fn().mockResolvedValue({ _id: teamId }) };
    jest.spyOn(Team, "findById").mockReturnValue(teamQuery as never);
    jest.spyOn(Team, "updateOne").mockResolvedValue({ matchedCount: 0 } as never);
    const memberCount = jest.spyOn(Membership, "countDocuments");

    await expect(deleteTeamData(teamId, requesterId)).rejects.toThrow("Team not found");

    expect(memberCount).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it("fails closed when the team no longer exists", async () => {
    const session = makeSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    const teamQuery = { session: jest.fn().mockResolvedValue(null) };
    jest.spyOn(Team, "findById").mockReturnValue(teamQuery as never);
    const memberCount = jest.spyOn(Membership, "countDocuments");

    await expect(deleteTeamData(teamId, requesterId)).rejects.toThrow("Team not found");

    expect(memberCount).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
