# Inquisitor plan workbook guide

[InquisitorPlan.xlsx](../../InquisitorPlan.xlsx) records the current state of the project. Use [Global project design](GlobalProjectDesign.md#documentation-levels) to decide where each design detail belongs.

| Sheet | Use it to record |
| --- | --- |
| Main Plan | Modules, major project areas, and cross-module workflows. |
| Module worksheets | Components and their tracked items, with links to the owning designs. |
| Markdown | Project instructions and design documents, with their reading paths. |

## Update the workbook

1. When you document a new tracked design or change its scope, contract, dependencies, or status, update the owning Markdown and workbook row in the same task.
2. On the owning module sheet, update the component summary or the item directly below it. Record the description, design path, and current status. Use agreed type names for **Input** and **Output** when applicable. Update **Main Plan** when the module's purpose, dependencies, or overall status changes.
3. When you add, remove, or change the status of an item, reconcile the three counts on the component summary row. Update the **Markdown** sheet when the document inventory or reading paths change.
4. Save the workbook and reload it in the [V2 project map](../../Tools/ProjectMap/README.md) to check the affected item statuses and totals.


## Status values

Every **Status** cell in the workbook, and the `Status:` line of every design document, uses one of these values, in this order:

| Status | Meaning |
| --- | --- |
| In design | The design is being discussed and is not approved yet. |
| Validated | The owner approved the design. Use this status until the agreed scope is built, including while implementation is underway. |
| Built | The agreed implementation or deliverable exists. Verification is still pending. |
| Tested | The agreed implementation or deliverable passed its verification checks, including automated tests where specified. |

When only part of a component is built, keep the plain status value and state the scope next to it in the design document, for example `Status: Built · Scope: sentiment results`. A module, or any row that groups other rows, stays **In design** while any of its components is still in design.

## Main Plan

Use one row per top-level module, major project area, or cross-module workflow that belongs in the overview. Put component and file details on the relevant module sheet. Describe dependencies in full sentences so a reader can follow them without looking up codes.

| Column | Content |
| --- | --- |
| ID | Stable identifier for the module, area, or workflow. |
| Category | Kind of entry, such as module or workflow. |
| Module or workflow | Agreed name of the top-level entry. |
| Purpose | What it is for, what it contains, and its agreed main language if applicable. |
| Dependencies and flow | Which modules or external services it relies on, why, and how information moves between them. |
| Status | One of the [status values](#status-values). |
| Source | Repository-relative path to the relevant design Markdown when it exists. |

## Module worksheets

The workbook has one sheet each for The Emperor, Shared, Auspex, Librarium, Imperial Light, and Adeptus Financiorum. Give each component group a summary row with a stable **ID**. List its tracked functions, types, prompts, scripts, or other items immediately below it. Indent each item **Title** and group the detail rows with Excel's outline so they can be expanded or collapsed together.

Use the item's documented name or a short descriptive title if its identifier is still open. Enter a one-sentence **Description**, the item's own **Status**, and its **Design** source. Record its **Path** when agreed. Leave the component **ID** and item count columns blank on detail rows. Add detail when the design or implementation identifies a specific item. Keep open component plans at the summary level until there are items to list.

| Column | Content |
| --- | --- |
| Folder | First directory level below the module root. Leave it empty for a file directly under that root. |
| Subfolder | Second directory level below the module root. Leave it empty when absent. |
| Path | Full repository-relative path, including any deeper folders and the filename. Leave it empty until agreed. |
| Category | Element kind, such as Function, Helper, Type, Script, or Database. Use Helper for functions called internally by components of the same module. |
| Title | Agreed name of the element. Use the exact identifier when one exists. |
| Description | What the element does and when it is used, in one or two sentences. The design document holds the details. |
| Input | Data or arguments it receives, by type name when agreed. Fields stay in the design document. |
| Output | Data or effects it produces, by type name when agreed. Fields stay in the design document. |
| Depends on | Direct dependencies and the nature of each relationship, such as calls, reads, uses a type, or writes to. Use stable IDs alongside the names when useful for tracing or flowcharts. |
| Status | One of the [status values](#status-values). |
| ID | Stable identifier for cross-references, including when a title or path changes. |
| Items in design | Number of grouped items with status In design. |
| Items validated | Number of grouped items with status Validated. |
| Items built | Number of grouped items with status Built or Tested. |
| Design | Repository-relative path to the component's design document. |

Each component row holds one kind of item, recorded in **Category**: for example only functions or only prompts. Its folder holds only that kind. If a group would mix kinds, split it into separate rows and folders. Count each grouped item once in the applicable summary column.

Reconcile the three count cells on the component summary row whenever you add or remove a grouped item or change its status. Enter zero for an empty count. The three counts must add up to the number of grouped item rows. When an item moves from Built to Tested, it stays in Items built. The V2 project map reads each item status directly and shows Built and Tested separately.

Write **Depends on** as short sentences that start with a verb. Sentences that start with Calls, Reads, Writes, Uses, or Hosts describe what this row depends on. The [project map](../../Tools/ProjectMap/README.md) draws its arrows from the IDs in those sentences. Sentences that describe the reverse direction, such as Called by or Used by, help readers but are not drawn, so record each dependency on the row that depends on the other.

## Markdown worksheet

Use one row per Markdown file used by the agent, or per referenced file whose availability needs to be tracked. The user's request is the starting point at Level 0. `AGENTS.md` is Level 1, and each step through the primary reading route adds one level. Place a document immediately below its parent or its preceding sibling’s branch. Put the primary parent first in **Referenced by** and record other links there and in **Points to**. Each document appears once. Update this sheet only when a document is added, removed, moved, or renamed, or when its role or links change, not when its content changes.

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
