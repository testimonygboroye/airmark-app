import mongoose from "mongoose";
import { CameraAssignment } from "../src/models/CameraAssignment.model";
import { Event } from "../src/models/Event.model";
import { LeaveRequest } from "../src/models/LeaveRequest.model";
import { Membership } from "../src/models/Membership.model";
import { Role } from "../src/models/Role.model";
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

    const cameraDelete = jest.spyOn(CameraAssignment, "deleteMany").mockResolvedValue({ deletedCount: 2 } as never);
    const eventDelete = jest.spyOn(Event, "deleteMany").mockResolvedValue({ deletedCount: 1 } as never);
    const roleDelete = jest.spyOn(Role, "deleteMany").mockResolvedValue({ deletedCount: 3 } as never);
    const inviteDelete = jest.spyOn(TeamInvite, "deleteMany").mockResolvedValue({ deletedCount: 2 } as never);
    const membershipDelete = jest.spyOn(Membership, "deleteMany").mockResolvedValue({ deletedCount: 1 } as never);
    const leaveDelete = jest.spyOn(LeaveRequest, "deleteMany").mockResolvedValue({ deletedCount: 0 } as never);
    const teamDelete = jest.spyOn(Team, "deleteOne").mockResolvedValue({ deletedCount: 1 } as never);

    await expect(deleteTeamData(teamId, requesterId)).resolves.toBeUndefined();

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(teamQuery.session).toHaveBeenCalledWith(session);
    expect(teamLock).toHaveBeenCalledWith({ _id: teamId }, { $inc: { membershipRevision: 1 } }, { session, timestamps: false });
    expect(teamLock.mock.invocationCallOrder[0]).toBeLessThan(membershipQuery.session.mock.invocationCallOrder[0]);
    expect(membershipQuery.session).toHaveBeenCalledWith(session);
    expect(cameraDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(eventDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(roleDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(inviteDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(membershipDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(leaveDelete).toHaveBeenCalledWith({ teamId }, { session });
    expect(teamDelete).toHaveBeenCalledWith({ _id: teamId }, { session });
    const operationOrder = [cameraDelete, eventDelete, roleDelete, inviteDelete, membershipDelete, leaveDelete, teamDelete]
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
    jest.spyOn(CameraAssignment, "deleteMany").mockResolvedValue({ deletedCount: 0 } as never);
    jest.spyOn(Event, "deleteMany").mockRejectedValue(new Error("event cleanup failed"));
    const teamDelete = jest.spyOn(Team, "deleteOne");

    await expect(deleteTeamData(teamId, requesterId)).rejects.toThrow("event cleanup failed");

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
