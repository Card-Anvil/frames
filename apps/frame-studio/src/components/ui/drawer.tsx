import { DrawerRoot as SharedDrawerRoot } from "@cardanvil/studio-ui/drawer";
import type { ComponentProps } from "react";

import { keepHeader } from "#/layout";

export * from "@cardanvil/studio-ui/drawer";

/** The shared drawer, with the app's header kept usable while it's open (`keepHeader`). */
export function DrawerRoot(props: ComponentProps<typeof SharedDrawerRoot>) {
  return <SharedDrawerRoot persistentElements={keepHeader} {...props} />;
}
