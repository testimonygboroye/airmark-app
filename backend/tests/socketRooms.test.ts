import { beforeAll, describe, expect, it, jest } from "@jest/globals";

const mockServer = {
  use: jest.fn(),
  on: jest.fn(),
  to: jest.fn().mockReturnValue({ emit: jest.fn() }),
  in: jest.fn().mockReturnValue({
    fetchSockets: jest.fn().mockResolvedValue([]),
  }),
};

jest.doMock("socket.io", () => ({
  Server: jest.fn().mockImplementation(() => mockServer),
}));

const eventId = "64a000000000000000000001";
const teamId = "64a000000000000000000002";
let initializeSocketServer: typeof import("../src/sockets/index").initializeSocketServer;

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

  ({ initializeSocketServer } = await import("../src/sockets/index"));
});

describe("public socket room isolation", () => {
  it("joins only the event-specific public room, never the private team room", async () => {
    const publicUserId = "public-viewer-test";
    const handlers = new Map<string, (payload?: unknown) => unknown>();
    const publicSocket = {
      data: {
        userId: publicUserId,
        isPublic: true,
        publicTeamId: teamId,
        publicEventId: eventId,
      },
      join: jest.fn(),
      emit: jest.fn(),
      on: jest.fn((name: string, handler: (payload?: unknown) => unknown) => {
        handlers.set(name, handler);
      }),
    };

    initializeSocketServer({} as never);
    const connection = mockServer.on.mock.calls.find(
      (call: unknown[]) => call[0] === "connection",
    ) as unknown as [string, (socket: typeof publicSocket) => Promise<void>];

    await connection[1](publicSocket);

    expect(publicSocket.join).toHaveBeenCalledWith(`user:${publicUserId}`);
    expect(publicSocket.join).toHaveBeenCalledWith(`public-event:${eventId}`);
    expect(publicSocket.join).not.toHaveBeenCalledWith(`team:${teamId}`);
    expect(publicSocket.emit).toHaveBeenCalledWith("connection:ready", {
      teams: [],
      publicEventId: eventId,
    });
  });

  it("does not let a public socket emit authenticated camera-ready or camera-stopped broadcasts", async () => {
    const handlers = new Map<string, (payload?: unknown) => unknown>();
    const publicSocket = {
      data: {
        userId: "public-viewer-test",
        isPublic: true,
        publicTeamId: teamId,
        publicEventId: eventId,
      },
      join: jest.fn(),
      emit: jest.fn(),
      on: jest.fn((name: string, handler: (payload?: unknown) => unknown) => {
        handlers.set(name, handler);
      }),
    };

    initializeSocketServer({} as never);
    const connection = mockServer.on.mock.calls.find(
      (call: unknown[]) => call[0] === "connection",
    ) as unknown as [string, (socket: typeof publicSocket) => Promise<void>];
    await connection[1](publicSocket);

    await handlers.get("webrtc:camera-ready")?.({ eventId, teamId });
    await handlers.get("webrtc:camera-stopped")?.({ eventId, teamId });

    expect(mockServer.to).not.toHaveBeenCalled();
  });
});
