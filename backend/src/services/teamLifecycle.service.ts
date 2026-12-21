import { Types } from "mongoose";
import type { ClientSession } from "mongoose";
import { Team } from "../models/Team.model";

/**
 * Serialize operations that add memberships or invites against team deletion.
 * All lifecycle-changing writers and the deletion transaction update the same
 * Team document inside their transaction. MongoDB then aborts one concurrent
 * writer instead of allowing a membership insert to become an orphan.
 */
export async function touchTeamLifecycle(
  teamId: string | Types.ObjectId,
  session: ClientSession,
): Promise<boolean> {
  const result = await Team.updateOne(
    { _id: teamId },
    { $inc: { membershipRevision: 1 } },
    { session, timestamps: false },
  );
  return result.matchedCount === 1;
}
