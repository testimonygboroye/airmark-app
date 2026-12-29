import { Socket } from "socket.io";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { env } from "../config/env";
import { Event } from "../models/Event.model";

export interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    isPublic?: boolean;
    publicTeamId?: string;
    publicEventId?: string;
  };
}

export async function socketAuthMiddleware(socket: Socket, next: (err?: Error) => void): Promise<void> {
  const token = socket.handshake.auth?.token as string | undefined;
  const publicShareToken = socket.handshake.auth?.publicShareToken as string | undefined;

  if (token) {
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId: string };
      socket.data.userId = decoded.userId;
      next();
      return;
    } catch {
      next(new Error("Invalid or expired token"));
      return;
    }
  }

  if (publicShareToken) {
    // The share token is scoped to one event. Keep that scope on the socket
    // so the connection layer can use an event-only room, not the team's
    // private room.
    let event;
    try {
      event = await Event.findOne({ publicShareToken });
    } catch {
      // A database outage must reject the handshake without leaking internal
      // details or leaving Socket.IO waiting on an unhandled promise rejection.
      next(new Error("Public share authorization unavailable"));
      return;
    }
    if (!event) {
      next(new Error("Invalid public share link"));
      return;
    }
    socket.data.userId = `public-${crypto.randomBytes(8).toString("hex")}`;
    socket.data.isPublic = true;
    socket.data.publicTeamId = event.teamId.toString();
    socket.data.publicEventId = event._id.toString();
    next();
    return;
  }

  next(new Error("Missing authentication"));
}
