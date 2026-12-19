# Build instructions

## Before building

Start only when the [design-ready check](../DesignPerModule/GlobalProjectDesign.md#design-ready-check) is complete and the owner has approved the build, as required by [AGENTS.md](../../AGENTS.md). If the owner explicitly authorizes a build step before validation, record the scope of that exception and the open decisions.

Read the approved design and the closest README. Inspect the affected code, existing contracts, and tests. Raise any ambiguity that would change the approved scope or behavior before implementing it.

## During the build

Follow the scope rules in [AGENTS.md](../../AGENTS.md) and use the existing contracts and conventions. If the implementation reveals a material design change, return that scope to design review and update the design Markdown.

## TypeScript conventions

- Use strict TypeScript for new backend and frontend code. Start each project-authored TypeScript file, including tests and `.tsx`, with a one-sentence English comment before imports that explains the file's purpose.
- Give each file one clear responsibility. Use descriptive names and explicit parameter and return types for exported functions. Let TypeScript infer obvious local types.
- Treat data read from files or APIs as `unknown` until checked. Use the existing JSON Schema when it defines the data. Avoid `any`.
- Tests live in a `tests/` sub-folder of the folder that holds the code they test, never next to the source file. Example: `Auspex/CallFunctions/tests/callCompanySentimentNews.test.ts`.

## Type ownership

Modules stay independent, as stated in the [architecture rule](../../AGENTS.md#architecture-rule).

- **Project-wide types and data:** Define each type shared across the project once in the Shared module (`backend/Shared/`), together with the data every module shares, such as the company and sector lists. Shared imports nothing from other modules and holds only types, constant data, and small pure helper functions in `Shared/Helpers/`, with no side effects and no Node-only dependency, so every module, including Imperial Light, can import it.
- **Stored row types:** Derive them from the column description, as in [Types of stored rows](../DesignPerModule/Shared/GlobalType.md#types-of-stored-rows). Do not write such a type by hand.
- **Module-specific types:** A type used by more than one module lives in Shared. A module's own `types/` folder, directly under its root, holds only types used inside that module. Create it only when the module has such types, and group definitions by purpose as they grow.
- **Shared type documentation:** Document every shared type in its owning design Markdown. Record its name, owner, purpose, and data shape, including required and optional fields when applicable. Reference that definition from consumers.

## Before reporting completion

Run the relevant checks documented by the project and compare the result with the acceptance criteria. Update the design document's `Status:` line and the affected documentation. Briefly report what changed, what was verified, and any remaining limits.
