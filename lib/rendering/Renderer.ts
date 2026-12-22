import type { DeepReadonly } from "@cutticat/types"
import type { CatalogRef, Declaration, NamespaceRef } from "../types.ts"

/** Options for {@link Renderer.renderLocales} and {@link Renderer.renderLocaleType}. */
export type RenderLocalesOptions = {
  /** Name of the constant or the type. */
  name: string
  /** Locales in output order, at least one. */
  locales: string[]
}

/** Options for {@link Renderer.renderDefaultLocale}. */
export type RenderDefaultLocaleOptions = {
  /** Name of the constant. */
  name: string
  /** The default locale. */
  locale: string
}

/** Options for {@link Renderer.renderNamespaces} and {@link Renderer.renderNamespaceType}. */
export type RenderNamespacesOptions = {
  /** Name of the constant or the type. */
  name: string
  /** Path segments of every namespace, in output order, at least one. */
  namespaces: string[][]
}

/** Options for {@link Renderer.renderMessagesType}. */
export type RenderMessagesTypeOptions = {
  /** Name of the type. */
  name: string
  /** Catalogs of a single locale, in output order. The type is based on their messages. */
  catalogs: NamespaceRef[]
}

/** Options for {@link Renderer.renderLoadMessages}. */
export type RenderLoadMessagesOptions = {
  /** Name of the function. */
  name: string
  /** Name of the type of a locale. */
  localeTypeName: string
  /** Name of the type of all messages. */
  messagesTypeName: string
  /**
   * Catalogs of every locale. Every locale must have the same namespaces: the caller checks it, the
   * renderer does not.
   */
  catalogs: CatalogRef[]
}

/** Renders the generated module, one declaration at a time. */
export type Renderer = {
  /**
   * Renders the constant with the supported locales.
   *
   * @param options - Name and locales.
   * @returns Declaration without dependencies.
   */
  renderLocales(options: DeepReadonly<RenderLocalesOptions>): Declaration

  /**
   * Renders the constant with the default locale.
   *
   * @param options - Name and locale.
   * @returns Declaration without dependencies.
   */
  renderDefaultLocale(options: DeepReadonly<RenderDefaultLocaleOptions>): Declaration

  /**
   * Renders the constant with the namespaces.
   *
   * @param options - Name and namespaces.
   * @returns Declaration without dependencies.
   */
  renderNamespaces(options: DeepReadonly<RenderNamespacesOptions>): Declaration

  /**
   * Renders the type of a supported locale.
   *
   * @param options - Name and locales.
   * @returns Declaration without dependencies.
   */
  renderLocaleType(options: DeepReadonly<RenderLocalesOptions>): Declaration

  /**
   * Renders the type of a namespace.
   *
   * @param options - Name and namespaces.
   * @returns Declaration without dependencies.
   */
  renderNamespaceType(options: DeepReadonly<RenderNamespacesOptions>): Declaration

  /**
   * Renders the type of all messages of a locale, nested by namespace.
   *
   * @param options - Name and catalogs of a single locale.
   * @returns Declaration without dependencies.
   */
  renderMessagesType(options: DeepReadonly<RenderMessagesTypeOptions>): Declaration

  /**
   * Renders the function that loads all messages of a locale.
   *
   * The code must compile even when a locale lacks some keys of the messages type: finding them
   * is up to the caller.
   *
   * @param options - Names and catalogs of every locale.
   * @returns Declaration that depends on both types.
   */
  renderLoadMessages(options: DeepReadonly<RenderLoadMessagesOptions>): Declaration
}
