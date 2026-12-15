import type { Context } from "@oxlint/plugins"

import { flag } from "./a11y-visibility.ts"
import type { UiElement } from "./elements.ts"

export const uncontrolledAutoplay = (
  context: Context,
  element: UiElement
): boolean =>
  element.tag === "video" &&
  element.from === undefined &&
  !element.opaque &&
  flag(
    context,
    element,
    element.props.has("autoPlay") ? "autoPlay" : "autoplay"
  ) === true &&
  flag(context, element, "controls") === false
