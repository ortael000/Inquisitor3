# Inquisitor agent instructions

## Always follow these rules

- **Get approval before changing files.** Before creating, modifying, deleting, or moving a file, explain what will change and why. For a new file, propose its exact filename, including its extension. Wait for the owner's approval. After an approved change, update the affected documentation in the same task.
- **Protect AGENTS.md.** Change these instructions only when the owner explicitly requests the change or approves the proposed wording.
- **Keep the scope small.** Make the simplest change that satisfies the request. Ask before adding an unrequested feature, field, dependency, or abstraction.
- **Name with blocks.** Build every new name from the [naming conventions](InstructionForAI/Architecture&CodePractices/NamingConventions.md). Ask the owner before using a word that is not in its vocabulary.
- **Challenge constructively.** If the requested approach has a concrete risk or a simpler, safer option exists, explain the trade-off and recommend an approach.
- **State material assumptions.** Make assumptions visible when they could change the result. Ask the owner when resolving an ambiguity would change the scope or design.
- **Define how to verify substantial work.** Agree on or state what success looks like before starting. Check the result against those criteria before calling the work complete.
- **Propose a commit after each finished piece of work.** When one coherent piece of work is done and checked, propose a commit with the branch name, the commit message and the list of files, and wait for the owner's approval. Never include `backend/.env.local`, databases, or backups. Pushing to GitHub always needs the owner's explicit approval.
- **Merge automatically only when the owner approved this rule (2026-12-19), for code, tests and docs only.** After the owner has approved the work, merge into `main` without asking again if both hold: `npm run typecheck` and `npm test` pass, and a separate reviewer agent finds no blocking problem. The reviewer must be a new agent that did not write the change, started with only the diff, the approved design and these rules. It checks that: the change matches the approved scope and nothing more; behavior follows the design and contracts; tests check real behavior; the architecture and naming rules are respected; docs are updated; no secret, database or backup is included. This never covers the real database, schema versions, migrations or stored values; secrets or keys; pushing to GitHub; or deletions. Those always need the owner's explicit approval first. If a check fails or the reviewer finds a blocking problem, do not merge; report it. After merging, report to the owner: branch, commit, files changed, checks run and results, the reviewer's verdict, and any non-blocking remarks.
- **Validate the design before building.** Before implementing or substantially restructuring a function, or starting a substantial feature, complete the [design-ready check](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#design-ready-check) with the owner, including the agreed input and output types, and get the owner's approval. Build only after approval, unless the owner explicitly authorizes a specific step first.
- **Communicate briefly.** Lead with the result, decision, or blocker. Include the context needed to act.

## Choose a reading path

Start with the user's task and use the matching row below. Read further references when the task touches the decisions or contracts they own.

| Task | Start here | Read next when relevant |
| --- | --- | --- |
| Define or change the overall project design | [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md). | Open the design documents for modules whose responsibilities, dependencies, or scope would change. |
| Design one module or subsection | Open that module's detailed design in [DesignPerModule](InstructionForAI/DesignPerModule/). Use the module document as the starting point for the design. | Follow links for specific subsections or shared contracts the task touches. If the module has no design document yet, use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) to start the discussion and agree on the filename before creating it. |
| Design a handoff between modules | Open the detailed designs of the modules involved. | Use [Global project design](InstructionForAI/DesignPerModule/GlobalProjectDesign.md) if ownership or dependencies change. Consult [Modular architecture](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/modular-architecture.md) for boundaries and public APIs. |
| Design a user interface | Open the relevant module design for the workflow, data, and behavior. | Open an approved interface design when one exists. If it is missing, agree on the affected screens, user actions, and states with the owner before expanding the design. |
| Design an API, shared type, or data schema | Open the design of the module that owns the contract and inspect any existing contract. | Consult [Domain contracts](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/domain-contracts.md). Read the consumer's design when the contract crosses a module boundary. |
| Draft, write, or revise an Auspex sentiment analysis prompt | Read and follow [SentimentPromptWriting.md](InstructionForAI/DesignPerModule/Auspex/SentimentPromptWriting.md) before writing, including for drafts in chat. | Read the target sector's company list, the source registry, and the typed response contract as directed by the guide. |
| Draft, write, or revise an Auspex news collection prompt | Read and follow [NewsPromptWriting.md](InstructionForAI/DesignPerModule/Auspex/NewsPromptWriting.md) before writing. | Read the target sector's company list and the [news types](InstructionForAI/DesignPerModule/Shared/GlobalType.md#news-types). |
| Deploy or configure the server | [Deployment](InstructionForAI/DesignPerModule/Deployment.md). | The root [README](README.md) for the configuration variables and commands. |
| Record an idea that is not designed yet | [Future improvements](InstructionForAI/FutureImprovements/FutureImprovements.md). | |
| Implement or modify backend or frontend code | Confirm that the relevant design is validated or the owner explicitly authorized this step before validation. Open [Build instructions](InstructionForAI/Architecture&CodePractices/BuildInstructions.md), the module design, and the closest README. Inspect the affected code, public contracts, and tests. For frontend implementation, also read the approved interface design when one exists. | Use the [engineering quality guide](InstructionForAI/Architecture&CodePractices/IngeneringQuality/SKILL.md) to select references for the task. For a significant TypeScript function, follow the [modular function architecture guide](InstructionForAI/Architecture&CodePractices/modular-function-architecture/SKILL.md) within the existing layers. Follow the [naming conventions](InstructionForAI/Architecture&CodePractices/NamingConventions.md) before naming any type, function, file, SQL table or column, stored value, npm script or prompt folder. |
| Review or verify a change | Read the agreed behavior in the relevant design, public contract, or acceptance criteria. | Consult [Behavioral testing](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/behavioral-testing.md) for behavior and [Architecture checks](InstructionForAI/Architecture&CodePractices/IngeneringQuality/references/architecture-checks.md) for dependency rules. The engineering quality guide also routes to guidance on effect separation and mutation testing. |
| Update design documentation | Open [Documentation levels](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#documentation-levels) for what each document holds and when to update it. | Open the module or subsection document for the design being recorded. |
| Update the Excel plan (only when the owner asks) | Follow the [Inquisitor plan workbook guide](InstructionForAI/DesignPerModule/InquisitorPlanGuide.md). Do not read or update [InquisitorPlan.xlsx](InquisitorPlan.xlsx) otherwise. | |

[DesignPerModule](InstructionForAI/DesignPerModule/) holds one folder per module. Each folder contains the module's entry document and one design document per component: [The Emperor](InstructionForAI/DesignPerModule/TheEmperor/TheEmperor.md), [Shared](InstructionForAI/DesignPerModule/Shared/Shared.md), [Auspex](InstructionForAI/DesignPerModule/Auspex/Auspex.md), [Librarium](InstructionForAI/DesignPerModule/Librarium/Librarium.md), [Imperial Light](InstructionForAI/DesignPerModule/ImperialLight/ImperialLight.md), and [Adeptus Financiorum](InstructionForAI/DesignPerModule/AdeptusFinanciorum/AdeptusFinanciorum.md). To design or build a component, start from its module document and follow the link to the component's document. The root [README](README.md) provides project orientation.

## Rules for every change

- Read applicable `AGENTS.md` files in scope, relevant documentation and project memory, and inspect public contracts and tests for the affected area. If instructions conflict, identify the conflict and follow the higher-priority instruction. Preserve established conventions unless there is a reason to change them.
- Write project documentation, instructions, memory, specifications, comments, and generated user-facing text in English unless the owner explicitly requests another language. Preserve identifiers, proper names, and external literals where compatibility requires them.

### Find the closest README

Before modifying a file, look for `README.md` in its parent directory. If there is none, walk toward the repository root and use the first README found. Read each distinct applicable README once. Read a README itself before editing it. If there is no README on that path, say so and consider whether one would help. The closest README supplements the applicable instructions, contracts, architecture, and tests.

### Keep documentation and checks current

- **Keep design documentation current.** When you first document a tracked design or change its scope, contract, dependencies, or status, update its owning Markdown in the same task, including its `Status:` line. Use the [status values](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#status-values).
- Update the module document and the READMEs when what they summarize changes. [Documentation levels](InstructionForAI/DesignPerModule/GlobalProjectDesign.md#documentation-levels) defines what each level holds.
- Update the closest README when the change makes it inaccurate or incomplete. Update the root README when the project's general organization or configuration changes.
- Verify with the project's commands. From the repository root: `npm run typecheck` and `npm test`. From `frontend/ImperialLight`: `npm run typecheck`, `npm test`, and `npm run build`. Before finishing, compare updated documentation with the result and report the checks run, any remaining limits, and any affected documentation that is still outdated.

## Architecture rule

- **Module independence:** Modules do not depend on one another. Only The Emperor calls other modules. The one exception is Imperial Light, which calls only the MainApp API over HTTP. Every module may import Shared, which is a library rather than a called module. A module receives workflow-specific data as input.

[Build instructions](InstructionForAI/Architecture&CodePractices/BuildInstructions.md) hold the TypeScript conventions and type ownership rules used when writing code.
