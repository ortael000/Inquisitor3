# Project map

[ProjectMap.html](ProjectMap.html) is an interactive, read-only map of the project. It is built from [InquisitorPlan.xlsx](../../InquisitorPlan.xlsx) each time the page reads the workbook. The workbook stays the only source of truth: edit the Excel, then click **Reload**.

Both pages group the modules on the project page by a keyword in their name: a **Backend** block with Shared on top, The Emperor on the right and the other modules stacked on the left; a **Front** block with Imperial Light; and Project setup and checks in its own box below the Front. A module whose name matches none of these joins the Backend's left column. The project page uses the full window width, and the left column is twice as wide as The Emperor's, so on a big screen or when zoomed out the modules widen and show more components per row. A module shows at most 3 components per row, then wraps to the next row; it shows fewer per row when a component would get narrower than 150 pixels.

[ProjectMapDetails.html](ProjectMapDetails.html) uses the same layout and controls. Its component panel adds a box for each item grouped under the component in Excel, including the item's status, description, available contract fields, and design link.

This is a development tool, not part of the Inquisitor product. The owner approved writing it as plain JavaScript in one HTML file, with no build step and no dependencies, as an exception to the TypeScript rule for product code.

## Use

1. Open either HTML file in Microsoft Edge or Google Chrome. Double-clicking the file works.
2. Click **Open workbook** and choose `InquisitorPlan.xlsx`, or drop the workbook on the page.
3. On the project page, hover a component to see its own links. Click a module title to drill down to its folders and subfolders. Click a component or element to see all its columns. Use the breadcrumb to go back. Inside a module, use the status chips to filter.
4. After you save the workbook, click **Reload**. The page reads the same file again and keeps your current location.

Edge and Chrome remember the chosen workbook. On a later visit, click **Reopen InquisitorPlan.xlsx** and allow read access when the browser asks. If the file was dropped instead of opened, or the browser does not support remembering files, **Reload** asks you to choose the file again.

The workbook is read inside the browser. It is never uploaded, and the page never writes to it.

## Contract

- **Input:** an `.xlsx` workbook, read-only.
- **Output:** the rendered map. Nothing is written or stored except a browser handle to the chosen file.

| View | Shows | Source |
| --- | --- | --- |
| Project | One box per module with its name, ID, category, status, and purpose. Inside it, one sub-box per component with a short description and its status dot and item counts. Arrows connect modules whose components depend on each other. Hovering a component draws its own links: blue for what it depends on, orange for what depends on it. | Main Plan rows, module worksheets |
| Module | Main Plan details, total item counts, then one card per **Folder** and the elements with no folder. | The module worksheet |
| Folder | One card per **Subfolder**, then the elements with no subfolder. | Same worksheet |
| Subfolder | The elements in that subfolder. | Same worksheet |
| Element | Every column of the row and its Excel row number. | One row |
| Element in the detailed map | The component details and item boxes. For example, **Auspex → Helpers** shows `buildFinalPrompt`. | Component row and its grouped item rows |

## Workbook conventions the page relies on

Renaming these headers or sheets breaks the map. Update this README and the page together if they change.

- **Main Plan:** the first sheet with a header row containing `ID`, `Module or workflow`, and `Status`. The page also reads `Category`, `Purpose`, `Dependencies and flow`, and `Source`.
- **Module worksheets:** any sheet with a header row containing `Folder`, `Subfolder`, `Title`, and `Status`. The page also reads `Path`, `Category`, `Description`, `Input`, `Output`, `Depends on`, `ID`, `Items in design`, `Items validated`, and `Items built`.
- **Item counts:** the three `Items …` columns hold numbers. A component shows "N *category*s: x built · y validated · z in design", using its **Category** as the noun. The "built" number comes from `Items built`, which counts only items whose status is Tested; built items without passing tests are counted as validated. Folder and module totals add up their rows. An empty or non-numeric cell counts as 0, and all three numbers are always shown. The row's Status appears as a coloured dot before the component's name. [Global project design](../../InstructionForAI/DesignPerModule/GlobalProjectDesign.md#module-worksheets) owns the rule that each row holds one kind of item and that the agent keeps the counts current.
- **Arrows:** read from **Depends on**. Each sentence that starts with *Calls*, *Reads*, or *Writes* draws a solid arrow from this row to every row ID it mentions, such as `LIB-03`. A sentence that starts with *Uses* or *Hosts* draws a dashed arrow. Other sentences, such as *Called by …* or *Serves …*, are not drawn.
- **Matching:** a module sheet belongs to the Main Plan row whose `Module or workflow` equals the sheet name, ignoring case, extra spaces, and text in brackets. For example, `The Emperor (emperor)` matches the sheet `The Emperor`. A module with no matching sheet shows "No worksheet found".
- **Rows:** Main Plan reads non-empty rows below its header. Module views read component summary rows with an **ID**. The detailed map associates the grouped rows below each summary with that component, including rows collapsed in Excel. Folders, subfolders, and item boxes appear in workbook row order. Other worksheets, such as Markdown, are ignored.
- **Statuses:** counts use the exact Status text. An empty Status is counted as "No status". Colors follow keywords: *validated* is blue, *design* is amber, *progress*, *building* or *implement* is purple, *built*, *done*, *complete*, *tested* or *released* is green, and anything else is grey.

## Limits

- Needs a recent Edge, Chrome, or Firefox. Remembering the file and **Reload** without asking again work only in Edge and Chrome.
- Formulas show their last saved value. Formatting and comments are not shown.
