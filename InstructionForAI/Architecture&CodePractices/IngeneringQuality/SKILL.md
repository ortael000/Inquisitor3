---
name: engineering-quality
description: Guidance for modular design, domain contracts, effect separation, behavioral testing, and architecture checks. Load only references relevant to the task.
---

# Software quality practices

Apply relevant principles to requested changes; the associated references are part of this skill.

## Workflow

Read applicable instructions, relevant memory, current architecture, public APIs, contracts, and tests for the affected scope. Identify existing rules before proposing new ones. Make the smallest coherent change authorized by the request. Use available checks appropriate to the risk. Examples, directory structures, scores, languages, and tools in a guide are not requirements unless the project adopts them.

### Before building

Use the [design-ready check](../../DesignPerModule/GlobalProjectDesign.md#design-ready-check) and confirm authorization for the requested build scope. Begin with a validated design unless the owner explicitly authorizes a specific step before validation. Follow [Build instructions](../BuildInstructions.md) and verify the result against the agreed acceptance criteria.

## Choosing references

| Task | Reference |
|---|---|
| Module boundaries, dependencies, APIs, or documentation | [Modular architecture](references/modular-architecture.md) |
| Separate business rules and effects; inject services or repositories | [Pure use cases](references/pure-use-cases.md) |
| Types, runtime validation, and shared schemas | [Domain contracts](references/domain-contracts.md) |
| Verify behavior, boundaries, errors, and adapters | [Behavioral testing](references/behavioral-testing.md) |
| Assess test quality for critical rules | [Mutation test quality](references/mutation-test-quality.md) |
| Enforce import, layer, cycle, or generation rules | [Architecture checks](references/architecture-checks.md) |

Combine references when a change touches multiple responsibilities. Mutation testing and automated architecture checks are targeted options, not requirements for every change.

## Reporting

Describe the behavior or boundary changed, the checks actually run, and remaining limitations. Distinguish existing checks, proposals, and manual inspection. Passing tests do not prove a complete correction.
