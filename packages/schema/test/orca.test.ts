import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { Orca } from "../src/orca.js"

const task = {
  id: "task_1",
  planID: "plan_1",
  projectID: "project_1",
  title: "Implement task scheduler",
  description: "Create dependency-aware scheduling for engineering tasks.",
  status: "ready",
  priority: "high",
  dependsOn: [],
  acceptanceCriteria: ["Tasks wait until dependencies are complete."],
  createdAt: 100,
  updatedAt: 100,
} as const

describe("Orca.Task", () => {
  test("decodes a valid task and omits undefined optional fields when encoded", () => {
    const decoded = Schema.decodeUnknownSync(Orca.Task)(task)
    expect(Schema.encodeSync(Orca.Task)(decoded)).toEqual(task)
  })

  test("rejects an empty title", () => {
    expect(() => Schema.decodeUnknownSync(Orca.Task)({ ...task, title: "   " })).toThrow()
  })

  test("rejects unknown task states", () => {
    expect(() => Schema.decodeUnknownSync(Orca.Task)({ ...task, status: "waiting" })).toThrow()
  })

  test("requires assignment details to include a role and timestamp", () => {
    expect(() =>
      Schema.decodeUnknownSync(Orca.Task)({
        ...task,
        assignment: { agentID: "agent-1", role: "Backend Engineer" },
      }),
    ).toThrow()
  })
})

test("Orca.Message supports task-scoped handoffs and decisions", () => {
  const message = Schema.decodeUnknownSync(Orca.Message)({
    id: "message_1",
    planID: "plan_1",
    taskID: "task_1",
    from: "manager",
    to: ["backend-engineer", "qa-engineer"],
    kind: "handoff",
    content: "The API contract is ready for implementation.",
    createdAt: 100,
  })
  expect(message.kind).toBe("handoff")
  expect(Schema.encodeSync(Orca.Message)(message)).not.toHaveProperty("taskID", undefined)
})
