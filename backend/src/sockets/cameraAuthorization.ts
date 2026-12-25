import { Membership } from "../models/Membership.model";
import { Event } from "../models/Event.model";
import { CameraAssignment } from "../models/CameraAssignment.model";

export async function hasActiveTeamMembership(userId: string, teamId: string): Promise<boolean> {
  if (!userId || !teamId) return false;
  const membership = await Membership.findOne({ userId, teamId, status: "active" })
    .select("_id")
    .lean();
  return Boolean(membership);
}


export type CameraSignalDirection = "offer" | "answer" | "ice";

async function getLiveEventTeamId(eventId: string): Promise<string | null> {
  const event = await Event.findOne({ _id: eventId, status: "live" })
    .select("_id teamId")
    .lean();
  return event?.teamId ? event.teamId.toString() : null;
}

/**
 * Only relay authenticated camera signalling inside the event's active team.
 * Offers must target the assigned live operator; answers must come from that
 * operator; ICE candidates must involve the assigned operator.
 */
export async function canRelayAuthenticatedCameraSignal(
  senderUserId: string,
  targetUserId: string,
  eventId: string,
  direction: CameraSignalDirection,
): Promise<boolean> {
  if (!senderUserId || !targetUserId || !eventId) return false;

  const teamId = await getLiveEventTeamId(eventId);
  if (!teamId) return false;

  const [senderMembership, targetMembership] = await Promise.all([
    hasActiveTeamMembership(senderUserId, teamId),
    hasActiveTeamMembership(targetUserId, teamId),
  ]);
  if (!senderMembership || !targetMembership) return false;

  const operatorUserId = direction === "offer"
    ? targetUserId
    : direction === "answer"
      ? senderUserId
      : { $in: [senderUserId, targetUserId] };

  const assignment = await CameraAssignment.findOne({
    eventId,
    teamId,
    operatorUserId,
    isLive: true,
  }).select("_id").lean();

  return Boolean(assignment);
}

/**
 * Resolve the team only when the authenticated sender is an active member
 * and the assigned operator for a live event. Used for replies to a public
 * viewer whose temporary socket ID is not a MongoDB ObjectId.
 */
export async function getAuthorizedOperatorEventTeamId(
  userId: string,
  eventId: string,
): Promise<string | null> {
  if (!userId || !eventId) return null;

  const teamId = await getLiveEventTeamId(eventId);
  if (!teamId) return null;

  const [membership, assignment] = await Promise.all([
    hasActiveTeamMembership(userId, teamId),
    CameraAssignment.findOne({
      eventId,
      teamId,
      operatorUserId: userId,
      isLive: true,
    }).select("_id").lean(),
  ]);

  return membership && assignment ? teamId : null;
}


export interface PublicSocketEventScope {
  isPublic?: boolean;
  publicTeamId?: string;
  publicEventId?: string;
}

export function isPublicSocketBoundToEvent(
  data: PublicSocketEventScope,
  eventId: string,
  teamId: string,
): boolean {
  return data.isPublic === true &&
    data.publicTeamId === teamId &&
    data.publicEventId === eventId;
}

export function canBroadcastCameraStateToPublic(
  event: { status?: string } | null | undefined,
  assignment: { isLive?: boolean } | null | undefined,
): boolean {
  return event?.status === "live" && assignment?.isLive === true;
}
