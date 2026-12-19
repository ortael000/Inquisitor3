# Global project design

Design work is complete when the scope, data contracts, behavior, dependencies, and verification are clear enough to review together.

## Scope and approval

- Design the current version step by step with the project owner. Agree on the purpose and boundaries of a module before detailing its subsections. Use the design-ready check below before requesting approval to build.
- Treat earlier-version material as historical context. Carry a previous decision forward only when the owner confirms it for the current design.
- Follow the scope rules in [AGENTS.md](../../AGENTS.md): keep the design as simple as the agreed requirements allow, and ask before adding anything unrequested.
- Mark unresolved decisions as open. Keep proposals separate from approved design decisions.

## Design-ready check

Use this check for the specific feature, function, or module scope that will be built. Review the design Markdown.

1. **Purpose and scope.** State what the design should accomplish, who or what uses it, and the boundaries of this build.
2. **Inputs, outputs, and types.** Name the expected input and output types, link to their owning definitions, and describe fields, optionality, validation, and any units or formats that affect behavior. State when the feature has no input or no return value.
3. **Logic and behavior.** Describe how the feature works from entry point to result. Cover the important decision rules, side effects, and behavior for invalid input, missing data, or failures where relevant.
4. **Dependencies and ownership.** Identify the callers, modules, external services, and data stores involved. Explain each handoff and identify who owns the contract and any state that changes.
5. **Acceptance and verification.** Define what would demonstrate that the feature works. Include the main success case and the material edge cases. Identify any security, privacy, compatibility, or operational concern that could change the design.
6. **Open decisions and record.** Resolve anything that could change the approved behavior, data contract, dependencies, or verification. Offer improvements or safer options before building when they materially help. Keep proposals separate. Record the agreed decisions in the document that owns them, as described in [Documentation levels](#documentation-levels).

If a material point is open, keep the affected design's `Status:` line at **In design** and state what needs a decision. When the check is complete, give the owner a short synthesis covering the scope, input and output, behavior, dependencies, and how the work will be verified. State that you consider the design ready for approval and ask for approval. Set it to **Validated** only after the owner approves. If a material decision changes, return the affected scope to **In design** and review it again.

Start building after the design is validated and the owner authorizes implementation. The owner can explicitly authorize a named build step before validation. That exception applies to the authorized scope, and the design status still reflects whether the owner has validated it. Use [Build instructions](../../InstructionForAI/Architecture&CodePractices/BuildInstructions.md) for the implementation and verification steps.

## Languages and formats

Use TypeScript for new backend and frontend code, as specified in [AGENTS.md](../../AGENTS.md). Record the main implementation language in each module's design document. Ask the owner before using a different primary language. Record supporting formats or languages, such as SQL for queries or JSON for schemas, when the design adopts them. Write project documentation in English.

### Input, output, and type ownership

Agree on input and output types as step 2 of the [design-ready check](#design-ready-check). Follow [Type ownership](../../InstructionForAI/Architecture&CodePractices/BuildInstructions.md#type-ownership) for where types live and how shared types are documented.

## Engineering references

For significant TypeScript functions, follow the [modular function architecture guide](../../InstructionForAI/Architecture&CodePractices/modular-function-architecture/SKILL.md) within the existing layers. For wider engineering work, consult the [engineering quality guide](../../InstructionForAI/Architecture&CodePractices/IngeneringQuality/SKILL.md) and open the references that match the task.

## Design documentation

The design documents are a snapshot of the project as it stands: what is planned, what is in design, what the owner has validated, what is built, and what is tested. They are not a roadmap. Do not record next steps, priorities, schedules, or to-do items in them. An undecided point belongs in the **Open decisions** section of the design document that owns it, stated as what is undecided rather than as a task.

### Documentation levels

Each fact has one home: the most detailed level that owns it. Higher levels summarize it in a sentence or a name and link down to it. Record an approved design change at its home in the same task, then update a higher level only if what that level says is no longer true. A change inside one component usually stops at its component document.

| Level | Holds | Detail expected | Update when |
| --- | --- | --- | --- |
| Component document (`<Module>/<Component>.md`) | Everything decided about one component: types and fields, logic, failure behavior, dependencies, verification, and open decisions. | Full detail. The source of truth for the component. | Any decision about the component changes. |
| Module document (`<Module>/<Module>.md`) | Module purpose, Components table, public contract with The Emperor, decisions that span several components, module dependencies, and module-level open decisions. | One line per component. Full detail only for the public contract and cross-component decisions. | The component list, the public contract, or a cross-component decision changes. |
| Root README | Project objective, module overview, tools, and how to install and run the project once that exists. | One line per module. No component details. | A module is added, removed, or renamed, a module's purpose or external dependencies change, or the project's organization, configuration, or commands change. |

Do not copy fields, logic, or decisions to a higher level. Link to the document that owns them.

### Design folders and component template

Keep the detailed design for each module in its own folder under `InstructionForAI/DesignPerModule/`, for example `Auspex/`. The folder holds the module's entry document, named after the module (such as `Auspex/Auspex.md`), and one design document per component (such as `Auspex/CallFunctions.md`). The module document links to each component document from its Components table and keeps the decisions that span several components: purpose, public contract, and dependencies. Each component document records its own decisions. Confirm each filename with the owner before creating the file, following [AGENTS.md](../../AGENTS.md). Keep each document's Workbook ID on its `Status:` line so it can be matched with the Excel plan.

Start each component document from this template. Its sections follow the design-ready check, so a component is ready for approval when every section is complete. Write "Open" for a section that is not yet decided.

```markdown
# <Component> (<Module>)

Status: In design · Workbook ID: <ID> · Proposed folder: `<Module>/<Folder>/`
Module: [<Module>](<Module>.md)

## Purpose and scope
## Inputs, outputs, and types
## Logic and behavior
## Dependencies
## Verification
## Open decisions
```

## Status values

Every `Status:` line of a design document uses one of these values, in this order:

| Status | Meaning |
| --- | --- |
| In design | The design is being discussed and is not approved yet. |
| Validated | The owner approved the design. Use this status until the agreed scope is built, including while implementation is underway. |
| Built | The agreed implementation or deliverable exists. Verification is still pending. |
| Tested | The agreed implementation or deliverable passed its verification checks, including automated tests where specified. |

When only part of a component is built, keep the plain status value and state the scope next to it, for example `Status: Built · Scope: sentiment results`. A module stays **In design** while any of its components is still in design.

## Excel plan

[InquisitorPlan.xlsx](../../InquisitorPlan.xlsx) is a visual snapshot for the owner. Read or update it only when the owner asks, following the [Inquisitor plan workbook guide](InquisitorPlanGuide.md).
