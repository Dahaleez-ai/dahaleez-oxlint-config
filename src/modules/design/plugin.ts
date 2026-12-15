import { definePlugin } from "@oxlint/plugins"
import type { Plugin } from "@oxlint/plugins"

import type { RulesOf } from "../../lib/types.ts"
import { designManifest } from "./manifest.ts"
import { animationDuration } from "./rules/animation-duration.ts"
import { applicationStyling } from "./rules/application-styling.ts"
import { ariaLabelNeedsRole } from "./rules/aria-label-needs-role.ts"
import { classnamePassthrough } from "./rules/classname-passthrough.ts"
import { closedVariants } from "./rules/closed-variants.ts"
import { completeTruncation } from "./rules/complete-truncation.ts"
import { componentBoundaries } from "./rules/component-boundaries.ts"
import { componentContracts } from "./rules/component-contracts.ts"
import { concentricRadius } from "./rules/concentric-radius.ts"
import { containOverlayScroll } from "./rules/contain-overlay-scroll.ts"
import { exitContent } from "./rules/exit-content.ts"
import { fontPreloadCrossorigin } from "./rules/font-preload-crossorigin.ts"
import { formOwnership } from "./rules/form-ownership.ts"
import { iconButtonLabel } from "./rules/icon-button-label.ts"
import { iconIdentity } from "./rules/icon-identity.ts"
import { iconSwap } from "./rules/icon-swap.ts"
import { imageNeedsName } from "./rules/image-needs-name.ts"
import { inertWhenInvisible } from "./rules/inert-when-invisible.ts"
import { inputAutocomplete } from "./rules/input-autocomplete.ts"
import { inputFontSize } from "./rules/input-font-size.ts"
import { interruptibleAnimation } from "./rules/interruptible-animation.ts"
import { labelInName } from "./rules/label-in-name.ts"
import { labelSelection } from "./rules/label-selection.ts"
import { lazyMotionFeatures } from "./rules/lazy-motion-features.ts"
import { letterSpacing } from "./rules/letter-spacing.ts"
import { loadingPlaceholder } from "./rules/loading-placeholder.ts"
import { maxBlur } from "./rules/max-blur.ts"
import { minHitArea } from "./rules/min-hit-area.ts"
import { minmaxFrTracks } from "./rules/minmax-fr-tracks.ts"
import { mutedAutoplay } from "./rules/muted-autoplay.ts"
import { noDanglingLabel } from "./rules/no-dangling-label.ts"
import { noDeadVariants } from "./rules/no-dead-variants.ts"
import { noForcedScrollbars } from "./rules/no-forced-scrollbars.ts"
import { noGlobalComponentStyles } from "./rules/no-global-component-styles.ts"
import { noHiddenFocusable } from "./rules/no-hidden-focusable.ts"
import { noHiddenLiveRegion } from "./rules/no-hidden-live-region.ts"
import { noIconGlyphs } from "./rules/no-icon-glyphs.ts"
import { noMeasureOnAnimated } from "./rules/no-measure-on-animated.ts"
import { noNumberInputForCodes } from "./rules/no-number-input-for-codes.ts"
import { noPasteBlock } from "./rules/no-paste-block.ts"
import { noPressWhenDisabled } from "./rules/no-press-when-disabled.ts"
import { noRawSvgColors } from "./rules/no-raw-svg-colors.ts"
import { noSquashedIcons } from "./rules/no-squashed-icons.ts"
import { noStaticStyles } from "./rules/no-static-styles.ts"
import { noStaticViewportHeight } from "./rules/no-static-viewport-height.ts"
import { noStretchedSticky } from "./rules/no-stretched-sticky.ts"
import { noTransitionAll } from "./rules/no-transition-all.ts"
import { noUnknownClasses } from "./rules/no-unknown-classes.ts"
import { noViewportWidth } from "./rules/no-viewport-width.ts"
import { noWeakenedLint } from "./rules/no-weakened-lint.ts"
import { overlayFitsViewport } from "./rules/overlay-fits-viewport.ts"
import { overlayLifetime } from "./rules/overlay-lifetime.ts"
import { pausableVideo } from "./rules/pausable-video.ts"
import { pointerCursor } from "./rules/pointer-cursor.ts"
import { preferAutoFill } from "./rules/prefer-auto-fill.ts"
import { preferMinSize } from "./rules/prefer-min-size.ts"
import { reducedMotionScroll } from "./rules/reduced-motion-scroll.ts"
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
import { stableLiveRegion } from "./rules/stable-live-region.ts"
import { stylesheetPolicy } from "./rules/stylesheet-policy.ts"
import { tabularNumerals } from "./rules/tabular-numerals.ts"
import { textContrast } from "./rules/text-contrast.ts"
import { textSwap } from "./rules/text-swap.ts"
import { touchActionOnDrag } from "./rules/touch-action-on-drag.ts"
import { transformOrigin } from "./rules/transform-origin.ts"
import { transitionCoversChange } from "./rules/transition-covers-change.ts"
import { uniqueLayoutId } from "./rules/unique-layout-id.ts"
import { useTokens } from "./rules/use-tokens.ts"
import { validTransitionList } from "./rules/valid-transition-list.ts"

const rules: RulesOf<typeof designManifest> = {
  "animation-duration": animationDuration,
  "application-styling": applicationStyling,
  "aria-label-needs-role": ariaLabelNeedsRole,
  "classname-passthrough": classnamePassthrough,
  "closed-variants": closedVariants,
  "complete-truncation": completeTruncation,
  "component-boundaries": componentBoundaries,
  "component-contracts": componentContracts,
  "concentric-radius": concentricRadius,
  "contain-overlay-scroll": containOverlayScroll,
  "exit-content": exitContent,
  "font-preload-crossorigin": fontPreloadCrossorigin,
  "form-ownership": formOwnership,
  "icon-button-label": iconButtonLabel,
  "icon-identity": iconIdentity,
  "icon-swap": iconSwap,
  "image-needs-name": imageNeedsName,
  "inert-when-invisible": inertWhenInvisible,
  "input-autocomplete": inputAutocomplete,
  "input-font-size": inputFontSize,
  "interruptible-animation": interruptibleAnimation,
  "label-in-name": labelInName,
  "label-selection": labelSelection,
  "lazy-motion-features": lazyMotionFeatures,
  "letter-spacing": letterSpacing,
  "loading-placeholder": loadingPlaceholder,
  "max-blur": maxBlur,
  "min-hit-area": minHitArea,
  "minmax-fr-tracks": minmaxFrTracks,
  "muted-autoplay": mutedAutoplay,
  "no-dangling-label": noDanglingLabel,
  "no-dead-variants": noDeadVariants,
  "no-forced-scrollbars": noForcedScrollbars,
  "no-global-component-styles": noGlobalComponentStyles,
  "no-hidden-focusable": noHiddenFocusable,
  "no-hidden-live-region": noHiddenLiveRegion,
  "no-icon-glyphs": noIconGlyphs,
  "no-measure-on-animated": noMeasureOnAnimated,
  "no-number-input-for-codes": noNumberInputForCodes,
  "no-paste-block": noPasteBlock,
  "no-press-when-disabled": noPressWhenDisabled,
  "no-raw-svg-colors": noRawSvgColors,
  "no-squashed-icons": noSquashedIcons,
  "no-static-styles": noStaticStyles,
  "no-static-viewport-height": noStaticViewportHeight,
  "no-stretched-sticky": noStretchedSticky,
  "no-transition-all": noTransitionAll,
  "no-unknown-classes": noUnknownClasses,
  "no-viewport-width": noViewportWidth,
  "no-weakened-lint": noWeakenedLint,
  "overlay-fits-viewport": overlayFitsViewport,
  "overlay-lifetime": overlayLifetime,
  "pausable-video": pausableVideo,
  "pointer-cursor": pointerCursor,
  "prefer-auto-fill": preferAutoFill,
  "prefer-min-size": preferMinSize,
  "reduced-motion-scroll": reducedMotionScroll,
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
  "stable-live-region": stableLiveRegion,
  "stylesheet-policy": stylesheetPolicy,
  "tabular-numerals": tabularNumerals,
  "text-contrast": textContrast,
  "text-swap": textSwap,
  "touch-action-on-drag": touchActionOnDrag,
  "transform-origin": transformOrigin,
  "transition-covers-change": transitionCoversChange,
  "unique-layout-id": uniqueLayoutId,
  "use-tokens": useTokens,
  "valid-transition-list": validTransitionList,
}

const plugin: Plugin = definePlugin({
  meta: { name: designManifest.name },
  rules,
})

export default plugin
