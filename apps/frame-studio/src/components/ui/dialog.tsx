import { DialogRoot as SharedDialogRoot } from "@cardanvil/studio-ui/dialog";
import type { ComponentProps } from "react";

import { keepHeader } from "#/layout";

export * from "@cardanvil/studio-ui/dialog";

/** The shared dialog, with the app's header kept usable while it's open (`keepHeader`). */
export function DialogRoot(props: ComponentProps<typeof SharedDialogRoot>) {
  return <SharedDialogRoot persistentElements={keepHeader} {...props} />;
}
