# Inquisitor agent instructions

## Always follow these rules

- **Get approval before creating files.** Propose each exact filename, including its extension, and explain its purpose. Wait for the owner's approval. When creating an approved file, update [InquisitorPlan.xlsx](InquisitorPlan.xlsx) and all affected documentation in the same task.
- **Protect AGENTS.md.** Change these instructions only when the owner explicitly requests the change or approves the proposed wording.
- **Keep the scope small.** Make the simplest change that satisfies the request. Ask before adding an unrequested feature, field, dependency, or abstraction.
- **Challenge constructively.** If the requested approach has a concrete risk or a simpler, safer option exists, explain the trade-off and recommend an approach.
- **State material assumptions.** Make assumptions visible when they could change the result. Ask the owner when resolving an ambiguity would change the scope or design.
- **Define how to verify substantial work.** Agree on or state what success looks like before starting. Check the result against those criteria before calling the work complete.
- **Agree on input and output types before building.** Before implementing or substantially restructuring a function, or starting a substantial feature, confirm with the owner what data comes in and what goes out. Identify the types, their fields and optionality where relevant, and any existing contract to reuse. If there is no input or no return value, say so. Record the agreed contract in the relevant design Markdown and the workbook's Input and Output columns.
- **Validate the design before building.** Use the [design-ready check](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#design-ready-check) for scope, types, inputs and outputs, logic, dependencies, and verification. Give the owner a short synthesis and update the workbook from In design to Design validated after approval. Build only after validation and authorization, unless the owner explicitly authorizes a specific step before validation.
- **Communicate briefly.** Lead with the result, decision, or blocker. Include the context needed to act.

## Choose a reading path

Start with the user's task and use the matching row below. Read further references when the task touches the decisions or contracts they own.

| Task | Start here | Read next when relevant |
| --- | --- | --- |
| Define or change the overall project design | [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) and **Main Plan** in [InquisitorPlan.xlsx](InquisitorPlan.xlsx). | Open the design documents for modules whose responsibilities, dependencies, or scope would change. Read `docs/Architecture.md` if it exists and applies. |
| Design one module or subsection | Open that module's detailed design in [DesignPerModule](InstructionForAI/DesignPerModule/) and its worksheet in the workbook. Use the module document as the starting point for the design. | Follow links for specific subsections or shared contracts the task touches. If the module has no design document yet, use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) to start the discussion and agree on the filename before creating it. |
| Design a handoff between modules | Open the detailed designs of the modules involved. | Use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) and the workbook's Main Plan if ownership or dependencies change. Consult [Modular architecture](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/modular-architecture.md) for boundaries and public APIs. |
| Design a user interface | Open the relevant module design for the workflow, data, and behavior. | Open an approved interface design when one exists. If it is missing, agree on the affected screens, user actions, and states with the owner before expanding the design. |
| Design an API, shared type, or data schema | Open the design of the module that owns the contract and inspect any existing contract. | Consult [Domain contracts](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/domain-contracts.md). Read the consumer's design when the contract crosses a module boundary. |
| Implement or modify backend or frontend code | Confirm that the relevant design is validated or the owner explicitly authorized this step before validation. Open [Build instructions](InstructionForAI/Architecture&CodePractices/BuildInstructions.md), the module design, and the closest README. Inspect the affected code, public contracts, and tests. For frontend implementation, also read the approved interface design when one exists. | Use the [engineering quality guide](InstructionForAI/Architecture&CodePractices/IngeneringQuality/SKILL.md) to select references for the task. For a significant TypeScript function, follow the [modular function architecture guide](InstructionForAI/Architecture&CodePractices/modular-function-architecture/SKILL.md) within the existing layers. |
| Review or verify a change | Read the agreed behavior in the relevant design, public contract, or acceptance criteria. | Consult [Behavioral testing](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/behavioral-testing.md) for behavior and [Architecture checks](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/architecture-checks.md) for dependency rules. The engineering quality guide also routes to guidance on effect separation and mutation testing. |
| Update design documentation or the workbook | Open [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#design-documentation) for documentation rules and its [Excel workbook structure](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#excel-workbook-structure) for worksheet conventions. | Open the module or subsection document for the design being recorded. Use the Markdown worksheet to trace document references when it reflects the current layout. |

[DesignPerModule](InstructionForAI/DesignPerModule/) is the home for the future detailed designs for Auspex Inquisitorius, Archivum Magnum, and Adeptus Financierum. Today it contains the global design. Add the module entry points and their subsection references as the owner approves them. The root [README](README.md) provides project orientation. Its Inquisitor 2 section provides historical context.

## Rules for every change

- Read applicable `AGENTS.md` files in scope, relevant documentation and project memory, and inspect public contracts and tests for the affected area. If instructions conflict, identify the conflict and follow the higher-priority instruction. Preserve established conventions unless there is a reason to change them.
- Read `.agents/memory/ProjectPlan.md` before making a change if it exists and consult other relevant memory notes when present. Keep `docs/Architecture.md`, when present and applicable, aligned with the project's actual boundaries and dependency rules.
- Write project documentation, instructions, memory, specifications, comments, and generated user-facing text in English unless the owner explicitly requests another language. Preserve identifiers, proper names, and external literals where compatibility requires them.

### Find the closest README

Before modifying a file, look for `README.md` in its parent directory. If there is none, walk toward the repository root and use the first README found. Read each distinct applicable README once. Read a README itself before editing it. If there is no README on that path, say so and consider whether one would help. The closest README supplements the applicable instructions, contracts, architecture, and tests.

### Keep documentation and checks current

- Record every approved design change in the workbook and the affected module or subsection Markdown in the same task.
- Update the closest README when the change makes it inaccurate or incomplete. Update the root README when the project's general organization or configuration changes. Update `.agents/memory/ProjectPlan.md` if it exists and records a decision that changed.
- Verify with the current project's documented commands when available. Before finishing, compare updated documentation with the result and report the checks run, any remaining limits, and any affected documentation that is still outdated.

### TypeScript conventions

- Use strict TypeScript for new backend and frontend code. Start each project-authored TypeScript file, including tests and `.tsx`, with a one-sentence English comment before imports that explains the file's purpose.
- Give each file one clear responsibility. Use descriptive names and explicit parameter and return types for exported functions. Let TypeScript infer obvious local types.
- Treat data read from files or APIs as `unknown` until checked. Use the existing JSON Schema when it defines the data. Avoid `any`.

### Type ownership

- **Project-wide types:** Define each type shared across the project once in the shared `main` module. Agree on the module's path when designing its first type.
- **Module-specific types:** Keep a `types/` folder directly under the root of each module that defines its own types, such as Archivum Magnum or Adeptus Financierum. Group definitions by purpose as they grow. If a type belongs to one module and another module uses it, import the owning module's definition.
- **Shared type documentation:** Document every shared type in its owning design Markdown and the relevant workbook inventory. Record its name, owner, purpose, and data shape, including required and optional fields when applicable. Reference that definition from consumers.
