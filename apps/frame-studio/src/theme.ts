import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { config } from "@cardanvil/studio-ui/theme";
import { defineSlotRecipe } from "@chakra-ui/react";
import { dialogAnatomy, drawerAnatomy } from "@chakra-ui/react/anatomy";

import { BELOW_HEADER } from "#/layout";

/**
 * Frame Studio's own layer over the theme every app shares (`@cardanvil/studio-ui/theme`). Like the shared
 * recipes, what goes here only adds to Chakra's own. The provider (`main.tsx`) and Storybook
 * (`.storybook/preview.tsx`) both use this system.
 */
const app = defineConfig({
  theme: {
    slotRecipes: {
      // Every dialog and drawer opens below the header, which stays usable (`keepHeader`,
      // `layout.ts`).
      dialog: defineSlotRecipe({
        slots: dialogAnatomy.keys(),
        base: { backdrop: BELOW_HEADER, positioner: BELOW_HEADER },
      }),
      drawer: defineSlotRecipe({
        slots: drawerAnatomy.keys(),
        base: { backdrop: BELOW_HEADER, positioner: BELOW_HEADER },
      }),
    },
  },
});

export const system = createSystem(defaultConfig, config, app);
