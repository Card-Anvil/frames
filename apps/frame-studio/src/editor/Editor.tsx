import {
  Badge,
  Box,
  Button,
  Grid,
  HStack,
  Input,
  Text,
  VStack,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LuListTree, LuSlidersHorizontal } from "react-icons/lu";
import { showError } from "@cardanvil/studio-ui/notify";

import type {
  CardShape,
  OverrideState,
  TemplateSettingValues,
} from "@cardanvil/frame-kit/layout";
import type { InsertValue } from "@cardanvil/frame-kit/studio";

import {
  getFrame,
  getFrames,
  getInfo,
  postEdits,
  postFork,
  postInsert,
  subscribe,
} from "./api/client.js";
import type {
  Bounds,
  Edit,
  FramePayload,
  FrameSlot,
  Impact,
  StudioInfo,
} from "./api/types.js";
import { BoxListbox } from "./components/BoxListbox.js";
import { CanvasPanel } from "./components/CanvasPanel.js";
import { CardShapePanel } from "./components/CardShapePanel.js";
import { Inspector } from "./components/Inspector.js";
import { KnobPanel } from "./components/KnobPanel.js";
import { MaskPanel } from "./components/MaskPanel.js";
import { SettingsPanel } from "./components/SettingsPanel.js";
import { SharedEditDialog } from "./components/SharedEditDialog.js";
import { SidePanel } from "./components/SidePanel.js";
import { ToolbarSelect } from "./components/ToolbarSelect.js";
import { FrameDrawer } from "./frame/FrameDrawer.js";
import { applyChange } from "./frame/writes.js";
import { useOpenFrame } from "#/stores/openFrame";
import { DEFAULT_SHAPE, describeSelection } from "./lib/cardShape.js";
import { composite } from "./lib/composite.js";
import {
  atPath,
  boxesIn,
  layoutsOf,
  masksIn,
  resolvedBoxesIn,
  rotationOf,
} from "./lib/frameModel.js";
import {
  asFrame,
  settingEntries,
  settingsInEffect,
  withSetting,
} from "./lib/frameSettings.js";
import { maskLayers } from "./lib/layers.js";
import { type PendingEdits, pathKey, withPending } from "./lib/optimistic.js";
import {
  COLLECTOR_SAMPLE_KEYS,
  PRESETS,
  useSampleText,
} from "./state/useSampleText.js";
import { AVAILABLE_FAMILIES } from "./text/fonts.js";
import { isPreviewable } from "./text/singleLine.js";
import { kitLayout } from "#/editor/kit";

const noop = () => undefined;

const NO_MASKS: ReadonlySet<string> = new Set();
const NO_SETTINGS: TemplateSettingValues = {};

/** Stands in for `null` — the base `config.layouts` — in the variant picker. */
const BASE_VARIANT = "__base__";

/** A box set as the shared-value dialog names it: `token · boxes`. */
const boxSetName = (slot: FrameSlot | undefined): string =>
  slot
    ? [slot.variant, slot.layout, slot.key]
        .filter((part) => part !== null)
        .join(" · ")
    : "this box set";

/**
 * The studio: one frame on the canvas, its boxes, masks, knobs and settings around it. Every
 * change is written to the frame's source by the sidecar, and comes back as a reload.
 */
export function Editor(): React.JSX.Element {
  const [info, setInfo] = useState<StudioInfo | undefined>();
  // Which frame is open is the Frames drawer's to change: the editor shows it.
  const slug = useOpenFrame((state) => state.slug);
  const [payload, setPayload] = useState<FramePayload | undefined>();
  const [variant, setVariant] = useState<string | null>(null);
  // What was picked. The layout and box set in use are derived from these below, falling back to
  // the first there is when the frame underneath no longer has the one picked.
  const [layoutChoice, setLayout] = useState<string>("normal");
  const [slotChoice, setSlotKey] = useState<string>("boxes");
  const [shape, setShape] = useState<CardShape>(DEFAULT_SHAPE);
  const [useNyxBorder, setUseNyxBorder] = useState(true);
  // The box picked, for the frame it was picked in: another frame opens with none.
  const [selection, setSelection] = useState<{
    slug: string | undefined;
    key: string | undefined;
  }>({ slug: undefined, key: undefined });
  const selected = selection.slug === slug ? selection.key : undefined;
  const setSelected = useCallback(
    (key: string | undefined) => {
      setSelection({ slug, key });
    },
    [slug],
  );
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [showCardFace, setShowCardFace] = useState(true);
  const [status, setStatus] = useState<string>("");
  const [overflow, setOverflow] = useState<Readonly<Record<string, number>>>(
    {},
  );
  const { sampleText, setField, applyPreset } = useSampleText();
  /**
   * A write waiting on the shared-value question: an edit, with its undo, or a
   * field being added (`insert`), which has none. `edits` is what a fork
   * writes, so an added field whose value is an object can't be forked.
   */
  const [pendingShared, setPendingShared] = useState<
    | {
        edits: Edit[];
        inverse: Edit[];
        shared: Impact[];
        insert?: { path: string[]; value: InsertValue };
      }
    | undefined
  >();
  const undoRef = useRef<{ edits: Edit[]; inverse: Edit[] }[]>([]);
  const redoRef = useRef<{ edits: Edit[]; inverse: Edit[] }[]>([]);
  /** Committed but not yet confirmed by a reload. See `withPending`. */
  const [pending, setPending] = useState<PendingEdits>(new Map());
  const awaitingRef = useRef<number | undefined>(undefined);
  const [preset, setPreset] = useState("typical");
  const [useNyxInsert, setUseNyxInsert] = useState(false);
  const [useUBCrowns, setUseUBCrowns] = useState(false);
  /** Masks turned on by hand, for the frame, variant and layout they were turned on in. */
  const [maskChoice, setMaskChoice] = useState<{
    key: string;
    ids: ReadonlySet<string>;
  }>({ key: "", ids: NO_MASKS });
  /** Template settings changed here, in the shape Card Anvil stores them, for one frame. */
  const [settingChoice, setSettingChoice] = useState<{
    slug: string | undefined;
    values: TemplateSettingValues;
  }>({ slug: undefined, values: {} });
  /** Card Anvil's border color setting — app-wide, not part of the frame. */
  const [borderColor, setBorderColor] = useState<string | null>(null);

  /** Keeps the frame open before, if the repository has it; else opens its first. */
  const keepOpenFrame = useCallback(() => {
    void getFrames().then((list) => {
      const { slug: current, open } = useOpenFrame.getState();
      open(
        list.some((frame) => frame.slug === current) ? current : list[0]?.slug,
      );
    });
  }, []);

  useEffect(() => {
    void getInfo().then(setInfo);
    keepOpenFrame();
  }, [keepOpenFrame]);

  const refresh = useCallback((target: string) => {
    void getFrame(target)
      .then(setPayload)
      .catch((cause: unknown) => {
        setStatus(cause instanceof Error ? cause.message : String(cause));
      });
  }, []);

  useEffect(() => {
    if (slug) {
      refresh(slug);
    }
  }, [slug, refresh]);

  // Live reload: the server pushes when a source file changes.
  useEffect(() => {
    return subscribe((event) => {
      if (event.type === "frames") {
        // A frame added or taken out: the open one may be gone.
        keepOpenFrame();
        return;
      }
      if (event.slug !== undefined && event.slug === slug) {
        refresh(event.slug);
        setStatus(event.cause === "self" ? "saved" : "reloaded");
      }
    });
  }, [slug, refresh, keepOpenFrame]);

  const view = useMemo(
    () => (payload ? withPending(payload, pending) : undefined),
    [payload, pending],
  );

  const variants = useMemo(
    () => (payload ? layoutsOf(payload) : []),
    [payload],
  );
  const layouts = useMemo(
    () => variants.find((entry) => entry.variant === variant)?.layouts ?? [],
    [variants, variant],
  );
  const layout = layouts.includes(layoutChoice)
    ? layoutChoice
    : (layouts[0] ?? layoutChoice);

  // A different frame or layout ships different masks, and another frame declares its own
  // settings: what was chosen for one doesn't carry to the next.
  const maskKey = `${slug ?? ""}|${variant ?? BASE_VARIANT}|${layout}`;
  const maskOverride = maskChoice.key === maskKey ? maskChoice.ids : NO_MASKS;
  const settingValues =
    settingChoice.slug === slug ? settingChoice.values : NO_SETTINGS;
  const slotsHere = useMemo(
    () =>
      payload?.slots.filter(
        (slot) => slot.variant === variant && slot.layout === layout,
      ) ?? [],
    [payload, variant, layout],
  );
  const boxSlots = slotsHere.filter((slot) => slot.kind === "boxes");
  const slotKey = boxSlots.some((slot) => slot.key === slotChoice)
    ? slotChoice
    : (boxSlots[0]?.key ?? slotChoice);
  const boxSlot = boxSlots.find((slot) => slot.key === slotKey);
  const assetSlot = slotsHere.find((slot) => slot.kind === "assets");
  const maskSlot = slotsHere.find((slot) => slot.kind === "masks");
  // The families a box can name: the frame's own fonts first, then the studio's.
  const frameFonts = (
    payload?.frame as { fonts?: readonly { family: string }[] } | undefined
  )?.fonts;
  const fontFamilies = [
    ...new Set([
      ...(frameFonts ?? []).map((font) => font.family),
      ...AVAILABLE_FAMILIES,
    ]),
  ];
  const knobSlots = useMemo(
    () => slotsHere.filter((slot) => slot.kind === "knobs"),
    [slotsHere],
  );
  const boxes = useMemo(
    () => (view && boxSlot ? boxesIn(view, boxSlot) : []),
    [view, boxSlot],
  );
  // Shown beside the box-set picker: a turned set's numbers are measured on
  // the turned sheet, which is worth knowing before reading them.
  const rotation = view ? rotationOf(view, boxSlot) : undefined;
  const selectedBox = boxes.find((entry) => entry.key === selected)?.box;

  const masks = useMemo(
    () => (view ? maskLayers(view, maskSlot) : []),
    [view, maskSlot],
  );

  // The settings in effect, read the way Card Anvil reads them: "No Border"
  // at the frame level, everything else as the layout sees it.
  const frame = useMemo(() => (view ? asFrame(view.frame) : undefined), [view]);
  const settingList = useMemo(
    () => (frame ? settingEntries(frame, layout) : []),
    [frame, layout],
  );
  const inEffect = useMemo(
    () => (frame ? settingsInEffect(frame, settingValues, layout) : undefined),
    [frame, settingValues, layout],
  );
  const useNoBorder = inEffect?.frame.useNoBorder === true;
  const useFullBorder = inEffect?.layout.useFullBorder === true;

  /** What text boxes' `overrides` match on, for the card on the canvas. */
  const overrideState = useMemo<OverrideState>(() => {
    // The card's colors as Card Anvil matches them: its background as
    // `frameColor`, its pinlines left to right as `pinlines`, and whether it
    // is a hybrid.
    const details = kitLayout.frameDetailsFor(shape);
    return {
      border: kitLayout.borderStateFor({
        borderColor,
        masks: view ? masksIn(view, maskSlot) : undefined,
        useNoBorder,
        useFullBorder,
      }),
      settings: {
        ...inEffect?.layout,
        // The studio's own controls stand in for these settings.
        useNyxBorder,
        useUBCrowns,
        ...(variant === null ? {} : { frameVariant: variant }),
      },
      frameColor: kitLayout.colorToken(details.background),
      pinlines: kitLayout.pinlineColors(details.pinlines),
      hybrid: details.isHybrid,
    };
  }, [
    shape,
    view,
    maskSlot,
    borderColor,
    useNoBorder,
    useFullBorder,
    inEffect,
    useNyxBorder,
    useUBCrowns,
    variant,
  ]);
  const previewBoxes = useMemo(
    () =>
      view && boxSlot ? resolvedBoxesIn(view, boxSlot, overrideState) : [],
    [view, boxSlot, overrideState],
  );

  const composed = useMemo(
    () =>
      view
        ? composite({
            payload: view,
            assetSlot,
            maskSlot,
            boxSlot,
            shape,
            useNyxBorder,
            card: {
              nickname: sampleText.nicknameTitle ?? "",
              power: sampleText.power ?? "",
              toughness: sampleText.toughness ?? "",
            },
            useNyxInsert,
            useUBCrowns,
            borderColor,
            useNoBorder,
            useFullBorder,
            inspectMasks: maskOverride,
            renderState: overrideState,
          })
        : { layers: [], frameCutoutUrls: [], cutoutUrls: [] },
    [
      view,
      assetSlot,
      maskSlot,
      boxSlot,
      shape,
      sampleText,
      useNyxBorder,
      useNyxInsert,
      useUBCrowns,
      borderColor,
      useNoBorder,
      useFullBorder,
      maskOverride,
      overrideState,
    ],
  );

  /**
   * Sends a batch, recording how to undo it. `shared` is confirmed first;
   * `fork` gives the box set its own values instead of changing the shared ones.
   */
  const send = useCallback(
    async (
      edits: Edit[],
      inverse: Edit[],
      options: {
        confirmShared?: boolean;
        track?: boolean;
        fork?: boolean;
      } = {},
    ) => {
      if (!slug) {
        return;
      }
      setStatus("saving…");
      const result =
        options.fork === true
          ? await postFork(slug, edits)
          : await postEdits(
              slug,
              edits,
              options.confirmShared === true ? { confirmShared: true } : {},
            );

      if (result.shared) {
        setPendingShared({ edits, inverse, shared: result.shared });
        setStatus("shared — confirm");
        return;
      }
      if (!result.ok) {
        // Nothing was written, so the overlay would be a lie.
        setPending(new Map());
        awaitingRef.current = undefined;
        const first = result.rejected?.[0];
        setStatus(first ? `${first.reason}: ${first.detail}` : "refused");
        refresh(slug);
        return;
      }
      awaitingRef.current = result.revision;
      if (options.track !== false) {
        undoRef.current = [...undoRef.current.slice(-49), { edits, inverse }];
        redoRef.current = [];
      }
      setStatus("saved");
    },
    [slug, refresh],
  );

  const commit = useCallback(
    (
      key: string,
      next: Readonly<Record<string, number | string | boolean>>,
    ) => {
      if (!slug || !boxSlot || !payload) {
        return;
      }
      const current = boxesIn(view ?? payload, boxSlot).find(
        (entry) => entry.key === key,
      )?.box as Record<string, number | string | boolean> | undefined;

      const edits: Edit[] = [];
      const inverse: Edit[] = [];
      for (const [field, value] of Object.entries(next)) {
        const before = current?.[field];
        if (before === value) {
          continue; // a drag that ended where it started
        }
        edits.push({ path: [...boxSlot.path, key, field], value });
        if (before !== undefined) {
          inverse.push({ path: [...boxSlot.path, key, field], value: before });
        }
      }
      if (edits.length > 0) {
        setPending((current) => {
          const next = new Map(current);
          for (const edit of edits) {
            next.set(pathKey(edit.path), edit.value);
          }
          return next;
        });
        void send(edits, inverse);
      }
    },
    [slug, boxSlot, payload, view, send],
  );

  // Ctrl+Z / Ctrl+Shift+Z. An undo goes through the same checks as any edit —
  // it is just another batch — so it cannot slip past the shared-value guard.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") {
        return;
      }
      const redoing = key === "y" || event.shiftKey;
      const stack = redoing ? redoRef.current : undoRef.current;
      const entry = stack.pop();
      if (!entry) {
        setStatus(redoing ? "nothing to redo" : "nothing to undo");
        return;
      }
      event.preventDefault();
      if (redoing) {
        undoRef.current = [...undoRef.current, entry];
        void send(entry.edits, entry.inverse, {
          confirmShared: true,
          track: false,
        });
      } else {
        redoRef.current = [...redoRef.current, entry];
        void send(entry.inverse, entry.edits, {
          confirmShared: true,
          track: false,
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [send]);

  /**
   * Stable identities: the canvas rebuilds every box node when these change,
   * so an inline arrow here would tear the scene down on every render — and
   * redraw it from whatever the payload said at that moment.
   */
  const handleCommit = useCallback(
    (key: string, bounds: Bounds) => {
      commit(key, { ...bounds });
    },
    [commit],
  );

  const editable = info?.writeEnabled === true;

  // How much fits beside the card: both side panels from `lg`, the boxes from `md`, neither
  // below. One that doesn't fit is a sheet over the card, one at a time.
  const room = useBreakpointValue({ base: 0, md: 1, lg: 2 }) ?? 2;
  const boxesDocked = room >= 1;
  const settingsDocked = room >= 2;
  const [sheet, setSheet] = useState<"boxes" | "settings">();
  const toggleSheet = (next: "boxes" | "settings") => {
    setSheet((open) => (open === next ? undefined : next));
  };
  const closeSheet = () => {
    setSheet(undefined);
  };

  return (
    // Every row and column may shrink below its content: a bare `1fr` can't, and would hold the
    // editor open wider or taller than the window.
    <Grid
      templateRows="auto minmax(0, 1fr)"
      templateColumns="minmax(0, 1fr)"
      h="full"
      minH="0"
    >
      <HStack gap="2" px="2" py="2" borderBottomWidth="1px" align="center">
        {!boxesDocked && (
          <PanelToggle
            icon={<LuListTree />}
            label="Boxes"
            open={sheet === "boxes"}
            onToggle={() => {
              toggleSheet("boxes");
            }}
          />
        )}
        {!settingsDocked && (
          <PanelToggle
            icon={<LuSlidersHorizontal />}
            label="Settings"
            open={sheet === "settings"}
            onToggle={() => {
              toggleSheet("settings");
            }}
          />
        )}
        {/* Wide, the controls wrap; narrow, they scroll in one row, leaving the card the room. */}
        <HStack
          flex="1"
          minW="0"
          gap="3"
          flexWrap={{ base: "nowrap", md: "wrap" }}
          overflowX={{ base: "auto", md: "visible" }}
          scrollbarWidth="thin"
          // Holds its selects' hidden parts, which would otherwise stretch the page.
          position="relative"
          css={{ "& > *": { flexShrink: 0 } }}
        >
          <ToolbarSelect
            label="Variant"
            width="160px"
            value={variant ?? BASE_VARIANT}
            options={variants.map((entry) => ({
              value: entry.variant ?? BASE_VARIANT,
              label: entry.variant ?? "— base layouts",
            }))}
            onChange={(next) => {
              setVariant(next === BASE_VARIANT ? null : next);
            }}
          />

          <ToolbarSelect
            label="Layout"
            width="180px"
            value={layout}
            options={layouts.map((name) => ({ value: name, label: name }))}
            onChange={setLayout}
          />

          <ToolbarSelect
            label="Box set"
            width="190px"
            value={slotKey}
            options={slotsHere
              .filter((slot) => slot.kind === "boxes")
              .map((slot) => ({ value: slot.key, label: slot.key }))}
            onChange={setSlotKey}
          />
          {rotation !== undefined && (
            <Badge
              title={`This box set is read with the card turned ${String(rotation)}° clockwise. Its boxes are measured on the sheet as it then lies; collectorInfo stays on the unturned sheet unless it is \`turned\`. Change \`rotation\` in the frame's source.`}
            >
              turned {rotation}°
            </Badge>
          )}

          {payload && (
            <FrameDrawer
              payload={payload}
              artSlots={slotsHere.filter(
                (slot) => slot.kind === "assets" || slot.kind === "masks",
              )}
              editable={editable}
            />
          )}

          <Button
            size="xs"
            variant={showCardFace ? "solid" : "outline"}
            onClick={() => {
              setShowCardFace((on) => !on);
            }}
          >
            card face
          </Button>

          {!editable && <Badge colorPalette="yellow">read-only</Badge>}
          {composed.fallbackNote !== undefined && (
            <Badge colorPalette="yellow" title={composed.fallbackNote}>
              art fallback
            </Badge>
          )}
          {payload?.stale === true && (
            <Badge colorPalette="red">source has an error</Badge>
          )}
          <Text
            ml="auto"
            color="fg.muted"
            maxW={{ base: "12rem", md: "40%" }}
            truncate
            title={status}
          >
            {status}
          </Text>
        </HStack>
      </HStack>

      <Grid
        templateColumns={
          settingsDocked
            ? "260px minmax(0, 1fr) 300px"
            : boxesDocked
              ? "240px minmax(0, 1fr)"
              : "minmax(0, 1fr)"
        }
        templateRows="minmax(0, 1fr)"
        minH="0"
        // The side panels' sheets sit over the canvas's edges.
        position="relative"
      >
        <SidePanel
          side="start"
          title="Boxes"
          docked={boxesDocked}
          open={sheet === "boxes"}
          onClose={closeSheet}
        >
          <VStack align="stretch" gap="0" p="2">
            <BoxListbox
              boxes={boxes}
              selected={selected}
              hidden={hidden}
              overflow={overflow}
              onSelect={setSelected}
              onToggleHidden={(key) => {
                setHidden((current) => {
                  const next = new Set(current);
                  if (!next.delete(key)) {
                    next.add(key);
                  }
                  return next;
                });
              }}
            />

            <MaskPanel
              masks={masks}
              enabled={maskOverride}
              onToggle={(id) => {
                const next = new Set(maskOverride);
                if (!next.delete(id)) {
                  next.add(id);
                }
                setMaskChoice({ key: maskKey, ids: next });
              }}
            />
          </VStack>
        </SidePanel>

        {view ? (
          <CanvasPanel
            payload={view}
            boxSlot={boxSlot}
            art={composed.layers}
            frameCutoutUrls={composed.frameCutoutUrls}
            ring={composed.ring}
            cutoutUrls={composed.cutoutUrls}
            previewBoxes={previewBoxes}
            selected={selected}
            hidden={hidden}
            showCardFace={showCardFace}
            editable={editable}
            onSelect={setSelected}
            onCommit={handleCommit}
            onHover={noop}
            sampleText={sampleText}
            ptIsVehicle={shape.isVehicle === true}
            onOverflow={setOverflow}
          />
        ) : (
          <Box display="grid" placeItems="center" color="fg.muted">
            loading…
          </Box>
        )}

        {pendingShared && (
          <SharedEditDialog
            shared={pendingShared.shared}
            owner={boxSetName(boxSlot)}
            action={pendingShared.insert ? "add" : "change"}
            onCancel={() => {
              setPendingShared(undefined);
              // The refusal left the overlay showing a value no file has, so
              // it has to go back to what is on disk, not stay optimistic.
              setPending(new Map());
              awaitingRef.current = undefined;
              setStatus("cancelled");
              if (slug) {
                refresh(slug);
              }
            }}
            onConfirm={() => {
              const { edits, inverse, insert } = pendingShared;
              setPendingShared(undefined);
              if (insert && slug) {
                setStatus("saving…");
                void applyChange(slug, { op: "insert", ...insert }).then(
                  (ok) => {
                    setStatus(ok ? "saved" : "refused");
                  },
                );
                return;
              }
              void send(edits, inverse, { confirmShared: true });
            }}
            onFork={
              pendingShared.edits.length > 0
                ? () => {
                    const { edits, inverse } = pendingShared;
                    setPendingShared(undefined);
                    void send(edits, inverse, { fork: true });
                  }
                : undefined
            }
          />
        )}

        <SidePanel
          side="end"
          title="Settings"
          docked={settingsDocked}
          open={sheet === "settings"}
          onClose={closeSheet}
        >
          <CardShapePanel
            shape={shape}
            useNyxBorder={useNyxBorder}
            summary={describeSelection(shape, useNyxBorder)}
            useNyxInsert={useNyxInsert}
            useUBCrowns={useUBCrowns}
            onChange={setShape}
            onNyxBorderChange={setUseNyxBorder}
            onNyxInsertChange={setUseNyxInsert}
            onUBCrownsChange={setUseUBCrowns}
          />
          <SettingsPanel
            entries={settingList}
            values={inEffect?.frame ?? {}}
            layout={layout}
            borderColor={borderColor}
            borderState={overrideState.border}
            onBorderColorChange={setBorderColor}
            onChange={(entry, value) => {
              setSettingChoice({
                slug,
                values: withSetting(settingValues, entry, layout, value),
              });
            }}
          />
          <VStack align="stretch" gap="1" p="3" borderBottomWidth="1px">
            <HStack justify="space-between">
              <Text fontSize="xs" textTransform="uppercase" color="fg.muted">
                Sample text
              </Text>
              <ToolbarSelect
                label="Sample text"
                width="130px"
                value={preset}
                options={Object.keys(PRESETS).map((name) => ({
                  value: name,
                  label: `${name} text`,
                }))}
                onChange={(next) => {
                  setPreset(next);
                  applyPreset(next);
                }}
              />
            </HStack>
            {["power", "toughness"].map((key) => (
              <HStack key={key} gap="2">
                <Text fontSize="xs" color="fg.muted" w="80px" truncate>
                  {key}
                </Text>
                <Input
                  size="xs"
                  value={sampleText[key] ?? ""}
                  onChange={(event) => {
                    setField(key, event.target.value);
                  }}
                />
              </HStack>
            ))}
            {boxes
              .filter(({ key }) => isPreviewable(key) && key !== "pt")
              .map(({ key }) => key)
              .concat(
                boxes.some(({ key }) => key === "collectorInfo")
                  ? COLLECTOR_SAMPLE_KEYS
                  : [],
              )
              .map((key) => (
                <HStack key={key} gap="2">
                  <Text
                    fontSize="xs"
                    color="fg.muted"
                    w="80px"
                    truncate
                    title={key}
                  >
                    {key.replace(/^collector\./, "")}
                  </Text>
                  <Input
                    size="xs"
                    aria-label={`Sample ${key}`}
                    value={sampleText[key] ?? ""}
                    onChange={(event) => {
                      setField(key, event.target.value);
                    }}
                  />
                </HStack>
              ))}
            <Text fontSize="xs" color="fg.muted" mt="1">
              One line, at the size you authored — no wrapping, no mana symbols
              and no auto-shrink. Card Anvil shrinks the title around the mana
              cost and the type line around the set symbol, so a box flagged
              here may still fit there. Collector info is laid out line by line
              as Card Anvil lays it out, but its Gotham text and its symbols are
              drawn in stand-in faces, so their widths are close rather than
              exact.
            </Text>
          </VStack>
          {slug && view && knobSlots.length > 0 && (
            <KnobPanel
              slug={slug}
              payload={view}
              slots={knobSlots}
              editable={editable}
              onChange={(path, value) => {
                const before = atPath(view.frame, path);
                void send(
                  [{ path: [...path], value }],
                  typeof before === "number" || typeof before === "boolean"
                    ? [{ path: [...path], value: before }]
                    : [],
                );
              }}
            />
          )}

          {slug && boxSlot && (
            <Inspector
              slug={slug}
              boxKey={selected}
              box={selectedBox}
              basePath={boxSlot.path}
              state={overrideState}
              editable={editable}
              onChange={(key, field, value) => {
                commit(key, { [field]: value });
              }}
              onAdd={async (field, value) => {
                if (!slug || !selected) {
                  return false;
                }
                const insert = {
                  path: [...boxSlot.path, selected, field],
                  value,
                };
                const result = await postInsert(slug, insert);
                if (result.shared) {
                  setPendingShared({
                    // Only a plain value can be forked; an object is added or not.
                    edits:
                      typeof value === "object" ? [] : [{ ...insert, value }],
                    inverse: [],
                    shared: result.shared,
                    insert,
                  });
                  setStatus("shared — confirm");
                  return true;
                }
                if (!result.ok) {
                  showError(
                    `Couldn't add ${field}`,
                    result.rejected?.[0]?.detail ?? "The studio refused it.",
                  );
                }
                return result.ok;
              }}
              frame={payload?.frame}
              fontFamilies={fontFamilies}
            />
          )}
        </SidePanel>
      </Grid>
    </Grid>
  );
}

/** The toolbar button that opens a side panel's sheet, when the window has no room to dock it. */
function PanelToggle({
  icon,
  label,
  open,
  onToggle,
}: {
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly open: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <Button
      size="xs"
      variant={open ? "solid" : "outline"}
      aria-pressed={open}
      flexShrink="0"
      onClick={onToggle}
    >
      {icon}
      {label}
    </Button>
  );
}
