import type { DeepReadonly } from "@cutticat/types"
import type { Declaration } from "../types.ts"
import type {
  RenderDefaultLocaleOptions,
  Renderer,
  RenderLoadMessagesOptions,
  RenderLocalesOptions,
  RenderMessagesTypeOptions,
  RenderNamespacesOptions,
} from "./Renderer.ts"

/**
 * Forwards every call to another renderer. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class CommentedRenderer extends ProxyRenderer {
 *   override renderLocales(options: DeepReadonly<RenderLocalesOptions>): Declaration {
 *     const declaration = super.renderLocales(options)
 *     return { ...declaration, toCode: resolve => `// Locales\n${declaration.toCode(resolve)}` }
 *   }
 * }
 *
 * const renderer = new CommentedRenderer(new TypeScriptRenderer())
 * ```
 */
export class ProxyRenderer implements Renderer {
  // Fields

  /** Renderer that receives every call. */
  protected readonly _renderer: Renderer

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param renderer - Renderer to forward the calls to.
   */
  constructor(renderer: Renderer) {
    this._renderer = renderer
  }

  // Methods

  /** @inheritdoc */
  renderLocales(options: DeepReadonly<RenderLocalesOptions>): Declaration {
    return this._renderer.renderLocales(options)
  }

  /** @inheritdoc */
  renderDefaultLocale(options: DeepReadonly<RenderDefaultLocaleOptions>): Declaration {
    return this._renderer.renderDefaultLocale(options)
  }

  /** @inheritdoc */
  renderNamespaces(options: DeepReadonly<RenderNamespacesOptions>): Declaration {
    return this._renderer.renderNamespaces(options)
  }

  /** @inheritdoc */
  renderLocaleType(options: DeepReadonly<RenderLocalesOptions>): Declaration {
    return this._renderer.renderLocaleType(options)
  }

  /** @inheritdoc */
  renderNamespaceType(options: DeepReadonly<RenderNamespacesOptions>): Declaration {
    return this._renderer.renderNamespaceType(options)
  }

  /** @inheritdoc */
  renderMessagesType(options: DeepReadonly<RenderMessagesTypeOptions>): Declaration {
    return this._renderer.renderMessagesType(options)
  }

  /** @inheritdoc */
  renderLoadMessages(options: DeepReadonly<RenderLoadMessagesOptions>): Declaration {
    return this._renderer.renderLoadMessages(options)
  }
}
