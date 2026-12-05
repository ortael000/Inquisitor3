---
name: modular-function-architecture
description: Optional convention for creating or restructuring a significant TypeScript function in an architecture that adopts function-per-folder organization. Do not migrate existing code without an explicit request.
---

# Modular function architecture (optional TypeScript convention)

Use this convention only if the repository adopts TypeScript and its existing architecture allows it. Follow repository instructions and layers first. Fixing a function body does not authorize moving files or changing its API.

## Choose the owning domain

Read instructions, canonical contracts, TypeScript configuration, public APIs, and relevant tests. Reuse existing models. In a layered architecture, place the function in its owning layer rather than flattening directories.

## Suggested organization

For a sufficiently substantial standalone function, one possible organization is:

```text
<domain>/<functionName>/
  main.ts       # implementation and private logic
  types.ts      # function-specific contracts, if needed
  index.ts      # deliberate public exports
  main.test.ts  # meaningful unit test, if test discovery supports it
```

This is a convention, not a requirement for trivial functions. Shared models remain in their owning domain. Inject effects through narrow contracts when that clarifies the logic.

## Exports and dependencies

Expose explicit names. Consumers import the domain's public API; private details remain internal. A function must not create a reverse dependency by importing its own barrel. Follow the actual module system and existing import conventions.

## Verify adoption

Use existing tools to check callers, APIs, contracts, observable cases, and test discovery. A directory structure is not a linter by itself. Do not change the repository's runner, dependencies, or architecture without separate authorization.

See the [function example](references/function-example.md). It is educational and does not replace project models.
