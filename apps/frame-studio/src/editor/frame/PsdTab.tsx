import {
  Badge,
  Box,
  Button,
  Code,
  HStack,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText, showError } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuFileImage, LuLayers, LuPlay, LuWandSparkles } from "react-icons/lu";

import { api } from "#/api";
import { sidecar } from "#/sidecar";
import type { PsdRecipeInfo, PsdRunResult, PsdStep } from "#/sidecarProtocol";

export interface PsdTabProps {
  readonly slug: string;
  readonly editable: boolean;
}

const STEPS: readonly {
  readonly step: PsdStep;
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly needsPsd: boolean;
  readonly help: string;
}[] = [
  {
    step: "layers",
    label: "Read its layers",
    icon: <LuLayers />,
    needsPsd: true,
    help: "Writes layers.json, which the recipe's layer paths come from.",
  },
  {
    step: "export",
    label: "Export the renders",
    icon: <LuPlay />,
    needsPsd: true,
    help: "Renders each layer combination the recipe lists.",
  },
  {
    step: "assets",
    label: "Build the art",
    icon: <LuWandSparkles />,
    needsPsd: false,
    help: "Cuts the frame's sheets, crops and masks from the renders, and drafts its boxes.",
  },
];

/**
 * Building a frame's art from a layered Photoshop template, such as a Proxyshop one: the
 * repository's `frame-kit psd`, one step at a time. A recipe beside the frame says which layers
 * make which art; the psd-import skill helps write it. Reading layers and exporting need
 * Photoshop on Windows.
 */
export function PsdTab({ slug, editable }: PsdTabProps) {
  const [recipes, setRecipes] = useState<readonly PsdRecipeInfo[]>();
  const [psd, setPsd] = useState<string>();
  const [running, setRunning] = useState<PsdStep>();
  const [result, setResult] = useState<PsdRunResult & { step: PsdStep }>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let live = true;
    sidecar.psdRecipes().then(
      (found) => {
        if (live) {
          setRecipes(found);
        }
      },
      (error: unknown) => {
        if (live) {
          setFailure(errorText(error));
        }
      },
    );
    return () => {
      live = false;
    };
    // Recipes are the repository's, not the frame's: one look is enough.
  }, []);

  const recipe = recipes?.find((entry) => entry.slug === slug);

  const start = async () => {
    try {
      const file = await sidecar.createPsdRecipe(slug);
      setRecipes([...(recipes ?? []), { slug, file, frame: slug, renders: 0 }]);
    } catch (error) {
      showError("Couldn't start a recipe", error);
    }
  };

  const choosePsd = async () => {
    try {
      const file = await api.chooseFile("The Photoshop template", "Photoshop", [
        ".psd",
        ".psb",
      ]);
      if (file !== null) {
        setPsd(file);
      }
    } catch (error) {
      showError("Couldn't open the file picker", error);
    }
  };

  const run = async (step: PsdStep) => {
    if (!recipe) {
      return;
    }
    setRunning(step);
    setResult(undefined);
    try {
      const next = await sidecar.runPsd({
        recipe: recipe.file,
        step,
        ...(psd === undefined ? {} : { psd }),
      });
      setResult({ ...next, step });
    } catch (error) {
      setResult({ ok: false, output: errorText(error), step });
    } finally {
      setRunning(undefined);
    }
  };

  if (failure !== undefined) {
    return (
      <Text fontSize="sm" color="fg.error">
        Couldn&apos;t look for recipes: {failure}
      </Text>
    );
  }
  if (recipes === undefined) {
    return (
      <Text fontSize="sm" color="fg.muted">
        Looking for a recipe…
      </Text>
    );
  }
  if (!recipe) {
    return (
      <Stack gap="3" align="start">
        <Text fontSize="sm">
          This frame has no PSD recipe. A recipe says which of a template&apos;s
          layers make which of the frame&apos;s art.
        </Text>
        <Button size="sm" disabled={!editable} onClick={() => void start()}>
          Start a recipe
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="4">
      <Field
        label="Recipe"
        helperText="Edit it in your editor; the psd-import skill knows how to write one."
      >
        <HStack gap="2">
          <Code>{recipe.file}</Code>
          <Badge size="sm">
            {recipe.renders} {recipe.renders === 1 ? "render" : "renders"}
          </Badge>
        </HStack>
      </Field>
      <Field
        label="Template"
        helperText="Photoshop opens it to read and export its layers."
      >
        <HStack gap="2" w="full">
          <Text
            fontSize="sm"
            flex="1"
            truncate
            title={psd}
            color={psd ? undefined : "fg.muted"}
          >
            {psd?.split(/[\\/]/).pop() ?? "None chosen"}
          </Text>
          <Button size="xs" variant="outline" onClick={() => void choosePsd()}>
            <LuFileImage />
            Choose…
          </Button>
        </HStack>
      </Field>
      <Stack gap="2">
        {STEPS.map(({ step, label, icon, needsPsd, help }) => (
          <HStack key={step} gap="3">
            <Button
              size="sm"
              variant="outline"
              w="44"
              justifyContent="start"
              disabled={
                !editable ||
                running !== undefined ||
                (needsPsd && psd === undefined)
              }
              loading={running === step}
              onClick={() => void run(step)}
            >
              {icon}
              {label}
            </Button>
            <Text fontSize="xs" color="fg.muted">
              {help}
            </Text>
          </HStack>
        ))}
      </Stack>
      {result && (
        <Stack gap="1">
          <HStack>
            <Badge colorPalette={result.ok ? "green" : "red"}>
              {result.ok ? "done" : "failed"}
            </Badge>
            <Text fontSize="xs" color="fg.muted">
              {STEPS.find((entry) => entry.step === result.step)?.label}
            </Text>
          </HStack>
          <Box
            as="pre"
            fontSize="xs"
            fontFamily="mono"
            p="2"
            bg="bg.muted"
            rounded="l2"
            maxH="64"
            overflow="auto"
            whiteSpace="pre-wrap"
          >
            {result.output.trim() === "" ? "(no output)" : result.output}
          </Box>
        </Stack>
      )}
    </Stack>
  );
}
