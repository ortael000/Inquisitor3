# Educational example: a TypeScript function

This example shows one possible structure in a project that has adopted the skill. It does not impose a model, article type, or test framework on the host project.

```text
src/<domain>/<functionName>/
  main.ts
  types.ts
  index.ts
  main.test.ts
```

`types.ts` may define named contracts specific to this function:

```typescript
export interface RunTaskInput {
  readonly items: readonly TaskItem[];
  readonly dependencies: RunTaskDependencies;
}

export interface RunTaskOutput {
  readonly results: readonly TaskResult[];
}

export interface RunTaskDependencies {
  readonly load: (id: string) => Promise<TaskItem | undefined>;
}
```

Replace `TaskItem` and `TaskResult` with the domain's canonical contracts. Do not duplicate existing models.

`main.ts` contains the exported function and its small private helpers:

```typescript
import type { RunTaskInput, RunTaskOutput } from "./types.js";

export async function runTask(input: RunTaskInput): Promise<RunTaskOutput> {
  const results = await Promise.all(
    input.items.map(async (item) => {
      const current = await input.dependencies.load(item.id);
      return current === undefined ? item : current;
    }),
  );

  return { results };
}
```

Adapt the `.js` specifier to the actual module system; this example follows ESM/NodeNext. The body illustrates only an injected call and typed output, not a business rule.

`index.ts` defines the public surface:

```typescript
export { runTask } from "./main.js";
export type { RunTaskInput, RunTaskOutput } from "./types.js";
```

A test should verify observable behavior using an independent oracle and the repository's runner conventions. If the runner does not discover colocated tests, do not assume that it does; use the existing structure or adapt it within the authorized scope.
