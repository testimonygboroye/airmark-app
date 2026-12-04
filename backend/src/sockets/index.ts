import { Server as HttpServer } from "http";
import { Server as SocketServer } from "socket.io";
import { Types } from "mongoose";
import { env } from "../config/env";
import { socketAuthMiddleware, AuthenticatedSocket } from "./auth.socket";
import { Membership } from "../models/Membership.model";
import { Event } from "../models/Event.model";
import { CameraAssignment } from "../models/CameraAssignment.model";
import { hasActiveTeamMembership } from "./cameraAuthorization";

let io: SocketServer | null = null;

function isObjectId(value: unknown): value is string {
  return typeof value === "string" && Types.ObjectId.isValid(value);
}

export function initializeSocketServer(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, {
    cors: { origin: env.CLIENT_URL, credentials: true },
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  io.use(socketAuthMiddleware);

  io.on("connection", async (socket) => {
    const authedSocket = socket as AuthenticatedSocket;
    const { userId, isPublic, publicTeamId, publicEventId } = authedSocket.data;

    socket.join(`user:${userId}`);

    if (isPublic && publicTeamId && publicEventId) {
      // A public share is event-scoped. Never join the private team room:
      // that room carries internal event, camera, OBS and coordination data.
      socket.join(`public-event:${publicEventId}`);
      socket.emit("connection:ready", { teams: [], publicEventId });
    } else {
      try {
        const memberships = await Membership.find({ userId, status: "active" }).select("teamId");
        memberships.forEach((m) => socket.join(`team:${m.teamId.toString()}`));
        socket.emit("connection:ready", { teams: memberships.map((m) => m.teamId.toString()) });
      } catch (err) {
        console.error("[socket] failed to join team rooms:", err);
      }
    }

    socket.on("webrtc:offer", async (payload: { toUserId: string; sdp?: unknown }) => {
      if (isPublic) {
        const targetUserId = payload?.toUserId;
        if (!publicEventId || !publicTeamId || !isObjectId(targetUserId)) return;
        if (!payload.sdp || typeof payload.sdp !== "object") return;

        const [event, liveAssignment] = await Promise.all([
          Event.findOne({ _id: publicEventId, teamId: publicTeamId, status: "live" }).select("_id").lean(),
          CameraAssignment.findOne({
            eventId: publicEventId,
            teamId: publicTeamId,
            operatorUserId: targetUserId,
            isLive: true,
          }).select("_id").lean(),
          hasActiveTeamMembership(targetUserId, publicTeamId),
          hasActiveTeamMembership(targetUserId, publicTeamId),
        ]);
        if (!event || !liveAssignment || !(await hasActiveTeamMembership(targetUserId, publicTeamId))) return;

        io!.to(`user:${targetUserId}`).emit("webrtc:offer", {
          ...payload,
          fromUserId: userId,
          eventId: publicEventId,
        });
        return;
      }

      if (payload?.toUserId) {
        io!.to(`user:${payload.toUserId}`).emit("webrtc:offer", { ...payload, fromUserId: userId });
      }
    });

    socket.on("webrtc:answer", (payload: { toUserId: string }) => {
      // Public viewers initiate the peer connection; only the assigned
      // authenticated operator may answer them.
      if (isPublic || !payload?.toUserId) return;
      io!.to(`user:${payload.toUserId}`).emit("webrtc:answer", { ...payload, fromUserId: userId });
    });

    socket.on("webrtc:ice-candidate", async (payload: { toUserId: string; candidate?: unknown }) => {
      if (isPublic) {
        const targetUserId = payload?.toUserId;
        if (!publicEventId || !publicTeamId || !isObjectId(targetUserId)) return;
        if (!payload.candidate || typeof payload.candidate !== "object") return;

        const [event, liveAssignment] = await Promise.all([
          Event.findOne({ _id: publicEventId, teamId: publicTeamId, status: "live" }).select("_id").lean(),
          CameraAssignment.findOne({
            eventId: publicEventId,
            teamId: publicTeamId,
            operatorUserId: targetUserId,
            isLive: true,
          }).select("_id").lean(),
        ]);
        if (!event || !liveAssignment || !(await hasActiveTeamMembership(targetUserId, publicTeamId))) return;

        io!.to(`user:${targetUserId}`).emit("webrtc:ice-candidate", {
          ...payload,
          fromUserId: userId,
          eventId: publicEventId,
        });
        return;
      }

      if (payload?.toUserId) {
        io!.to(`user:${payload.toUserId}`).emit("webrtc:ice-candidate", { ...payload, fromUserId: userId });
      }
    });

    socket.on("webrtc:camera-ready", async (payload: { eventId: string; teamId: string }) => {
      if (isPublic || !isObjectId(payload?.eventId) || !isObjectId(payload?.teamId)) return;

      const [event, assignment] = await Promise.all([
        Event.findOne({ _id: payload.eventId, teamId: payload.teamId, status: "live" }).select("_id").lean(),
        CameraAssignment.findOne({
          eventId: payload.eventId,
          teamId: payload.teamId,
          operatorUserId: userId,
        }).select("_id isLive").lean(),
        hasActiveTeamMembership(userId, payload.teamId),
      ]);
      if (!event || !assignment || !(await hasActiveTeamMembership(userId, payload.teamId))) return;

      const update = { eventId: payload.eventId, teamId: payload.teamId, operatorUserId: userId };
      io!.to(`team:${payload.teamId}`).emit("webrtc:camera-ready", update);
      if (assignment.isLive) {
        io!.to(`public-event:${payload.eventId}`).emit("webrtc:camera-ready", update);
      }
    });

    socket.on("webrtc:camera-stopped", async (payload: { eventId: string; teamId: string }) => {
      if (isPublic || !isObjectId(payload?.eventId) || !isObjectId(payload?.teamId)) return;

      const [event, assignment] = await Promise.all([
        Event.findOne({ _id: payload.eventId, teamId: payload.teamId }).select("_id").lean(),
        CameraAssignment.findOne({
          eventId: payload.eventId,
          teamId: payload.teamId,
          operatorUserId: userId,
        }).select("_id").lean(),
        hasActiveTeamMembership(userId, payload.teamId),
      ]);
      if (!event || !assignment || !(await hasActiveTeamMembership(userId, payload.teamId))) return;

      const update = { eventId: payload.eventId, teamId: payload.teamId, operatorUserId: userId };
      io!.to(`team:${payload.teamId}`).emit("webrtc:camera-stopped", update);
      io!.to(`public-event:${payload.eventId}`).emit("webrtc:camera-stopped", update);
    });

    socket.on("webrtc:request-cameras", async (payload: { teamId: string }) => {
      if (isPublic) {
        if (!publicEventId || !publicTeamId || payload?.teamId !== publicTeamId) return;
        const event = await Event.findOne({
          _id: publicEventId,
          teamId: publicTeamId,
          status: "live",
        }).select("_id").lean();
        if (!event) return;

        // Only the event's operators receive the request. The public socket
        // itself is not a member of the team's private room.
        io!.to(`team:${publicTeamId}`).emit("webrtc:request-cameras", {
          teamId: publicTeamId,
          eventId: publicEventId,
        });
        return;
      }

      if (!isObjectId(payload?.teamId)) return;
      const membership = await Membership.findOne({
        userId,
        teamId: payload.teamId,
        status: "active",
      }).select("_id").lean();
      if (!membership) return;

      io!.to(`team:${payload.teamId}`).emit("webrtc:request-cameras", {
        teamId: payload.teamId,
        eventId: undefined,
      });
    });

    socket.on("disconnect", (reason) => {
      console.log(`[socket] disconnected: user=${userId} reason=${reason}`);
    });
  });

  return io;
}

export function emitToTeam(teamId: string, event: string, payload: unknown): void {
  if (!io) {
    console.warn("[socket] emitToTeam called before initialization");
    return;
  }
  io.to(`team:${teamId}`).emit(event, payload);
}

export function getSocketServer(): SocketServer {
  if (!io) throw new Error("Socket server not initialized");
  return io;
}
