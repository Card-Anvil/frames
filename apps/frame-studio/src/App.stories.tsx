import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { Editor } from "#/editor/Editor";
import { drawWith, kitLayout } from "#/editor/kit";
import { sidecar } from "#/sidecar";
import type { RepoState, SidecarEvent } from "#/sidecarProtocol";
import { useRecentRepos } from "#/stores/recentRepos";
import { useSetup } from "#/stores/setup";

import { App } from "./App";

const PREVIEW_DIR = "C:\\Users\\ada\\AppData\\Roaming\\frame-studio\\preview";
const ROOT = "C:\\Users\\ada\\frames";

const OPEN: RepoState = {
  root: ROOT,
  previewDir: PREVIEW_DIR,
  preview: {
    dir: PREVIEW_DIR,
    building: false,
    lastBuild: {
      frames: ["m15", "retro"],
      problems: [],
      milliseconds: 4200,
      at: "2026-12-20T18:00:00.000Z",
    },
    error: null,
  },
  install: null,
  kit: { source: "app", version: "0.11.0", api: "1.0" },
};

const meta = {
  component: App,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    useRecentRepos.getState().reset();
    // Past the first run's setup, but for the story that shows it.
    useSetup.getState().finish();
  },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first run: the setup comes first, then the start screen. */
export const FirstRun: Story = {
  beforeEach: () => {
    useSetup.getState().reopen();
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByRole("heading", { name: "Set up Frame Studio" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await expect(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
    await expect(useSetup.getState().done).toBe(true);
    // And back again.
    await userEvent.click(
      canvas.getByRole("button", { name: "Git and GitHub setup" }),
    );
    await expect(
      await canvas.findByRole("heading", { name: "Set up Frame Studio" }),
    ).toBeVisible();
  },
};

/** The start screen: nothing open yet, and a folder opened before. */
export const Start: Story = {
  // A scene for `pnpm --filter frame-studio screenshots`, the whole window.
  tags: ["screenshot"],
  beforeEach: () => {
    useRecentRepos.getState().remember(ROOT);
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("navigation", { name: "Opened before" }),
    ).toHaveTextContent(ROOT);
  },
};

/** Opening a folder from the picker loads it, names it in the header and remembers it. */
export const OpensAFolder: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue(ROOT);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    );
    await expect(sidecar.openRepo).toHaveBeenCalledWith(ROOT);
    await expect(
      await canvas.findByRole("button", { name: "Close repository" }),
    ).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(
      "frames",
    );
    await expect(useRecentRepos.getState().roots).toEqual([ROOT]);
  },
};

/**
 * A repository fresh from GitHub has no dependencies: the sidecar installs them, and the editor
 * opens once it has.
 */
export const InstallsThenOpens: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue(ROOT);
    mocked(sidecar.openRepo).mockResolvedValue({
      ...OPEN,
      preview: null,
      install: { state: "running", log: [], error: null },
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    );
    await expect(
      await canvas.findByText("Getting this repository ready"),
    ).toBeVisible();
    // What the sidecar says next: some output, then that the repository is open.
    const send = (event: SidecarEvent) => {
      for (const [listener] of mocked(sidecar.subscribe).mock.calls) {
        listener(event);
      }
    };
    send({
      type: "install",
      status: { state: "running", log: ["Packages: +96"], error: null },
    });
    await expect(await canvas.findByRole("log")).toHaveTextContent(
      "Packages: +96",
    );
    mocked(sidecar.repo).mockResolvedValue(OPEN);
    send({ type: "repo", root: ROOT });
    // Not "Close repository": the header shows it through the install too, so finding it
    // proves nothing. The install screen goes once the state is fetched again, a render later.
    await waitFor(() =>
      expect(canvas.queryByText("Getting this repository ready")).toBeNull(),
    );
    await expect(
      canvas.getByRole("button", { name: "Close repository" }),
    ).toBeVisible();
  },
};

/** A repository open: closing it goes back to the start screen. */
export const ClosesTheRepository: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockResolvedValue(OPEN);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Close repository" }),
    );
    await expect(sidecar.closeRepo).toHaveBeenCalled();
    await expect(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
  },
};

/** A folder that won't open says why, and leaves the start screen up. */
export const WhenAFolderWontOpen: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue("C:\\nowhere");
    mocked(sidecar.openRepo).mockRejectedValue(
      new Error("C:\\nowhere is not a folder"),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    );
    // Toasts render in a portal, outside the story's canvas, and animate in.
    await waitFor(() =>
      expect(screen.getByText("Couldn't open that folder")).toBeVisible(),
    );
    await expect(
      canvas.getByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
  },
};

/** The helper process that hosts frame-kit didn't start. */
export const WhenTheHelperFails: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockRejectedValue(
      new Error("couldn't start node: not found"),
    );
  },
  play: async () => {
    await waitFor(() =>
      expect(
        screen.getByText("Frame Studio's helper didn't start"),
      ).toBeVisible(),
    );
  },
};

/** Any arguments: the repository's placementOrigin below ignores them. */
const PLACEMENT_ARGS: Parameters<typeof kitLayout.placementOrigin> = [
  { kind: "center" },
  { width: 1, height: 1 },
  { width: 1, height: 1 },
];

/** The module the sidecar builds from a repository's frame-kit, cut down to one function. */
const REPO_KIT = [
  "export const layout = { placementOrigin: () => ({ x: 7, y: 7 }) };",
  "export const root = {};",
].join("\n");

/**
 * A repository whose studio runs its own frame-kit: the window loads it before the editor shows,
 * draws with it, and draws whatever it lacks with Frame Studio's own.
 */
export const DrawsWithTheRepositorysFrameKit: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockResolvedValue({
      ...OPEN,
      kit: { source: "repository", version: "0.12.0", api: "1.0" },
    });
    mocked(sidecar.windowKit).mockResolvedValue(REPO_KIT);
    return () => {
      drawWith(null);
    };
  },
  play: async ({ canvas }) => {
    await waitFor(() => expect(sidecar.windowKit).toHaveBeenCalled());
    await waitFor(() =>
      expect(
        canvas.queryByText(/Loading the repository's frame-kit/),
      ).toBeNull(),
    );
    await expect(kitLayout.placementOrigin(...PLACEMENT_ARGS)).toEqual({
      x: 7,
      y: 7,
    });
    // What it lacks, Frame Studio's own draws.
    await expect(typeof kitLayout.selectFrameLayers).toBe("function");
  },
};

/** A repository's frame-kit that won't load: the window says so and draws with its own. */
export const WhenTheRepositorysFrameKitWontLoad: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockResolvedValue({
      ...OPEN,
      kit: { source: "repository", version: "0.12.0", api: "1.0" },
    });
    mocked(sidecar.windowKit).mockRejectedValue(
      new Error("Vite couldn't build it"),
    );
  },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(
        screen.getByText("Drawing with Frame Studio's own frame-kit"),
      ).toBeVisible(),
    );
    await expect(
      canvas.queryByText(/Loading the repository's frame-kit/),
    ).toBeNull();
    await expect(screen.getByText(/Vite couldn't build it/)).toBeVisible();
  },
};

/**
 * An editor whose scroll area holds something absolutely positioned far past the window, as a
 * select's hidden parts are once scrolled away: the app stays the window's size, nothing scrolls
 * the page, and the header stays where it is.
 */
export const KeepsTheHeaderWhateverTheEditor: Story = {
  globals: { viewport: { value: "mobile1" } },
  beforeEach: () => {
    mocked(sidecar.repo).mockResolvedValue(OPEN);
    mocked(Editor).mockImplementation(() => (
      <div data-testid="editor" style={{ height: "100%", overflow: "auto" }}>
        <div
          style={{
            position: "absolute",
            left: 2000,
            top: 3000,
            width: 1,
            height: 1,
          }}
        />
      </div>
    ));
  },
  play: async ({ canvas }) => {
    await canvas.findByTestId("editor");
    const page = document.scrollingElement ?? document.documentElement;
    await expect(page.scrollHeight).toBeLessThanOrEqual(window.innerHeight);
    await expect(page.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const header = canvas.getByRole("banner");
    await expect(header.getBoundingClientRect().top).toBe(0);
  },
};
