import { Team } from "../src/models/Team.model";
import { touchTeamLifecycle } from "../src/services/teamLifecycle.service";

const teamId = "64a000000000000000000001";
const session = {} as never;

describe("touchTeamLifecycle", () => {
  afterEach(() => jest.restoreAllMocks());

  it("writes the lifecycle revision inside the caller transaction", async () => {
    const update = jest.spyOn(Team, "updateOne").mockResolvedValue({ matchedCount: 1 } as never);

    await expect(touchTeamLifecycle(teamId, session)).resolves.toBe(true);

    expect(update).toHaveBeenCalledWith(
      { _id: teamId },
      { $inc: { membershipRevision: 1 } },
      { session, timestamps: false },
    );
  });

  it("returns false when the team has already been deleted", async () => {
    jest.spyOn(Team, "updateOne").mockResolvedValue({ matchedCount: 0 } as never);

    await expect(touchTeamLifecycle(teamId, session)).resolves.toBe(false);
  });
});
