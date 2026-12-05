# Global project design

Design work is complete when the scope, data contracts, behavior, dependencies, and verification are clear enough to review together.

## Scope and approval

- Design the current version step by step with the project owner. Agree on the purpose and boundaries of a module before detailing its subsections. Use the design-ready check below before requesting approval to build.
- Treat earlier-version material as historical context. Carry a previous decision forward only when the owner confirms it for the current design.
- Keep the design as simple as the agreed requirements allow. Avoid extrapolating beyond them or designing for hypothetical needs.
- Ask the owner before adding an unrequested feature, field, dependency, abstraction, or other design detail that changes scope. If it seems necessary, explain what it solves and wait for approval before including it.
- Mark unresolved decisions as open. Keep proposals separate from approved design decisions.

## Design-ready check

Use this check for the specific feature, function, or module scope that will be built. Review the design Markdown and the corresponding rows in [InquisitorPlan.xlsx](../../InquisitorPlan.xlsx).

1. **Purpose and scope.** State what the design should accomplish, who or what uses it, and the boundaries of this build.
2. **Inputs, outputs, and types.** Name the expected input and output types, link to their owning definitions, and describe fields, optionality, validation, and any units or formats that affect behavior. State when the feature has no input or no return value.
3. **Logic and behavior.** Describe how the feature works from entry point to result. Cover the important decision rules, side effects, and behavior for invalid input, missing data, or failures where relevant.
4. **Dependencies and ownership.** Identify the callers, modules, external services, and data stores involved. Explain each handoff and identify who owns the contract and any state that changes.
5. **Acceptance and verification.** Define what would demonstrate that the feature works. Include the main success case and the material edge cases. Identify any security, privacy, compatibility, or operational concern that could change the design.
6. **Open decisions and record.** Resolve anything that could change the approved behavior, data contract, dependencies, or verification. Offer improvements or safer options before building when they materially help. Keep proposals separate and record the agreed decisions in both the design and the workbook.

If a material point is open, keep the affected row **In design** and state what needs a decision. When the check is complete, give the owner a short synthesis covering the scope, input and output, behavior, dependencies, and how the work will be verified. State that you consider the design ready for approval and ask for approval. Set the affected workbook row to **Design validated** only after the owner approves. If a material decision changes, return the affected scope to **In design** and review it again.

Start building after the design is validated and the owner authorizes implementation. The owner can explicitly authorize a named build step before validation. That exception applies to the authorized scope, and the design status still reflects whether the owner has validated it. Use [Build instructions](../Architecture&CodePractices/BuildInstructions.md) for the implementation and verification steps.

## Languages and formats

Use TypeScript for new backend and frontend code, as specified in [AGENTS.md](../../AGENTS.md). Record the main implementation language in each module's design document and in its Main Plan entry once agreed. Ask the owner before using a different primary language. Record supporting formats or languages, such as SQL for queries or JSON for schemas, when the design adopts them. Write project documentation in English.

### Input, output, and type ownership

Before building a new or substantially reworked function, or a substantial feature, agree with the owner on the input and output data structures. Record the agreed contracts in the relevant design Markdown and the workbook's **Input** and **Output** columns.

Use the shared `main` module for project-wide types and a `types/` folder at the root of each module for its own types. Document shared types where they are owned and reference their definitions from consumers. Follow [Type ownership](../../AGENTS.md#type-ownership) for placement and documentation rules.

## Engineering references

For significant TypeScript functions, follow the [modular function architecture guide](../Architecture&CodePractices/modular-function-architecture/SKILL.md) within the existing layers. For wider engineering work, consult the [engineering quality guide](../Architecture&CodePractices/IngeneringQuality/SKILL.md) and open the references that match the task.

## Design documentation

Keep [InquisitorPlan.xlsx](../../InquisitorPlan.xlsx) and the affected Markdown design documents in sync. For every approved design change, update the relevant workbook rows and the Markdown for the affected module or subsection in the same task. Update the associated README when the change affects what it describes.

Keep the detailed design for each module in this directory. Use one Markdown document as the module's entry point and link to each subsection's Markdown as it is designed. Confirm each filename with the owner before creating the file, following [AGENTS.md](../../AGENTS.md). Record the subsection's responsibility, decisions, contracts, dependencies, and open questions as applicable. Use the same names, IDs, paths, and statuses as the workbook. The workbook is the project map. The Markdown explains the decisions and contracts in detail.

## Excel workbook structure

### Main Plan

Use one row per top-level module, major project area, or cross-module workflow that belongs in the overview. Put component and file details on the relevant module sheet. Describe dependencies in full sentences so a reader can follow them without looking up codes.

| Column | Content |
| --- | --- |
| ID | Stable identifier for the module, area, or workflow. |
| Category | Kind of entry, such as module or workflow. |
| Module or workflow | Agreed name of the top-level entry. |
| Purpose | What it is for, what it contains, and its agreed main language if applicable. |
| Dependencies and flow | Which modules or external services it relies on, why, and how information moves between them. |
| Status | Use In design until the owner approves the design, then Design validated. Advance implementation status when work starts or is built. |
| Next step or open decision | The next design step or the decision still needed. |
| Source | Repository-relative path to the relevant design Markdown when it exists. |

### Module worksheets

The starting workbook has one sheet each for Auspex Inquisitorius, Archivum Magnum, and Adeptus Financierum. Add rows as the owner agrees on elements to track, such as a function, type, schema, script, database, or document. A file can have more than one row if it owns several entries that need separate contracts or dependencies.

| Column | Content |
| --- | --- |
| Folder | First directory level below the module root. Leave it empty for a file directly under that root. |
| Subfolder | Second directory level below the module root. Leave it empty when absent. |
| Path | Full repository-relative path, including any deeper folders and the filename. Leave it empty until agreed. |
| Category | Element kind, such as Function, Type, Script, or Database. |
| Title | Agreed name of the element. Use the exact identifier when one exists. |
| Description | What the element does and when it is used. |
| Input | Data or arguments it receives and their types when agreed. |
| Output | Data or effects it produces and their types when agreed. |
| Depends on | Direct dependencies and the nature of each relationship, such as calls, reads, uses a type, or writes to. Use stable IDs alongside the names when useful for tracing or flowcharts. |
| Status | Use In design and Design validated for the design stage. Record implementation progress separately through the later status values in the same column. |
| ID | Stable identifier for cross-references, including when a title or path changes. |

### Markdown worksheet

Use one row per Markdown file used by the agent, or per referenced file whose availability needs to be tracked. The user's request is the starting point at Level 0. `AGENTS.md` is Level 1, and each step through the primary reading route adds one level. Place a document immediately below its parent or its preceding sibling’s branch. Put the primary parent first in **Referenced by** and record other links there and in **Points to**. Each document appears once.

| Column | Content |
| --- | --- |
| Level | Distance along the primary reading route, starting at Level 1 for `AGENTS.md`. |
| Document | Short name used to identify the file. |
| Repository path | Full repository-relative Markdown path. |
| Role | Type of document, such as repository instructions, design specification, README, or skill reference. |
| What it contains | Main subjects and responsibilities. |
| When the agent reads it | Task or rule that triggers a read, such as repository startup, an edit in scope, or work on a particular module. |
| Referenced by | Documents or rules that direct the agent to this file. |
| Points to | Markdown or other relevant resources this file identifies. |
| Availability and notes | Whether the file exists and any relevant scope or path notes. |
