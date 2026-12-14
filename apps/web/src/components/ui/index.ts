/**
 * UI primitives: HeroUI v3 (the successor of NextUI), built on React Aria. Import from here so
 * the app has one place to swap or wrap a primitive.
 */
export {
  Alert,
  Button,
  Card,
  Checkbox,
  Chip,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Modal,
  NumberField,
  ProgressBar,
  Select,
  Separator,
  Skeleton,
  Spinner,
  Tabs,
  TextArea,
  TextField,
} from "@heroui/react";

/** Tones shared by chips / alerts / bars. */
export type Tone = "accent" | "danger" | "default" | "success" | "warning";

/** Class string of a HeroUI button, for router <Link>s that should look like buttons. */
export { buttonVariants } from "@heroui/styles";

/** Text-link look for router <Link>s. */
export const linkClass = "text-accent underline-offset-4 hover:underline";
