import { definePlugin } from "@oxlint/plugins"
import type { Plugin } from "@oxlint/plugins"

import type { RulesOf } from "../../lib/types.ts"
import { designManifest } from "./manifest.ts"
import { animationDuration } from "./rules/animation-duration.ts"
import { applicationStyling } from "./rules/application-styling.ts"
import { componentBoundaries } from "./rules/component-boundaries.ts"
import { componentContracts } from "./rules/component-contracts.ts"
import { concentricRadius } from "./rules/concentric-radius.ts"
import { containOverlayScroll } from "./rules/contain-overlay-scroll.ts"
import { exitContent } from "./rules/exit-content.ts"
import { formOwnership } from "./rules/form-ownership.ts"
import { iconIdentity } from "./rules/icon-identity.ts"
import { iconSwap } from "./rules/icon-swap.ts"
import { inputFontSize } from "./rules/input-font-size.ts"
import { interruptibleAnimation } from "./rules/interruptible-animation.ts"
import { labelSelection } from "./rules/label-selection.ts"
import { letterSpacing } from "./rules/letter-spacing.ts"
import { loadingPlaceholder } from "./rules/loading-placeholder.ts"
import { maxBlur } from "./rules/max-blur.ts"
import { minHitArea } from "./rules/min-hit-area.ts"
import { noForcedScrollbars } from "./rules/no-forced-scrollbars.ts"
import { noGlobalComponentStyles } from "./rules/no-global-component-styles.ts"
import { noIconGlyphs } from "./rules/no-icon-glyphs.ts"
import { noRawSvgColors } from "./rules/no-raw-svg-colors.ts"
import { noStaticStyles } from "./rules/no-static-styles.ts"
import { noStaticViewportHeight } from "./rules/no-static-viewport-height.ts"
import { noStretchedSticky } from "./rules/no-stretched-sticky.ts"
import { noUnknownClasses } from "./rules/no-unknown-classes.ts"
import { noViewportWidth } from "./rules/no-viewport-width.ts"
import { noWeakenedLint } from "./rules/no-weakened-lint.ts"
import { overlayLifetime } from "./rules/overlay-lifetime.ts"
import { pointerCursor } from "./rules/pointer-cursor.ts"
import { preferAutoFill } from "./rules/prefer-auto-fill.ts"
import { preferMinSize } from "./rules/prefer-min-size.ts"
import { registeredComponents } from "./rules/registered-components.ts"
import { requireBackgroundFallback } from "./rules/require-background-fallback.ts"
import { requireBackgroundRepeat } from "./rules/require-background-repeat.ts"
import { requireCustomScrollbar } from "./rules/require-custom-scrollbar.ts"
import { requireFlexMinSize } from "./rules/require-flex-min-size.ts"
import { requireFocusVisible } from "./rules/require-focus-visible.ts"
import { requireHoverAlternative } from "./rules/require-hover-alternative.ts"
import { requireImageFit } from "./rules/require-image-fit.ts"
import { requireMotionPreference } from "./rules/require-motion-preference.ts"
import { requireParent } from "./rules/require-parent.ts"
import { requireParts } from "./rules/require-parts.ts"
import { requireReadableClasses } from "./rules/require-readable-classes.ts"
import { requireScrollPadding } from "./rules/require-scroll-padding.ts"
import { requireVariableFallback } from "./rules/require-variable-fallback.ts"
import { requireVisibleFocus } from "./rules/require-visible-focus.ts"
import { requireWrapGap } from "./rules/require-wrap-gap.ts"
import { stylesheetPolicy } from "./rules/stylesheet-policy.ts"
import { tabularNumerals } from "./rules/tabular-numerals.ts"
import { textSwap } from "./rules/text-swap.ts"
import { transformOrigin } from "./rules/transform-origin.ts"
import { useTokens } from "./rules/use-tokens.ts"

const rules: RulesOf<typeof designManifest> = {
  "animation-duration": animationDuration,
  "application-styling": applicationStyling,
  "component-boundaries": componentBoundaries,
  "component-contracts": componentContracts,
  "concentric-radius": concentricRadius,
  "contain-overlay-scroll": containOverlayScroll,
  "exit-content": exitContent,
  "form-ownership": formOwnership,
  "icon-identity": iconIdentity,
  "icon-swap": iconSwap,
  "input-font-size": inputFontSize,
  "interruptible-animation": interruptibleAnimation,
  "label-selection": labelSelection,
  "letter-spacing": letterSpacing,
  "loading-placeholder": loadingPlaceholder,
  "max-blur": maxBlur,
  "min-hit-area": minHitArea,
  "no-forced-scrollbars": noForcedScrollbars,
  "no-global-component-styles": noGlobalComponentStyles,
  "no-icon-glyphs": noIconGlyphs,
  "no-raw-svg-colors": noRawSvgColors,
  "no-static-styles": noStaticStyles,
  "no-static-viewport-height": noStaticViewportHeight,
  "no-stretched-sticky": noStretchedSticky,
  "no-unknown-classes": noUnknownClasses,
  "no-viewport-width": noViewportWidth,
  "no-weakened-lint": noWeakenedLint,
  "overlay-lifetime": overlayLifetime,
  "pointer-cursor": pointerCursor,
  "prefer-auto-fill": preferAutoFill,
  "prefer-min-size": preferMinSize,
  "registered-components": registeredComponents,
  "require-background-fallback": requireBackgroundFallback,
  "require-background-repeat": requireBackgroundRepeat,
  "require-custom-scrollbar": requireCustomScrollbar,
  "require-flex-min-size": requireFlexMinSize,
  "require-focus-visible": requireFocusVisible,
  "require-hover-alternative": requireHoverAlternative,
  "require-image-fit": requireImageFit,
  "require-motion-preference": requireMotionPreference,
  "require-parent": requireParent,
  "require-parts": requireParts,
  "require-readable-classes": requireReadableClasses,
  "require-scroll-padding": requireScrollPadding,
  "require-variable-fallback": requireVariableFallback,
  "require-visible-focus": requireVisibleFocus,
  "require-wrap-gap": requireWrapGap,
  "stylesheet-policy": stylesheetPolicy,
  "tabular-numerals": tabularNumerals,
  "text-swap": textSwap,
  "transform-origin": transformOrigin,
  "use-tokens": useTokens,
}

const plugin: Plugin = definePlugin({
  meta: { name: designManifest.name },
  rules,
})

export default plugin
