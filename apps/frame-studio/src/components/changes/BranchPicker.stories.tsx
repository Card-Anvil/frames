import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { sidecar } from "#/sidecar";

import { BranchPicker } from "./BranchPicker";

const ROOT = "C:\\Users\\ada\\frames";

const meta = {
  component: BranchPicker,
  args: { root: ROOT, current: "main", disabled: false, onChanged: fn() },
  beforeEach: () => {
    mocked(api.gitBranches).mockResolvedValue([
      { name: "main", current: true, local: true, onGithub: true },
      { name: "border-tweaks", current: false, local: true, onGithub: false },
      { name: "new-layouts", current: false, local: false, onGithub: true },
    ]);
  },
} satisfies Meta<typeof BranchPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A toast saying `text`, once it has faded in. */
async function toast(text: RegExp | string) {
  await waitFor(() => expect(screen.getByText(text)).toBeVisible());
}

/** The branch list's option named `name`, once the list has opened and faded in. */
async function option(
  canvas: { findByRole: typeof screen.findByRole },
  name: RegExp | string,
) {
  const found = await canvas.findByRole("option", { name });
  await waitFor(() => expect(found).toBeVisible());
  return found;
}

/** Its branches, and GitHub's it hasn't got: each marked where it isn't both. */
export const Lists: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Branch" }));
    await option(canvas, /new-layouts\s*on GitHub/);
    await option(canvas, /border-tweaks\s*not pushed/);
    await option(canvas, "main");
  },
};

/**
 * Switching loads the repository again, so the studio and the preview show the branch's frames,
 * then the drawer reads its changes again.
 */
export const Switches: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Branch" }));
    await userEvent.click(await option(canvas, /new-layouts/));
    await waitFor(() => expect(args.onChanged).toHaveBeenCalled());
    await expect(api.gitSwitchBranch).toHaveBeenCalledWith(ROOT, "new-layouts");
    await expect(sidecar.openRepo).toHaveBeenCalledWith(ROOT);
    await expect(sidecar.reinstall).not.toHaveBeenCalled();
    await toast("On new-layouts");
  },
};

/** A branch with other dependencies has them installed before its frame-kit runs. */
export const ReinstallsWhenDependenciesDiffer: Story = {
  beforeEach: () => {
    mocked(api.gitSwitchBranch).mockResolvedValue({
      name: "border-tweaks",
      dependenciesChanged: true,
    });
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Branch" }));
    await userEvent.click(await option(canvas, /border-tweaks/));
    await waitFor(() => expect(args.onChanged).toHaveBeenCalled());
    await expect(sidecar.reinstall).toHaveBeenCalled();
    await expect(sidecar.openRepo).not.toHaveBeenCalled();
    await toast(/dependencies differ/);
  },
};

/** Git won't switch when uncommitted changes would be lost: it says why, and nothing reloads. */
export const WhenChangesWouldBeLost: Story = {
  beforeEach: () => {
    mocked(api.gitSwitchBranch).mockRejectedValue(
      "Your changes to some files would be lost on border-tweaks, which changes them too. Commit them first, then switch.",
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Branch" }));
    await userEvent.click(await option(canvas, /border-tweaks/));
    await toast("Couldn't switch to border-tweaks");
    await toast(/Commit them first/);
    await expect(sidecar.openRepo).not.toHaveBeenCalled();
  },
};

/** A new branch starts from here, changes and all; the drawer reads its changes again. */
export const StartsABranch: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New branch" }));
    const field = canvas.getByRole("textbox", { name: "New branch's name" });
    await expect(field).toHaveFocus();
    await userEvent.type(field, "station-lands");
    await userEvent.click(canvas.getByRole("button", { name: "Start it" }));
    await waitFor(() => expect(args.onChanged).toHaveBeenCalled());
    await expect(api.gitCreateBranch).toHaveBeenCalledWith(
      ROOT,
      "station-lands",
    );
    await toast("On station-lands");
    await expect(
      canvas.queryByRole("textbox", { name: "New branch's name" }),
    ).toBeNull();
  },
};

/** A name Git won't take: why, with the name kept to fix. */
export const WhenTheNameWontDo: Story = {
  beforeEach: () => {
    mocked(api.gitCreateBranch).mockRejectedValue(
      `"station lands" can't be a branch's name: use letters, numbers, dashes and slashes, with no spaces.`,
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New branch" }));
    const field = canvas.getByRole("textbox", { name: "New branch's name" });
    await userEvent.type(field, "station lands{Enter}");
    await toast("Couldn't start the branch");
    await expect(field).toHaveValue("station lands");
  },
};
