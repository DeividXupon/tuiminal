import { isMap, isNode, isScalar, isSeq, visit, type Document, type Node } from "yaml"
import {
  planShortcutMigration,
  shortcutBindingKeys,
  type LegacyShortcutSource,
  type ShortcutMigrationMove,
} from "../keyboard/action-migration"
import type { ShortcutTool } from "../keyboard/action-types"

function nodeComments(node: unknown): string[] {
  if (!isNode(node)) return []
  const comments = [node.commentBefore, node.comment].filter((value): value is string =>
    Boolean(value),
  )
  if (isSeq(node)) comments.push(...node.items.flatMap(nodeComments))
  if (isMap(node))
    comments.push(
      ...node.items.flatMap(({ key, value }) => [...nodeComments(key), ...nodeComments(value)]),
    )
  return comments
}

function sourcePair(document: Document, source: LegacyShortcutSource) {
  const context = document.getIn(["shortcuts", source.context], true)
  return isMap(context)
    ? context.items.find(({ key }) =>
        isScalar(key) ? String(key.value) === source.key : key === source.key,
      )
    : undefined
}

function replacementNode(document: Document, move: ShortcutMigrationMove, raw: unknown) {
  const comments: string[] = []
  const values: Node[] = []
  for (const source of move.sources) {
    const pair = sourcePair(document, source)
    if (!pair) continue
    comments.push(...nodeComments(pair.key), ...nodeComments(pair.value))
    if (isNode(pair.value)) values.push(pair.value)
  }
  const first = values[0]
  const source = move.sources[0]
  const original = source
    ? (raw as Record<string, Record<string, unknown>>)[source.context]?.[source.key]
    : undefined
  const originalKeys = source
    ? shortcutBindingKeys(original, `shortcuts.${source.context}.${source.key}`)
    : []
  const sameValue =
    originalKeys.length === move.value.length &&
    originalKeys.every((key, index) => key === move.value[index])
  if (values.length === 1 && first && sameValue) {
    const node = first.clone()
    const keyComments = comments.slice(0, comments.length - nodeComments(first).length)
    if (keyComments.length)
      node.commentBefore = [...keyComments, node.commentBefore].filter(Boolean).join("\n")
    return node
  }
  const node = document.createNode(move.value)
  if (comments.length) node.commentBefore = comments.join("\n")
  return node
}

/** A renamed or combined source may remove an anchor or move before its definition. */
function preserveAliasedValues(document: Document, sources: LegacyShortcutSource[]) {
  const moved = new Set<Node>()
  for (const source of sources) {
    const pair = sourcePair(document, source)
    for (const node of [pair?.key, pair?.value])
      if (isNode(node))
        visit(node, {
          Node: (_, child) => {
            moved.add(child)
          },
        })
  }
  visit(document, {
    Alias: (_, alias) => {
      const target = alias.resolve(document)
      if (!moved.has(alias) && (!target || !moved.has(target))) return
      const replacement = document.createNode(alias.toJS(document, { maxAliasCount: 100 }))
      if (alias.comment !== undefined) replacement.comment = alias.comment
      if (alias.commentBefore !== undefined) replacement.commentBefore = alias.commentBefore
      if (alias.spaceBefore !== undefined) replacement.spaceBefore = alias.spaceBefore
      return replacement
    },
  })
}

/** Keep comments and aliased values when a binding moves to a different file. */
export function removeShortcutDocumentEntries(document: Document, sources: LegacyShortcutSource[]) {
  preserveAliasedValues(document, sources)
  for (const source of sources) {
    const context = document.getIn(["shortcuts", source.context], true)
    if (!isMap(context)) continue
    const pair = sourcePair(document, source)
    const comments = pair ? [...nodeComments(pair.key), ...nodeComments(pair.value)] : []
    if (comments.length) context.comment = [context.comment, ...comments].filter(Boolean).join("\n")
    document.deleteIn(["shortcuts", source.context, source.key])
  }
}

/** Edit document nodes, keeping unrelated YAML and the comments on renamed entries. */
export function migrateShortcutDocument(document: Document, tool: ShortcutTool): boolean {
  if (!document.hasIn(["shortcuts"])) return false
  const raw = document.toJS({ maxAliasCount: 100 }) as { shortcuts: unknown }
  const { moves, removed } = planShortcutMigration(tool, raw.shortcuts)
  if (!moves.length && !removed.length) return false
  preserveAliasedValues(document, [...moves.flatMap((move) => move.sources), ...removed])
  const replacements = moves.map((move) => ({
    move,
    node: replacementNode(document, move, raw.shortcuts),
  }))
  for (const { move } of replacements)
    for (const source of move.sources) document.deleteIn(["shortcuts", source.context, source.key])
  for (const { move, node } of replacements)
    document.setIn(["shortcuts", move.context, move.action], node)
  removeShortcutDocumentEntries(document, removed)
  return true
}
