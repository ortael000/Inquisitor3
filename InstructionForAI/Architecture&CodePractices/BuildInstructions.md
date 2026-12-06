# Build instructions

## Before building

Read the approved design for the requested work and the closest README. Check the relevant row in [InquisitorPlan.xlsx](../../InquisitorPlan.xlsx) against the [design-ready check](../../backend/DesignPerModule/GlobalProjectDesign.md#design-ready-check). Start when the design is validated and the owner has authorized implementation. If the owner explicitly authorizes a build step before validation, record the scope of that exception and the open decisions.

Confirm the expected input and output types, logic, dependencies, and acceptance criteria. Inspect the affected code, existing contracts, and tests. Raise any ambiguity that would change the approved scope or behavior before implementing it.

## During the build

Implement the smallest change that satisfies the approved design. Use the existing contracts and conventions. Ask before adding an unrequested file, feature, field, dependency, or abstraction. If the implementation reveals a material design change, return that scope to design review and update the workbook and Markdown.

## Before reporting completion

Run the relevant checks documented by the project and compare the result with the acceptance criteria. Update the workbook status and affected documentation. Briefly report what changed, what was verified, and any remaining limits.
