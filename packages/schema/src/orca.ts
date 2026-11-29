export * as Orca from "./orca.js"

import { Schema } from "effect"
import { optional } from "./schema.js"
import { Project } from "./project.js"
import { SessionID } from "./session-id.js"

export const PlanID = Schema.String.pipe(Schema.brand("Orca.PlanID"), Schema.annotate({ identifier: "Orca.PlanID" }))
export type PlanID = typeof PlanID.Type

export const TaskID = Schema.String.pipe(Schema.brand("Orca.TaskID"), Schema.annotate({ identifier: "Orca.TaskID" }))
export type TaskID = typeof TaskID.Type

export const MessageID = Schema.String.pipe(
  Schema.brand("Orca.MessageID"),
  Schema.annotate({ identifier: "Orca.MessageID" }),
)
export type MessageID = typeof MessageID.Type

export const TaskStatus = Schema.Literals([
  "planned",
  "ready",
  "assigned",
  "running",
  "blocked",
  "review",
  "verified",
  "completed",
  "failed",
  "cancelled",
]).annotate({ identifier: "Orca.TaskStatus" })
export type TaskStatus = typeof TaskStatus.Type

export const PlanStatus = Schema.Literals(["draft", "active", "completed", "cancelled"]).annotate({
  identifier: "Orca.PlanStatus",
})
export type PlanStatus = typeof PlanStatus.Type

export const Priority = Schema.Literals(["low", "normal", "high", "critical"]).annotate({
  identifier: "Orca.Priority",
})
export type Priority = typeof Priority.Type

export const Role = Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())).annotate({
  identifier: "Orca.Role",
})
export type Role = typeof Role.Type

export const Assignment = Schema.Struct({
  agentID: Schema.String,
  role: Role,
  sessionID: optional(SessionID),
  assignedAt: Schema.Finite,
}).annotate({ identifier: "Orca.Assignment" })
export interface Assignment extends Schema.Schema.Type<typeof Assignment> {}

export const Task = Schema.Struct({
  id: TaskID,
  planID: PlanID,
  projectID: Project.ID,
  title: Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())),
  description: Schema.String,
  status: TaskStatus,
  priority: Priority,
  dependsOn: Schema.Array(TaskID),
  acceptanceCriteria: Schema.Array(Schema.String),
  assignment: optional(Assignment),
  worktree: optional(Schema.String),
  result: optional(Schema.String),
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).annotate({ identifier: "Orca.Task" })
export interface Task extends Schema.Schema.Type<typeof Task> {}

export const Plan = Schema.Struct({
  id: PlanID,
  projectID: Project.ID,
  title: Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())),
  objective: Schema.String,
  status: PlanStatus,
  taskIDs: Schema.Array(TaskID),
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).annotate({ identifier: "Orca.Plan" })
export interface Plan extends Schema.Schema.Type<typeof Plan> {}

export const Message = Schema.Struct({
  id: MessageID,
  planID: PlanID,
  taskID: optional(TaskID),
  from: Schema.String,
  to: Schema.Array(Schema.String),
  kind: Schema.Literals(["handoff", "decision", "finding", "blocker", "question", "status"]),
  content: Schema.String,
  createdAt: Schema.Finite,
}).annotate({ identifier: "Orca.Message" })
export interface Message extends Schema.Schema.Type<typeof Message> {}

export const Verification = Schema.Struct({
  taskID: TaskID,
  status: Schema.Literals(["passed", "failed", "skipped"]),
  check: Schema.String,
  summary: Schema.String,
  evidence: Schema.Array(Schema.String),
  verifiedAt: Schema.Finite,
}).annotate({ identifier: "Orca.Verification" })
export interface Verification extends Schema.Schema.Type<typeof Verification> {}
