import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { Socket } from "socket.io";
import { Event } from "../src/models/Event.model";
import { socketAuthMiddleware } from "../src/sockets/auth.socket";

const eventId = "64a000000000000000000001";
const teamId = "64a000000000000000000002";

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
