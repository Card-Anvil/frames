import {
  Box,
  Button,
  type ButtonProps,
  useBreakpointValue,
} from "@chakra-ui/react";
import { Tooltip } from "@cardanvil/studio-ui/tooltip";
import type { ReactNode, Ref } from "react";

export interface BarButtonProps extends Omit<ButtonProps, "children"> {
  /** What the button shows when there's no room for its label. */
  readonly icon: ReactNode;
  /** What it does: shown from `lg` up, and its name for screen readers at any width. */
  readonly label: string;
  /** Shown after the label, as a count, at any width. */
  readonly badge?: ReactNode;
  readonly ref?: Ref<HTMLButtonElement>;
}

/**
 * A button of the repository bar. From `lg` up there's room for every label; below, the button is
 * its icon, with the label kept as its name and shown in a tooltip. Drawer and dialog triggers
 * wrap it with `asChild`, so it takes their props and ref.
 */
export function BarButton({
  icon,
  label,
  badge,
  ref,
  ...rest
}: BarButtonProps) {
  const iconOnly = useBreakpointValue({ base: true, lg: false }) ?? false;
  return (
    <Tooltip content={label} disabled={!iconOnly} openDelay={400}>
      <Button
        ref={ref}
        size="sm"
        variant="ghost"
        flexShrink="0"
        px={{ lgDown: "2" }}
        {...rest}
      >
        {icon}
        <Box as="span" srOnly={{ lgDown: true }}>
          {label}
        </Box>
        {badge}
      </Button>
    </Tooltip>
  );
}
