import {
  Avatar as ChakraAvatar,
  AvatarGroup as ChakraAvatarGroup,
} from "@chakra-ui/react";

type ImageProps = React.ImgHTMLAttributes<HTMLImageElement>;

export interface AvatarProps extends ChakraAvatar.RootProps {
  /** Whose: its initials show until the image loads, or if it doesn't. */
  name?: string;
  src?: string;
  srcSet?: string;
  loading?: ImageProps["loading"];
  icon?: React.ReactElement;
  fallback?: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
}

export function Avatar({
  ref,
  name,
  src,
  srcSet,
  loading,
  icon,
  fallback,
  children,
  ...rest
}: AvatarProps) {
  return (
    <ChakraAvatar.Root ref={ref} {...rest}>
      <ChakraAvatar.Fallback name={name}>
        {icon ?? fallback}
      </ChakraAvatar.Fallback>
      <ChakraAvatar.Image src={src} srcSet={srcSet} loading={loading} />
      {children}
    </ChakraAvatar.Root>
  );
}

export const AvatarGroup = ChakraAvatarGroup;
