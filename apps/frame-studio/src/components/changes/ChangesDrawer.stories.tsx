import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";

import { api } from "#/api";

import { ChangesDrawer } from "./ChangesDrawer";

const ROOT = "C:\\Users\\ada\\frames";

const meta = {
  component: ChangesDrawer,
  args: { root: ROOT },
  beforeEach: () => {
    mocked(api.gitChanges).mockResolvedValue({
      branch: "main",
      upstream: "origin/main",
      ahead: 1,
      behind: 0,
      staged: [{ path: "frames/m15/index.ts", kind: "modified" }],
      unstaged: [
        { path: "frames/m15/base/w.png", kind: "modified" },
        { path: "frames/showcase/frame.meta.json", kind: "untracked" },
      ],
      conflicted: [],
    });
    mocked(api.gitSuggestMessage).mockResolvedValue("Update m15");
    mocked(api.gitDiff).mockResolvedValue(
      [
        "diff --git a/frames/m15/index.ts b/frames/m15/index.ts",
        "--- a/frames/m15/index.ts",
        "+++ b/frames/m15/index.ts",
        "@@ -1,3 +1,3 @@",
        " export default defineFrame({",
        '-  name: "M15",',
        '+  name: "Magic 2015",',
        " });",
        "",
      ].join("\n"),
    );
  },
} satisfies Meta<typeof ChangesDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The button counts the changes; the drawer lists them, and drafts the commit's message. */
export const Commits: Story = {
  tags: ["screenshot"],
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Changes\s*3/ }),
    );
    await waitFor(() =>
      expect(screen.getByText(/1 to push and 0 to pull/)).toBeVisible(),
    );
    await expect(api.gitChanges).toHaveBeenCalledWith(ROOT, true);
    const message = await screen.findByRole("textbox", {
      name: "What this commit changes",
    });
    await waitFor(() => expect(message).toHaveValue("Update m15"));
    await userEvent.click(screen.getByRole("button", { name: /^index\.ts/ }));
    await waitFor(() =>
      expect(
        screen.getByText('+  name: "Magic 2015",', {
          normalizer: (text) => text,
        }),
      ).toBeVisible(),
    );
    await expect(api.gitDiff).toHaveBeenCalledWith(
      ROOT,
      "frames/m15/index.ts",
      true,
      false,
    );
    await userEvent.click(screen.getByRole("button", { name: "Commit" }));
    await expect(api.gitCommit).toHaveBeenCalledWith(ROOT, "Update m15");
  },
};

/** Files move in and out of the commit one at a time, or all at once. */
export const Includes: Story = {
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Changes/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Include frames/showcase/frame.meta.json",
      }),
    );
    await expect(api.gitStage).toHaveBeenCalledWith(ROOT, [
      "frames/showcase/frame.meta.json",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Include all" }));
    await expect(api.gitStage).toHaveBeenCalledWith(ROOT, [
      "frames/m15/base/w.png",
      "frames/showcase/frame.meta.json",
    ]);
    await userEvent.click(
      screen.getByRole("button", { name: "Leave frames/m15/index.ts out" }),
    );
    await expect(api.gitUnstage).toHaveBeenCalledWith(ROOT, [
      "frames/m15/index.ts",
    ]);
  },
};

/** Changes not in the commit can be thrown away, one file or all, once the user says so. */
export const Discards: Story = {
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Changes/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Discard the changes to frames/m15/base/w.png",
      }),
    );
    const one = await screen.findByRole("alertdialog");
    await waitFor(() =>
      expect(
        within(one).getByText("Discard the changes to w.png?"),
      ).toBeVisible(),
    );
    await userEvent.click(within(one).getByRole("button", { name: "Cancel" }));
    await expect(api.gitDiscard).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Discard all" }));
    const all = await screen.findByRole("alertdialog");
    await waitFor(() =>
      expect(
        within(all).getByText("1 of them are new, so they're deleted."),
      ).toBeVisible(),
    );
    await userEvent.click(within(all).getByRole("button", { name: "Discard" }));
    await expect(api.gitDiscard).toHaveBeenCalledWith(ROOT, [
      "frames/m15/base/w.png",
      "frames/showcase/frame.meta.json",
    ]);
  },
};

/** Behind GitHub: pull first, and push waits until then. */
export const Behind: Story = {
  beforeEach: () => {
    mocked(api.gitChanges).mockResolvedValue({
      branch: "main",
      upstream: "origin/main",
      ahead: 1,
      behind: 2,
      staged: [],
      unstaged: [],
      conflicted: [],
    });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Changes" }),
    );
    await waitFor(() =>
      expect(
        screen.getByText("GitHub has commits this copy doesn't"),
      ).toBeVisible(),
    );
    await expect(screen.getByRole("button", { name: "Push" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Pull" }));
    await expect(api.gitPull).toHaveBeenCalledWith(ROOT);
  },
};

/**
 * A pull that drops this copy's commits, because GitHub already had their changes, says so: it
 * never pushed, though there's nothing left to push.
 */
export const PullDropsCommits: Story = {
  beforeEach: () => {
    mocked(api.gitChanges).mockResolvedValue({
      branch: "main",
      upstream: "origin/main",
      ahead: 2,
      behind: 2,
      staged: [],
      unstaged: [],
      conflicted: [],
    });
    mocked(api.gitPull).mockResolvedValue({ toPush: 0, alreadyOnGithub: 2 });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Changes" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Pull" })).toBeEnabled(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Pull" }));
    await waitFor(() =>
      expect(
        screen.getByText(
          "GitHub already had the changes in 2 commits of yours, so they were dropped: nothing is left to push.",
        ),
      ).toBeVisible(),
    );
    await expect(api.gitPush).not.toHaveBeenCalled();
  },
};

/** A refused commit (here, the repository's pre-commit hook) says why, and keeps the message. */
export const HookRefuses: Story = {
  beforeEach: () => {
    mocked(api.gitCommit).mockRejectedValue(
      "git commit failed: frames/m15/index.ts: 'x' is declared but never used",
    );
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Changes/ }),
    );
    const message = await screen.findByRole("textbox", {
      name: "What this commit changes",
    });
    await waitFor(() => expect(message).toHaveValue("Update m15"));
    await userEvent.click(screen.getByRole("button", { name: "Commit" }));
    await waitFor(() =>
      expect(screen.getByText(/declared but never used/)).toBeVisible(),
    );
    await expect(message).toHaveValue("Update m15");
  },
};
