export * as Orca from "./orca.js"

import { Context, Effect, Layer, Schema } from "effect"
import { makeGlobalNode } from "@opencode/util/effect/app-node"
import { KV } from "./kv.js"
import { Orca as Contract } from "@opencode/schema/orca"

const PREFIX = "orca:v1:"
const key = {
  plan: (id: Contract.PlanID) => `${PREFIX}plan:${id}`,
  task: (id: Contract.TaskID) => `${PREFIX}task:${id}`,
  message: (id: Contract.MessageID) => `${PREFIX}message:${id}`,
  planTasks: (id: Contract.PlanID) => `${PREFIX}plan-tasks:${id}`,
  planMessages: (id: Contract.PlanID) => `${PREFIX}plan-messages:${id}`,
}

const decode = {
  plan: Schema.decodeUnknownSync(Contract.Plan),
  task: Schema.decodeUnknownSync(Contract.Task),
  message: Schema.decodeUnknownSync(Contract.Message),
  verification: Schema.decodeUnknownSync(Contract.Verification),
}

function id<T extends string>(prefix: string, schema: Schema.Schema<T>) {
  return Schema.decodeUnknownSync(schema)(`${prefix}_${crypto.randomUUID()}`)
}

export interface CreatePlanInput {
  readonly projectID: Contract.Plan["projectID"]
  readonly title: string
  readonly objective: string
}

export interface CreateTaskInput {
  readonly planID: Contract.PlanID
  readonly projectID: Contract.Task["projectID"]
  readonly title: string
  readonly description: string
  readonly priority?: Contract.Priority
  readonly dependsOn?: readonly Contract.TaskID[]
  readonly acceptanceCriteria?: readonly string[]
}

export interface Interface {
  readonly createPlan: (input: CreatePlanInput) => Effect.Effect<Contract.Plan>
  readonly getPlan: (planID: Contract.PlanID) => Effect.Effect<Contract.Plan | undefined>
  readonly listPlans: (projectID: Contract.Plan["projectID"]) => Effect.Effect<readonly Contract.Plan[]>
  readonly createTask: (input: CreateTaskInput) => Effect.Effect<Contract.Task>
  readonly getTask: (taskID: Contract.TaskID) => Effect.Effect<Contract.Task | undefined>
  readonly listTasks: (planID: Contract.PlanID) => Effect.Effect<readonly Contract.Task[]>
  readonly assignTask: (input: { taskID: Contract.TaskID; agentID: string; role: string; sessionID?: Contract.Assignment["sessionID"] }) => Effect.Effect<Contract.Task>
  readonly transitionTask: (input: { taskID: Contract.TaskID; status: Contract.TaskStatus; result?: string }) => Effect.Effect<Contract.Task>
  readonly addMessage: (input: Omit<Contract.Message, "id" | "createdAt">) => Effect.Effect<Contract.Message>
  readonly listMessages: (planID: Contract.PlanID) => Effect.Effect<readonly Contract.Message[]>
  readonly recordVerification: (input: Contract.Verification) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/Orca") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const kv = yield* KV.Service
    const read = <T>(storageKey: string, schema: (value: unknown) => T) =>
      Effect.gen(function* () {
        const value = yield* kv.get(storageKey)
        if (value === undefined) return undefined
        return yield* Effect.try({
          try: () => schema(value),
          catch: (error) => new Error(`Invalid persisted Orca record at ${storageKey}: ${String(error)}`),
        })
      })
    const write = (storageKey: string, value: unknown) =>
      kv.set(storageKey, JSON.parse(JSON.stringify(value)) as Schema.Json)
    const listTasksForPlan = (planID: Contract.PlanID) =>
      Effect.gen(function* () {
        const ids = yield* kv.get(key.planTasks(planID))
        if (!Array.isArray(ids)) return [] as Contract.Task[]
        const tasks = yield* Effect.forEach(ids.filter((value): value is string => typeof value === "string"), (value) =>
          read(key.task(value as Contract.TaskID), decode.task),
        )
        return tasks.filter((task): task is Contract.Task => !!task)
      })
    const append = (storageKey: string, value: string) =>
      Effect.gen(function* () {
        const current = yield* kv.get(storageKey)
        const values = Array.isArray(current) ? current.filter((item): item is string => typeof item === "string") : []
        if (!values.includes(value)) values.push(value)
        yield* kv.set(storageKey, values)
      })

    return Service.of({
      createPlan: Effect.fn("Orca.createPlan")(function* (input) {
        const now = Date.now()
        const plan = decode.plan({
          id: id("plan", Contract.PlanID),
          projectID: input.projectID,
          title: input.title,
          objective: input.objective,
          status: "active",
          taskIDs: [],
          createdAt: now,
          updatedAt: now,
        })
        yield* write(key.plan(plan.id), plan)
        return plan
      }),
      getPlan: Effect.fn("Orca.getPlan")(function* (planID) {
        return yield* read(key.plan(planID), decode.plan)
      }),
      listPlans: Effect.fn("Orca.listPlans")(function* (projectID) {
        const result = yield* kv.scan({ prefix: `${PREFIX}plan:`, limit: 1000 })
        const plans = yield* Effect.forEach(result.entries, (entry) => read(entry.key, decode.plan))
        return plans.filter((plan): plan is Contract.Plan => !!plan && plan.projectID === projectID)
      }),
      createTask: Effect.fn("Orca.createTask")(function* (input) {
        const plan = yield* read(key.plan(input.planID), decode.plan)
        if (!plan) return yield* Effect.fail(new Error("Orca plan not found"))
        if (input.projectID !== plan.projectID)
          return yield* Effect.fail(new Error("Task project must match its plan project"))
        const dependencies = [...(input.dependsOn ?? [])]
        const dependencyTasks: Contract.Task[] = []
        for (const dependency of dependencies) {
          const existing = yield* read(key.task(dependency), decode.task)
          if (!existing || existing.planID !== input.planID)
            return yield* Effect.fail(new Error(`Dependency ${dependency} does not belong to this plan`))
          dependencyTasks.push(existing)
        }
        const now = Date.now()
        const task = decode.task({
          id: id("task", Contract.TaskID),
          planID: input.planID,
          projectID: input.projectID,
          title: input.title,
          description: input.description,
          status: dependencyTasks.every((dependency) => dependency.status === "verified" || dependency.status === "completed")
            ? "ready"
            : "planned",
          priority: input.priority ?? "normal",
          dependsOn: dependencies,
          acceptanceCriteria: [...(input.acceptanceCriteria ?? [])],
          createdAt: now,
          updatedAt: now,
        })
        yield* write(key.task(task.id), task)
        const updated = decode.plan({ ...plan, taskIDs: [...plan.taskIDs, task.id], updatedAt: now })
        yield* write(key.plan(plan.id), updated)
        yield* append(key.planTasks(plan.id), task.id)
        return task
      }),
      getTask: Effect.fn("Orca.getTask")(function* (taskID) {
        return yield* read(key.task(taskID), decode.task)
      }),
      listTasks: Effect.fn("Orca.listTasks")(function* (planID) {
        return yield* listTasksForPlan(planID)
      }),
      assignTask: Effect.fn("Orca.assignTask")(function* (input) {
        const task = yield* read(key.task(input.taskID), decode.task)
        if (!task) return yield* Effect.fail(new Error("Orca task not found"))
        if (task.status !== "ready" && task.status !== "assigned")
          return yield* Effect.fail(new Error(`Cannot assign a task in ${task.status} state`))
        const updated = decode.task({
          ...task,
          status: "assigned",
          assignment: {
            agentID: input.agentID,
            role: input.role,
            ...(input.sessionID ? { sessionID: input.sessionID } : {}),
            assignedAt: Date.now(),
          },
          updatedAt: Date.now(),
        })
        yield* write(key.task(task.id), updated)
        return updated
      }),
      transitionTask: Effect.fn("Orca.transitionTask")(function* (input) {
        const task = yield* read(key.task(input.taskID), decode.task)
        if (!task) return yield* Effect.fail(new Error("Orca task not found"))
        const allowed: Record<Contract.TaskStatus, readonly Contract.TaskStatus[]> = {
          planned: ["ready", "cancelled", "failed"],
          ready: ["assigned", "cancelled", "failed"],
          assigned: ["running", "ready", "blocked", "cancelled", "failed"],
          running: ["blocked", "review", "ready", "cancelled", "failed"],
          blocked: ["ready", "assigned", "cancelled", "failed"],
          review: ["running", "ready", "failed"],
          verified: ["completed", "ready"],
          completed: [],
          failed: ["ready", "cancelled"],
          cancelled: [],
        }
        if (input.status !== task.status && !allowed[task.status].includes(input.status))
          return yield* Effect.fail(new Error(`Invalid Orca task transition: ${task.status} -> ${input.status}`))
        if ((input.status === "running" || input.status === "review") && !task.assignment)
          return yield* Effect.fail(new Error("A task must be assigned before execution or review"))
        if (input.status === "completed" && task.status !== "verified")
          return yield* Effect.fail(new Error("A task must be verified before completion"))
        const updated = decode.task({
          ...task,
          status: input.status,
          ...(input.result !== undefined ? { result: input.result } : {}),
          updatedAt: Date.now(),
        })
        yield* write(key.task(task.id), updated)
        if (input.status === "verified" || input.status === "completed") {
          const tasks = yield* listTasksForPlan(task.planID)
          for (const candidate of tasks) {
            if (candidate.status !== "planned" || !candidate.dependsOn.includes(task.id)) continue
            const dependencies = yield* Effect.forEach(candidate.dependsOn, (dependency) =>
              read(key.task(dependency), decode.task),
            )
            if (dependencies.every((dependency) => dependency?.status === "verified" || dependency?.status === "completed")) {
              const ready = decode.task({ ...candidate, status: "ready", updatedAt: Date.now() })
              yield* write(key.task(ready.id), ready)
            }
          }
        }
        return updated
      }),
      addMessage: Effect.fn("Orca.addMessage")(function* (input) {
        const now = Date.now()
        const message = decode.message({ ...input, id: id("message", Contract.MessageID), createdAt: now })
        const plan = yield* read(key.plan(message.planID), decode.plan)
        if (!plan) return yield* Effect.fail(new Error("Orca plan not found"))
        if (message.taskID) {
          const task = yield* read(key.task(message.taskID), decode.task)
          if (!task || task.planID !== message.planID)
            return yield* Effect.fail(new Error("Message task does not belong to its plan"))
        }
        yield* write(key.message(message.id), message)
        yield* append(key.planMessages(message.planID), message.id)
        return message
      }),
      listMessages: Effect.fn("Orca.listMessages")(function* (planID) {
        const ids = yield* kv.get(key.planMessages(planID))
        if (!Array.isArray(ids)) return []
        const messages = yield* Effect.forEach(ids.filter((value): value is string => typeof value === "string"), (value) =>
          read(key.message(value), decode.message),
        )
        return messages.filter((message): message is Contract.Message => !!message)
      }),
      recordVerification: Effect.fn("Orca.recordVerification")(function* (input) {
        const verification = decode.verification(input)
        const task = yield* read(key.task(verification.taskID), decode.task)
        if (!task) return yield* Effect.fail(new Error("Orca task not found"))
        if (task.status !== "review" && task.status !== "verified")
          return yield* Effect.fail(new Error("Verification is only valid for tasks in review"))
        yield* write(`${PREFIX}verification:${verification.taskID}:${verification.verifiedAt}`, verification)
        if (verification.status === "passed" && task.status === "review") {
          const updated = decode.task({ ...task, status: "verified", updatedAt: Date.now() })
          yield* write(key.task(task.id), updated)
          const tasks = yield* listTasksForPlan(task.planID)
          for (const candidate of tasks) {
            if (candidate.status !== "planned" || !candidate.dependsOn.includes(task.id)) continue
            const dependencies = yield* Effect.forEach(candidate.dependsOn, (dependency) =>
              read(key.task(dependency), decode.task),
            )
            if (dependencies.every((dependency) => dependency?.status === "verified" || dependency?.status === "completed")) {
              const ready = decode.task({ ...candidate, status: "ready", updatedAt: Date.now() })
              yield* write(key.task(ready.id), ready)
            }
          }
        }
        if (verification.status === "failed" && task.status === "review") {
          const updated = decode.task({ ...task, status: "ready", updatedAt: Date.now() })
          yield* write(key.task(task.id), updated)
        }
      }),
    })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [KV.node] })
