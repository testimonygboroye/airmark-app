import { afterEach, beforeAll, describe, expect, it, jest } from "@jest/globals";
import { Socket } from "socket.io";
import { Event } from "../src/models/Event.model";
import { Membership } from "../src/models/Membership.model";
import { hasActiveTeamMembership, canRelayAuthenticatedCameraSignal, getAuthorizedOperatorEventTeamId, isPublicSocketBoundToEvent, canBroadcastCameraStateToPublic } from "../src/sockets/cameraAuthorization";
import { CameraAssignment } from "../src/models/CameraAssignment.model";

const eventId = "64a000000000000000000001";
const teamId = "64a000000000000000000002";
let socketAuthMiddleware: typeof import("../src/sockets/auth.socket").socketAuthMiddleware;

beforeAll(async () => {
  process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/airmark_ci";
  process.env.JWT_ACCESS_SECRET ||= "ci-access-secret-not-for-production";
  process.env.JWT_REFRESH_SECRET ||= "ci-refresh-secret-not-for-production";
  process.env.COOKIE_SECRET ||= "ci-cookie-secret-not-for-production";
  process.env.BREVO_API_KEY ||= "ci-brevo-key-not-for-production";
  process.env.BREVO_SENDER_EMAIL ||= "ci@example.invalid";
  process.env.OBS_BRIDGE_SECRET ||= "ci-obs-secret-not-for-production";
  process.env.VAPID_PUBLIC_KEY ||= "ci-vapid-public-not-for-production";
  process.env.VAPID_PRIVATE_KEY ||= "ci-vapid-private-not-for-production";

  ({ socketAuthMiddleware } = await import("../src/sockets/auth.socket"));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("public share socket authentication", () => {
  it("binds a public socket to the event and team represented by its share token", async () => {
    jest.spyOn(Event, "findOne").mockImplementation(() => Promise.resolve({
      _id: { toString: () => eventId },
      teamId: { toString: () => teamId },
    }) as any);

    const socket = {
      handshake: { auth: { publicShareToken: "event-share-token" } },
      data: {},
    } as unknown as Socket;
    const next = jest.fn();

    await socketAuthMiddleware(socket, next);

    expect(Event.findOne).toHaveBeenCalledWith({ publicShareToken: "event-share-token" });
    expect(socket.data).toMatchObject({
      isPublic: true,
      publicTeamId: teamId,
      publicEventId: eventId,
    });
    expect(socket.data.userId).toMatch(/^public-/);
    expect(next).toHaveBeenCalledWith();
  });

  it("fails closed with a generic error when public share lookup is unavailable", async () => {
    jest.spyOn(Event, "findOne").mockImplementation(() => Promise.reject(new Error("database unavailable")) as any);

    const socket = {
      handshake: { auth: { publicShareToken: "event-share-token" } },
      data: {},
    } as unknown as Socket;
    const next = jest.fn();

    await socketAuthMiddleware(socket, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      message: "Public share authorization unavailable",
    }));
    expect(next.mock.calls[0][0].message).not.toContain("database unavailable");
    expect(socket.data.userId).toBeUndefined();
  });

  it("rejects an unknown public share token", async () => {
    jest.spyOn(Event, "findOne").mockImplementation(() => Promise.resolve(null) as any);

    const socket = {
      handshake: { auth: { publicShareToken: "invalid-share-token" } },
      data: {},
    } as unknown as Socket;
    const next = jest.fn();

    await socketAuthMiddleware(socket, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      message: "Invalid public share link",
    }));
  });
});


describe("camera signaling membership authorization", () => {
  it("requires an active membership for the assigned team", async () => {
    const query = { select: jest.fn().mockReturnThis(), lean: jest.fn<() => Promise<{ _id: string } | null>>().mockResolvedValue({ _id: "membership" }) };
    jest.spyOn(Membership, "findOne").mockReturnValue(query as any);

    await expect(hasActiveTeamMembership(eventId, teamId)).resolves.toBe(true);
    expect(Membership.findOne).toHaveBeenCalledWith({ userId: eventId, teamId, status: "active" });
    expect(query.select).toHaveBeenCalledWith("_id");
  });

  it("rejects a missing or revoked membership", async () => {
    const query = { select: jest.fn().mockReturnThis(), lean: jest.fn<() => Promise<{ _id: string } | null>>().mockResolvedValue(null) };
    jest.spyOn(Membership, "findOne").mockReturnValue(query as any);

    await expect(hasActiveTeamMembership(eventId, teamId)).resolves.toBe(false);
    await expect(hasActiveTeamMembership("", teamId)).resolves.toBe(false);
    expect(Membership.findOne).toHaveBeenCalledTimes(1);
  });
});


describe("event-scoped WebRTC signaling authorization", () => {
  const senderUserId = "64a000000000000000000010";
  const targetUserId = "64a000000000000000000011";
  const liveEvent = { teamId: { toString: () => teamId } };

  function query(value: unknown) {
    return {
      select: jest.fn().mockReturnThis(),
      lean: jest.fn<() => Promise<unknown>>().mockResolvedValue(value),
    };
  }

  it("allows a director offer only to an active member assigned as the live operator", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockReturnValue(query({ _id: "membership" }) as any);
    const assignment = jest.spyOn(CameraAssignment, "findOne").mockReturnValue(query({ _id: "assignment" }) as any);

    await expect(canRelayAuthenticatedCameraSignal(senderUserId, targetUserId, eventId, "offer")).resolves.toBe(true);
    expect((assignment as any).mock.calls[0][0]).toEqual({
      eventId,
      teamId,
      operatorUserId: targetUserId,
      isLive: true,
    });
  });

  it("rejects signals when the event is not live", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(null) as any);
    const membership = jest.spyOn(Membership, "findOne");

    await expect(canRelayAuthenticatedCameraSignal(senderUserId, targetUserId, eventId, "offer")).resolves.toBe(false);
    expect(membership).not.toHaveBeenCalled();
  });

  it("rejects signals when either participant is no longer an active team member", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockImplementation((filter: any) =>
      query(filter.userId === targetUserId ? null : { _id: "membership" }) as any
    );
    const assignment = jest.spyOn(CameraAssignment, "findOne");

    await expect(canRelayAuthenticatedCameraSignal(senderUserId, targetUserId, eventId, "offer")).resolves.toBe(false);
    expect(assignment).not.toHaveBeenCalled();
  });

  it("requires the sender to be the assigned operator when answering", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockReturnValue(query({ _id: "membership" }) as any);
    const assignment = jest.spyOn(CameraAssignment, "findOne").mockReturnValue(query({ _id: "assignment" }) as any);

    await expect(canRelayAuthenticatedCameraSignal(senderUserId, targetUserId, eventId, "answer")).resolves.toBe(true);
    expect((assignment as any).mock.calls[0][0]).toEqual({
      eventId,
      teamId,
      operatorUserId: senderUserId,
      isLive: true,
    });
  });

  it("requires one participant to be the live assigned operator for ICE relay", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockReturnValue(query({ _id: "membership" }) as any);
    const assignment = jest.spyOn(CameraAssignment, "findOne").mockReturnValue(query({ _id: "assignment" }) as any);

    await expect(canRelayAuthenticatedCameraSignal(senderUserId, targetUserId, eventId, "ice")).resolves.toBe(true);
    expect((assignment as any).mock.calls[0][0]).toEqual({
      eventId,
      teamId,
      operatorUserId: { $in: [senderUserId, targetUserId] },
      isLive: true,
    });
  });

  it("only authorizes a public-viewer response from a live assigned operator", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockReturnValue(query({ _id: "membership" }) as any);
    jest.spyOn(CameraAssignment, "findOne").mockReturnValue(query({ _id: "assignment" }) as any);

    await expect(getAuthorizedOperatorEventTeamId(senderUserId, eventId)).resolves.toBe(teamId);
  });

  it("rejects a public-viewer response after operator membership is revoked", async () => {
    jest.spyOn(Event, "findOne").mockReturnValue(query(liveEvent) as any);
    jest.spyOn(Membership, "findOne").mockReturnValue(query(null) as any);
    jest.spyOn(CameraAssignment, "findOne").mockReturnValue(query({ _id: "assignment" }) as any);

    await expect(getAuthorizedOperatorEventTeamId(senderUserId, eventId)).resolves.toBeNull();
  });
});


describe("public socket event binding", () => {
  it("accepts only a public socket bound to the exact event and team", () => {
    expect(isPublicSocketBoundToEvent({
      isPublic: true,
      publicEventId: eventId,
      publicTeamId: teamId,
    }, eventId, teamId)).toBe(true);
  });

  it("rejects a socket bound to a different event or team", () => {
    const scope = { isPublic: true, publicEventId: eventId, publicTeamId: teamId };
    expect(isPublicSocketBoundToEvent(scope, "64a000000000000000000003", teamId)).toBe(false);
    expect(isPublicSocketBoundToEvent(scope, eventId, "64a000000000000000000004")).toBe(false);
  });

  it("rejects authenticated sockets even when event and team IDs match", () => {
    expect(isPublicSocketBoundToEvent({
      isPublic: false,
      publicEventId: eventId,
      publicTeamId: teamId,
    }, eventId, teamId)).toBe(false);
  });
});

describe("public camera state visibility", () => {
  it("allows public camera state only for a live event and live assignment", () => {
    expect(canBroadcastCameraStateToPublic({ status: "live" }, { isLive: true })).toBe(true);
  });

  it("hides camera state from public viewers for scheduled or ended events", () => {
    expect(canBroadcastCameraStateToPublic({ status: "scheduled" }, { isLive: true })).toBe(false);
    expect(canBroadcastCameraStateToPublic({ status: "ended" }, { isLive: true })).toBe(false);
  });

  it("hides camera state when the operator assignment is no longer live", () => {
    expect(canBroadcastCameraStateToPublic({ status: "live" }, { isLive: false })).toBe(false);
    expect(canBroadcastCameraStateToPublic({ status: "live" }, null)).toBe(false);
  });
});
