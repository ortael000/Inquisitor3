# Inquisitor agent instructions

## Always follow these rules

- **Get approval before creating files.** Propose each exact filename, including its extension, and explain its purpose. Wait for the owner's approval. When creating an approved file, update [InquisitorPlan.xlsx](InquisitorPlan.xlsx) and all affected documentation in the same task.
- **Protect AGENTS.md.** Change these instructions only when the owner explicitly requests the change or approves the proposed wording.
- **Keep the scope small.** Make the simplest change that satisfies the request. Ask before adding an unrequested feature, field, dependency, or abstraction.
- **Challenge constructively.** If the requested approach has a concrete risk or a simpler, safer option exists, explain the trade-off and recommend an approach.
- **State material assumptions.** Make assumptions visible when they could change the result. Ask the owner when resolving an ambiguity would change the scope or design.
- **Define how to verify substantial work.** Agree on or state what success looks like before starting. Check the result against those criteria before calling the work complete.
- **Agree on input and output types before building.** Before implementing or substantially restructuring a function, or starting a substantial feature, confirm with the owner what data comes in and what goes out. Identify the types, their fields and optionality where relevant, and any existing contract to reuse. If there is no input or no return value, say so. Record the agreed contract in the relevant design Markdown, and its type names in the workbook's Input and Output columns.
- **Validate the design before building.** Use the [design-ready check](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#design-ready-check) for scope, types, inputs and outputs, logic, dependencies, and verification. Give the owner a short synthesis and update the workbook from In design to Validated after approval. Build only after validation and authorization, unless the owner explicitly authorizes a specific step before validation.
- **Communicate briefly.** Lead with the result, decision, or blocker. Include the context needed to act.

## Choose a reading path

Start with the user's task and use the matching row below. Read further references when the task touches the decisions or contracts they own.

| Task | Start here | Read next when relevant |
| --- | --- | --- |
| Define or change the overall project design | [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) and **Main Plan** in [InquisitorPlan.xlsx](InquisitorPlan.xlsx). | Open the design documents for modules whose responsibilities, dependencies, or scope would change. Check the affected rows in [InquisitorPlan.xlsx](InquisitorPlan.xlsx). |
| Design one module or subsection | Open that module's detailed design in [DesignPerModule](InstructionForAI/DesignPerModule/) and its worksheet in the workbook. Use the module document as the starting point for the design. | Follow links for specific subsections or shared contracts the task touches. If the module has no design document yet, use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) to start the discussion and agree on the filename before creating it. |
| Design a handoff between modules | Open the detailed designs of the modules involved. | Use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) and the workbook's Main Plan if ownership or dependencies change. Consult [Modular architecture](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/modular-architecture.md) for boundaries and public APIs. |
| Design a user interface | Open the relevant module design for the workflow, data, and behavior. | Open an approved interface design when one exists. If it is missing, agree on the affected screens, user actions, and states with the owner before expanding the design. |
| Design an API, shared type, or data schema | Open the design of the module that owns the contract and inspect any existing contract. | Consult [Domain contracts](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/domain-contracts.md). Read the consumer's design when the contract crosses a module boundary. |
| Draft, write, or revise an Auspex sentiment analysis prompt | Read and follow [SentimentPromptWriting.md](InstructionForAI/DesignPerModule/Auspex/SentimentPromptWriting.md) before writing, including for drafts in chat. | Read the target sector's company list, the source registry, and the typed response contract as directed by the guide. |
| Implement or modify backend or frontend code | Confirm that the relevant design is validated or the owner explicitly authorized this step before validation. Open [Build instructions](InstructionForAI/Architecture&CodePractices/BuildInstructions.md), the module design, and the closest README. Inspect the affected code, public contracts, and tests. For frontend implementation, also read the approved interface design when one exists. | Use the [engineering quality guide](InstructionForAI/Architecture&CodePractices/IngeneringQuality/SKILL.md) to select references for the task. For a significant TypeScript function, follow the [modular function architecture guide](InstructionForAI/Architecture&CodePractices/modular-function-architecture/SKILL.md) within the existing layers. |
| Review or verify a change | Read the agreed behavior in the relevant design, public contract, or acceptance criteria. | Consult [Behavioral testing](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/behavioral-testing.md) for behavior and [Architecture checks](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/architecture-checks.md) for dependency rules. The engineering quality guide also routes to guidance on effect separation and mutation testing. |
| Update design documentation or the workbook | Open [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#documentation-levels) for what each document holds and when to update it, and its [Excel workbook structure](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#excel-workbook-structure) for worksheet conventions. | Open the module or subsection document for the design being recorded. Use the Markdown worksheet to trace document references when it reflects the current layout. |

[DesignPerModule](InstructionForAI/DesignPerModule/) holds one folder per module. Each folder contains the module's entry document and one design document per component: [The Emperor](InstructionForAI/DesignPerModule/TheEmperor/TheEmperor.md), [Shared](InstructionForAI/DesignPerModule/Shared/Shared.md), [Auspex](InstructionForAI/DesignPerModule/Auspex/Auspex.md), [Librarium](InstructionForAI/DesignPerModule/Librarium/Librarium.md), [Imperial Light](InstructionForAI/DesignPerModule/ImperialLight/ImperialLight.md), and [Adeptus Financiorum](InstructionForAI/DesignPerModule/AdeptusFinanciorum/AdeptusFinanciorum.md). To design or build a component, start from its module document and follow the link to the component's document. The root [README](README.md) provides project orientation.

## Rules for every change

- Read applicable `AGENTS.md` files in scope, relevant documentation and project memory, and inspect public contracts and tests for the affected area. If instructions conflict, identify the conflict and follow the higher-priority instruction. Preserve established conventions unless there is a reason to change them.
- Read the affected rows in [InquisitorPlan.xlsx](InquisitorPlan.xlsx) before making a change. Keep it aligned with the project's actual boundaries and dependency rules.
- Write project documentation, instructions, memory, specifications, comments, and generated user-facing text in English unless the owner explicitly requests another language. Preserve identifiers, proper names, and external literals where compatibility requires them.

### Find the closest README

Before modifying a file, look for `README.md` in its parent directory. If there is none, walk toward the repository root and use the first README found. Read each distinct applicable README once. Read a README itself before editing it. If there is no README on that path, say so and consider whether one would help. The closest README supplements the applicable instructions, contracts, architecture, and tests.

### Keep documentation and checks current

- **Keep design documentation and Excel in sync.** When you first document a tracked design or change its scope, contract, dependencies, or status, update the owning Markdown and the corresponding row in [InquisitorPlan.xlsx](InquisitorPlan.xlsx) in the same task. Keep the detailed design in Markdown and record its summary, design link, and current status in Excel. Use **In design**, **Validated**, **Built**, or **Tested**. When an item changes status, update its component’s counts in the same task. Follow the [Excel workbook structure](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#excel-workbook-structure) for what each worksheet and column holds.
- Update the module document and the READMEs when what they summarize changes. [Documentation levels](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#documentation-levels) defines what each level holds.
- Update the closest README when the change makes it inaccurate or incomplete. Update the root README when the project's general organization or configuration changes. Update [InquisitorPlan.xlsx](InquisitorPlan.xlsx) if it records a decision that changed.
- Verify with the current project's documented commands when available. Before finishing, compare updated documentation with the result and report the checks run, any remaining limits, and any affected documentation that is still outdated.

### TypeScript conventions

- Use strict TypeScript for new backend and frontend code. Start each project-authored TypeScript file, including tests and `.tsx`, with a one-sentence English comment before imports that explains the file's purpose.
- Give each file one clear responsibility. Use descriptive names and explicit parameter and return types for exported functions. Let TypeScript infer obvious local types.
- Treat data read from files or APIs as `unknown` until checked. Use the existing JSON Schema when it defines the data. Avoid `any`.

### Type ownership

- **Project-wide types and data:** Define each type shared across the project once in the Shared module (`backend/Shared/`), together with the data every module shares, such as the company and sector lists. Shared imports nothing from other modules and holds only types, constant data, and small pure helper functions in `Shared/Helpers/`, with no side effects and no Node-only dependency, so every module, including Imperial Light, can import it.
- **Module independence:** Modules do not depend on one another. Only The Emperor calls other modules. The one exception is Imperial Light, which calls only the MainApp API over HTTP. Every module may import Shared, which is a library rather than a called module. A module receives workflow-specific data as input. For sector sentiment batches, Auspex receives the sector and selects companies from the Shared company list.
- **Module-specific types:** A type used by more than one module lives in Shared. A module's own `types/` folder, directly under its root, holds only types used inside that module. Create it only when the module has such types, and group definitions by purpose as they grow.
- **Shared type documentation:** Document every shared type in its owning design Markdown and the relevant workbook inventory. Record its name, owner, purpose, and data shape, including required and optional fields when applicable. Reference that definition from consumers.
