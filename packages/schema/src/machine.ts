export * as Machine from "./machine.js"

import { Schema } from "effect"

/** How the machine's worker is connected to this server. */
export const Transport = Schema.Struct({
  kind: Schema.Literals(["websocket", "iroh"]),
  path: Schema.optionalKey(Schema.Literals(["direct", "relayed"])),
  /** Round-trip time in milliseconds. */
  rtt: Schema.optionalKey(Schema.Number),
})
export interface Transport extends Schema.Schema.Type<typeof Transport> {}

export const Info = Schema.Struct({
  id: Schema.String,
  online: Schema.Boolean,
  /** Whether the machine has joined with its key. Until then it is known by name only. */
  paired: Schema.Boolean,
  /** Last reported by the worker's hello, while it is online. */
  os: Schema.optionalKey(Schema.String),
  arch: Schema.optionalKey(Schema.String),
  connection: Schema.optionalKey(Transport),
}).annotate({ identifier: "Machine.Info" })
export interface Info extends Schema.Schema.Type<typeof Info> {}

/** A URL the machine's worker can dial this server at. */
export const Reach = Schema.Struct({
  type: Schema.Literal("url"),
  url: Schema.String,
}).annotate({ identifier: "Machine.Reach" })
export interface Reach extends Schema.Schema.Type<typeof Reach> {}

/** A way a join string tells the worker to reach this server. `iroh` dials the join string's `home` key. */
export const InviteReach = Schema.Union([Reach, Schema.Struct({ type: Schema.Literal("iroh") })])
export type InviteReach = typeof InviteReach.Type

export const AddPayload = Schema.Struct({
  name: Schema.String,
  reach: Schema.Array(Reach),
  replace: Schema.optional(Schema.Boolean),
}).annotate({ identifier: "Machine.AddPayload" })
export interface AddPayload extends Schema.Schema.Type<typeof AddPayload> {}

export const Invite = Schema.Struct({
  name: Schema.String,
  join: Schema.String,
  expires: Schema.Int,
  reach: Schema.Array(InviteReach),
}).annotate({ identifier: "Machine.Invite" })
export interface Invite extends Schema.Schema.Type<typeof Invite> {}
