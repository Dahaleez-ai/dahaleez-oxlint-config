import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"
import { componentSchema, registeredNames } from "../internal/components.ts"
import { forElements } from "../internal/elements.ts"
import { interactionContracts } from "../internal/interaction.ts"

export const registeredComponents: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require components used from public design modules to have a contract for their original export.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          publicModules: {
            type: "array",
            items: { type: "string", minLength: 1 },
          },
          components: { type: "array", items: componentSchema },
        },
      },
    ],
    messages: {
      missing:
        "Register the {{tag}} export from {{from}} in design components, or use a registered component.",
    },
  },
  createOnce(context) {
    const modules = new Map<string, Set<string>>()
    const visitor = forElements(context, ({ tag, from, node }) => {
      if (
        from === undefined ||
        (node.type === "CallExpression" &&
          tag !== "default" &&
          !/^[A-Z]/u.test(tag))
      ) {
        return
      }
      const registered = modules.get(from)
      if (registered && !registered.has(tag)) {
        context.report({ node, messageId: "missing", data: { tag, from } })
      }
    })
    return {
      ...visitor,
      before() {
        modules.clear()
        const sources = stringListOption(context, "publicModules") ?? []
        if (sources.length === 0) {
          return false
        }
        const components = interactionContracts(context)
        for (const from of sources) {
          modules.set(from, registeredNames(components, from))
        }
        return true
      },
    }
  },
})
