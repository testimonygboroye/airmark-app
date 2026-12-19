import { Server as HttpServer } from "http";
import { Server as SocketServer } from "socket.io";
import { Types } from "mongoose";
import { env } from "../config/env";
import { socketAuthMiddleware, AuthenticatedSocket } from "./auth.socket";
import { Membership } from "../models/Membership.model";
import { Event } from "../models/Event.model";
import { CameraAssignment } from "../models/CameraAssignment.model";
import { hasActiveTeamMembership, canRelayAuthenticatedCameraSignal, getAuthorizedOperatorEventTeamId, isPublicSocketBoundToEvent, canBroadcastCameraStateToPublic } from "./cameraAuthorization";

let io: SocketServer | null = null;

function isObjectId(value: unknown): value is string {
  return typeof value === "string" && Types.ObjectId.isValid(value);
}

async function hasPublicSocketForEvent(userId: string, eventId: string, teamId: string): Promise<boolean> {
  if (!io) return false;
  const sockets = await io.in("user:" + userId).fetchSockets();
  return sockets.some((target) => {
    const data = target.data as {
      isPublic?: boolean;
      publicTeamId?: string;
      publicEventId?: string;
    };
    return isPublicSocketBoundToEvent(data, eventId, teamId);
  });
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

    socket.on("webrtc:offer", async (payload: { toUserId: string; eventId?: string; sdp?: unknown }) => {
      if (isPublic) {
        const targetUserId = payload?.toUserId;
        if (!publicEventId || !publicTeamId || !isObjectId(targetUserId)) return;
        if (!payload.sdp || typeof payload.sdp !== "object") return;

        const [event, liveAssignment, membership] = await Promise.all([
          Event.findOne({ _id: publicEventId, teamId: publicTeamId, status: "live" }).select("_id").lean(),
          CameraAssignment.findOne({
            eventId: publicEventId,
            teamId: publicTeamId,
            operatorUserId: targetUserId,
            isLive: true,
          }).select("_id").lean(),
          hasActiveTeamMembership(targetUserId, publicTeamId),
        ]);
        if (!event || !liveAssignment || !membership) return;

        io!.to("user:" + targetUserId).emit("webrtc:offer", {
          ...payload,
          fromUserId: userId,
          eventId: publicEventId,
        });
        return;
      }

      const targetUserId = payload?.toUserId;
      const eventId = payload?.eventId;
      if (!isObjectId(targetUserId) || !isObjectId(eventId)) return;
      if (!payload.sdp || typeof payload.sdp !== "object") return;
      if (!(await canRelayAuthenticatedCameraSignal(userId, targetUserId, eventId, "offer"))) return;

      io!.to("user:" + targetUserId).emit("webrtc:offer", {
        ...payload,
        fromUserId: userId,
        eventId,
      });
    });

    socket.on("webrtc:answer", async (payload: { toUserId: string; eventId?: string; sdp?: unknown }) => {
      if (isPublic) return;

      const targetUserId = payload?.toUserId;
      const eventId = payload?.eventId;
      if (typeof targetUserId !== "string" || !isObjectId(eventId)) return;
      if (!payload.sdp || typeof payload.sdp !== "object") return;

      if (targetUserId.startsWith("public-")) {
        const teamId = await getAuthorizedOperatorEventTeamId(userId, eventId);
        if (!teamId || !(await hasPublicSocketForEvent(targetUserId, eventId, teamId))) return;
      } else {
        if (!isObjectId(targetUserId)) return;
        if (!(await canRelayAuthenticatedCameraSignal(userId, targetUserId, eventId, "answer"))) return;
      }

      io!.to("user:" + targetUserId).emit("webrtc:answer", {
        ...payload,
        fromUserId: userId,
        eventId,
      });
    });

    socket.on("webrtc:ice-candidate", async (payload: { toUserId: string; eventId?: string; candidate?: unknown }) => {
      if (isPublic) {
        const targetUserId = payload?.toUserId;
        if (!publicEventId || !publicTeamId || !isObjectId(targetUserId)) return;
        if (!payload.candidate || typeof payload.candidate !== "object") return;

        const [event, liveAssignment, membership] = await Promise.all([
          Event.findOne({ _id: publicEventId, teamId: publicTeamId, status: "live" }).select("_id").lean(),
          CameraAssignment.findOne({
            eventId: publicEventId,
            teamId: publicTeamId,
            operatorUserId: targetUserId,
            isLive: true,
          }).select("_id").lean(),
          hasActiveTeamMembership(targetUserId, publicTeamId),
        ]);
        if (!event || !liveAssignment || !membership) return;

        io!.to("user:" + targetUserId).emit("webrtc:ice-candidate", {
          ...payload,
          fromUserId: userId,
          eventId: publicEventId,
        });
        return;
      }

      const targetUserId = payload?.toUserId;
      const eventId = payload?.eventId;
      if (typeof targetUserId !== "string" || !isObjectId(eventId)) return;
      if (!payload.candidate || typeof payload.candidate !== "object") return;

      if (targetUserId.startsWith("public-")) {
        const teamId = await getAuthorizedOperatorEventTeamId(userId, eventId);
        if (!teamId || !(await hasPublicSocketForEvent(targetUserId, eventId, teamId))) return;
      } else {
        if (!isObjectId(targetUserId)) return;
        if (!(await canRelayAuthenticatedCameraSignal(userId, targetUserId, eventId, "ice"))) return;
      }

      io!.to("user:" + targetUserId).emit("webrtc:ice-candidate", {
        ...payload,
        fromUserId: userId,
        eventId,
      });
    });

    socket.on("webrtc:camera-ready", async (payload: { eventId: string; teamId: string }) => {
      if (isPublic || !isObjectId(payload?.eventId) || !isObjectId(payload?.teamId)) return;

      const [event, assignment, membership] = await Promise.all([
        Event.findOne({ _id: payload.eventId, teamId: payload.teamId, status: "live" }).select("_id").lean(),
        CameraAssignment.findOne({
          eventId: payload.eventId,
          teamId: payload.teamId,
          operatorUserId: userId,
        }).select("_id isLive").lean(),
        hasActiveTeamMembership(userId, payload.teamId),
      ]);
      if (!event || !assignment || !membership) return;

      const update = { eventId: payload.eventId, teamId: payload.teamId, operatorUserId: userId };
      io!.to(`team:${payload.teamId}`).emit("webrtc:camera-ready", update);
      if (assignment.isLive) {
        io!.to(`public-event:${payload.eventId}`).emit("webrtc:camera-ready", update);
      }
    });

    socket.on("webrtc:camera-stopped", async (payload: { eventId: string; teamId: string }) => {
      if (isPublic || !isObjectId(payload?.eventId) || !isObjectId(payload?.teamId)) return;

      const [event, assignment, membership] = await Promise.all([
        Event.findOne({ _id: payload.eventId, teamId: payload.teamId }).select("_id status").lean(),
        CameraAssignment.findOne({
          eventId: payload.eventId,
          teamId: payload.teamId,
          operatorUserId: userId,
        }).select("_id isLive").lean(),
        hasActiveTeamMembership(userId, payload.teamId),
      ]);
      if (!event || !assignment || !membership) return;

      const update = { eventId: payload.eventId, teamId: payload.teamId, operatorUserId: userId };
      io!.to(`team:${payload.teamId}`).emit("webrtc:camera-stopped", update);
      // Public viewers receive camera state only while the event and this
      // operator's assignment are both live. Team members retain the existing
      // private-room notification for scheduled/ended event operations.
      if (canBroadcastCameraStateToPublic(event, assignment)) {
        io!.to(`public-event:${payload.eventId}`).emit("webrtc:camera-stopped", update);
      }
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

/**
 * Disconnect every authenticated transport for an account being deleted.
 * This also clears any stale team-room membership left by an older session.
 */
export function disconnectUserSockets(userId: string): void {
  if (!io || !userId) return;
  io.in(`user:${userId}`).disconnectSockets(true);
}

/**
 * Remove every connected device for a user from a team's private room after
 * their membership is revoked. Keeping the user room intact preserves
 * unrelated personal notifications and other team connections.
 */
export function revokeUserTeamRoomAccess(userId: string, teamId: string): void {
  if (!io || !userId || !teamId) return;
  io.in(`user:${userId}`).socketsLeave(`team:${teamId}`);
}

/**
 * Clear all connected sockets from a team room when the team is deleted.
 */
export function revokeTeamRoomAccess(teamId: string): void {
  if (!io || !teamId) return;
  io.in(`team:${teamId}`).socketsLeave(`team:${teamId}`);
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
