# SIP House Planner

A browser-based floor plan tool for concept planning a SIP (structural insulated panel) house. It works just as well for any small home or apartment layout.

**Try it:** [sal-r.github.io/sip-house-planner](https://sal-r.github.io/sip-house-planner/)

![SIP House Planner showing a color-coded main floor plan, the Rooms & Spaces panel, and layout checks](assets/screenshots/planner-desktop.png)

It's plain HTML, CSS, and JavaScript: no build step, no frameworks, no dependencies, and nothing to install. Your layout is saved in your own browser and is never uploaded anywhere.

## Features

- **Four steps:** the side panel shows one step at a time: 1 Footprint (building size, lot, walls), 2 Rooms, 3 Doors & Windows, 4 Items. Click a step, or use Back and Next at the bottom. The plan stays fully editable in every step, the area figures above it stay in view, and Layout Checks always shows, so a mistake is easy to spot and go back to fix. Clicking a doorway, window, or item on the plan opens its step, and clicking a room on the plan while on step 1 opens step 2. The planner always opens on step 1.
- **Feet or metric:** switch between feet and inches or meters and centimeters at any time. Layouts are saved the same way in both, so any file opens in either.
- **Rooms:** add, name, move, and resize spaces on a plan drawn to scale with a 1′ grid. Click a room, then drag any edge to resize it. Furniture belongs to the room it sits in, so it moves when the room moves. Removing a room removes its furniture too, after a warning, and Undo brings it all back. Rooms, doorways, windows, and items all snap to 3″ (5 cm) steps, so sizes like 15.75′ are possible. Rooms are color-coded by type (living space, bedroom, bathroom, entry, hallway, stairs, utility or storage, outdoor).
- **Walls:** set the exterior and interior wall thicknesses to match real SIP panels, like 6½″ or 8¼″ walls. Each room can be open plan or enclosed, with its own wall thickness, per-side wall toggles, and per-side half walls. Exterior walls are drawn dark teal and interior partition walls gray, so the two kinds are easy to tell apart on screen and in print.
- **Utility markers and notes:** under the Utility Markers heading in the item Suggested sizes menu are Electrical (lightning bolt), Plumbing (water drop), and HVAC (fan). Each is a small box with the symbol in it, so place one where a line starts and another where it ends. Under the Notes heading, Note adds a dashed text box whose text is the item name (up to 120 characters), and the text shrinks to fit the box, so make the box larger for more text. Markers and notes are items, so they belong to one floor, show only on that floor and its print page, move and rename like any item, and are hidden with Show Items. They skip the item checks, because they often sit on a wall.
- **Lot and setback:** turn on Show Lot in the Lot Footprint box (step 1, under Building Footprint) to draw your lot around the house. Set the lot width and depth, and where the house sits on it (the distance from the lot's left and top edges to the house). Center House on Lot puts it in the middle. The plan shows the lot as a dashed line and the setback as a dotted line inside it. The setback starts at 3′ (editable, since setbacks vary by town and zone, so check yours with your local building department). Layout Checks warn when the house is closer to a lot line than the setback, and show an error when it goes past the line. Outdoor spaces get the same test on the floor you are viewing, worded as "may be subject to" the setback. The house is measured to the outside of its exterior walls. Rotating the house turns the lot with it, and the lot prints with each floor.
- **Outdoor spaces:** set a space's Type to Outdoor Space for a porch, deck, shed, or garage that sits outside the house. The Suggested sizes menu has Deck, Garage (1 or 2 car), Porch, and Shed, and picking one on a space inside the house moves it to just outside the front wall (the bottom wall if no front is set). Outdoor spaces can go anywhere, and the plan grows to show them, with the ENTRANCE, FRONT OF HOUSE, and dimension labels moving out past them. They start with open walls (driveway, garden, carport, deck, porch). Picking Garage or Shed from Suggested sizes sets Partitions to Enclosed Walls, so the space gets its own walls drawn inside its box (not along the house wall it touches) and you can add doorways to it. Outdoor spaces are drawn with a dashed outline and are left out of the house area figures. Their own total shows in the Rooms & Spaces box, and the print sheet marks them "(outdoor)". A garage that is part of the SIP envelope can still be a Utility / Storage space inside the footprint.
- **Stairs:** a space with the type Stairs is drawn as a real staircase. Choose Straight, Turn Left, Turn Right, U Shape, or Spiral, and pick which side the stairs go up toward. U Shape and Spiral also have a turn direction, and spiral turns clockwise or counterclockwise going up. Stairs that turn have a flat landing (12″ or more), and a straight stair can have one partway up (set the landing to 0 for none). The plan shows the treads, the landing, and an arrow marked UP, or DN on a floor where the stairs only come down. The number of risers comes from the floor to floor height (7¾″ risers at most), and Layout Checks hint when a tread would be under 10″ deep, a flight under 3′ wide, or a spiral under 5′ across. These are rough planning hints only, not code advice. Older files with a space named Stairs open as straight stairs.
- **Heights:** each floor has its own wall height, and one floor thickness covers the floor between levels. The panel shows the floor to floor height (wall height plus floor thickness). Each window has a sill height and a head height, and each doorway has a head height, all measured from the floor. Heights are typed in inches (centimeters in metric). A check warns when a door or window is taller than its wall. Heights are stored in the layout file, and older files get 8′ walls, 3′ sills, and 6′8″ doors. They set the rise for stairs and are the groundwork for a later 3D view.
- **Doorways:** add interior doorways with hinge side and swing direction, as a bifold (folding) door, or as a cased opening with no door. Bifolds have two panels, or four once they are wider than 4′. Doorways can be 2′ to 20′ wide, and the Suggested sizes menu includes 1 and 2 car garage doors (use a cased opening for a roll-up door). Doorways on an outside wall are marked as entrances automatically. A door on a space outside the house (garage, bath, porch) counts as an entrance only where it sits on the house wall the space touches.
- **Windows:** place windows along the exterior walls, and drag them along a wall or over to another wall. **Center on Room** slides the selected window to the middle of its room's wall. A window belongs to the room behind its middle, the same way furniture does.
- **Furniture and fixtures:** 54 presets plus a custom box, on their own layer. The Suggested sizes menu is grouped under headings (Bathroom, Bedroom, Dining, Kitchen, Laundry, Living, Mechanical, Notes, Office, Storage and Workshop, Utility Markers), A to Z, with the items A to Z under each heading. The headings only organize the menu, so any item can go in any room. Turn any item 90° with the Rotate 90° button or the R key.
- **Multiple floors:** a main floor plus an optional basement and an optional second floor, with a one-click option to align the staircases.
- **Templates:** load the default layout (Ranch 2BR 2BA w/ Basement) or one of four starter plans from the Templates menu. They are redrawn from Extreme Panel Technologies plans and credited under the plan (see Templates and credits below).
- **Layout checks:** flags overlapping rooms, rooms outside the footprint, stairs that don't line up between floors, swinging doors too close to corners (cased openings can sit right at a corner), items hitting walls, items blocking a doorway or sitting in a door's swing, door swings that cross each other, and more.
- **Area figures:** gross footprint, area inside the exterior walls, and approximate floor area after walls.
- **Plan tools:** zoom, rotate the whole plan 90° (the house and the lot together, with the buttons above the plan), mark the front of the house, and resize the plan area. Rotate Building in the Building Footprint box turns only the house 90° inside the lot, which stays where it is, and keeps the house centered on its spot.
- **Save and share:** autosaves in your browser. Export and import layouts as JSON files.
- **3D view:** the **2D / 3D** switch above the plan shows the open floor as a simple model, with walls, windows, doorways, and entrance doors at their real heights. Drag to turn it, scroll or pinch to zoom, and hold Shift while dragging to move it. Double-click goes back to the starting view. The model updates as you change sizes in the side panel. The Second Floor tab shows it sitting on the main floor. Every stair type is drawn with its real number of steps, open underneath. Stairs from the floor below come up through an opening in the floor, so on a floor in the middle you can see both the way up and the way down. There is no roof or furniture in it, half walls are drawn 42″ tall, and it is for looking only, so edit on the 2D plan.
- **Print to PDF:** prints one letter-size landscape page per floor, with a room list. A last page lists every doorway and window with its room, wall, position, width, and height. Each one has a mark (D1, W1) that matches its spot on the printed floor plans.
- **Dark and light themes:** dark is the default. A sun and moon switch next to My Workspace changes it (in the Menu on phones) and your choice is remembered in your browser. In dark mode the plan sits on a muted gray sheet instead of a bright white one, and the room colors are softened to match. Walls and items keep their colors, and Print / PDF is always light with the original room colors.
- **Best on desktop:** phones and other small touch screens show a dismissible banner saying so. Mobile is still under development because it was hard to match the desktop features with so many menus. The layout still adapts to small screens, with a Drag to Move switch so swiping scrolls the page.

## Screenshots

| Main floor | Metric | Basement | Phone |
| --- | --- | --- | --- |
| ![Main floor plan](assets/screenshots/planner-desktop.png) | ![Main floor in meters](assets/screenshots/planner-metric.png) | ![Basement plan with laundry and mechanical items](assets/screenshots/planner-basement.png) | ![Planner on a phone](assets/screenshots/planner-phone.png) |

<!-- To update these, replace the files in assets/screenshots/ and keep the same names. -->

## Using it online

Open the [live site](https://sal-r.github.io/sip-house-planner/). The first time, it loads the default layout. After that, your changes save automatically in that browser.

- **Select** a room, doorway, window, or item by clicking it on the plan or picking it from the dropdown in its side panel. Each dropdown is grouped by floor and has an info box with the total and the count on each floor.
- **Resize** a room by clicking it and then dragging one of its edges. Only the room you clicked shows the grips. The opposite edge, the doorways, and the furniture stay where they are (a doorway is pushed along if the wall gets too short for it). Typing a Width or Depth still works.
- **Move** things by dragging them. A room takes its doorways and everything in it along. Windows stay put, because they belong to the outside walls. On a touch screen, turn on **Drag to Move** first.
- **Undo:** the **Undo** button above the plan (or Ctrl+Z, Cmd+Z on a Mac) steps back through your last 50 changes, including a whole drag, a Reset to Defaults, or an import. Selecting things, zooming, switching floors, and changing units are not counted. The history is kept in memory only, so it starts empty each time the page loads.
- **Suggested sizes:** every panel has the same layout (summary, dropdown, Add button, Suggested sizes menu, then the fields). The Suggested sizes menu applies to whatever is selected: half or full bath for spaces, common widths for doorways and windows, and standard furniture and fixture sizes for items.
- **Edit** the selected space's name, type, floor, walls, position, and size in the **Rooms & Spaces** panel, under the dropdown.
- **Keep a copy** with **Export Layout**. Use **Import Layout** to load it back, on this or any other browser.
- **Switch units** with the **ft / m** buttons above the plan. The planner starts in feet for US browsers and in metric elsewhere, and remembers your choice.
- **Basement and second floor:** each has a small **−** or **+** button on the left of its tab. **−** removes the floor and **+** brings it back (the tab stays, dimmed, while a floor is off). Removing a floor deletes its spaces, doorways, windows, and items, and Undo restores them.
- **Templates:** pick one from the **Templates** menu. It replaces your current layout after a confirmation, and Undo brings your layout back.
- **Start over** with **Reset to Defaults**. It goes back to the template you loaded, or to the default layout if you didn't start from a template.

### Keyboard

| Key | Action |
| --- | --- |
| Tab | Move between rooms, doorways, windows, and items on the plan |
| Enter or Space | Select the focused shape |
| Arrow keys | Move the focused shape 3″ or 5 cm, the same as the snap grid. Doorways and windows slide along their wall |
| Shift + arrow keys | Move 1′ or 25 cm |
| R | Rotate the selected item 90° (not while typing in a field) |
| Delete (or Backspace) | Remove the room, doorway, window, or item you clicked last (not while typing in a field). A room asks first |
| Up / Down on the resize bar | Make the plan area shorter or taller |

## Running it locally

Because the app reads the default layout and the templates with `fetch`, it needs to be served over http rather than opened as a file.

**Windows:** double-click `Start-Planner.bat`. It starts a local server with Python (conda installs and the `py` launcher are detected automatically) and opens the planner at `http://127.0.0.1:8000`. The server only listens on your own computer. If it can't find Python, open the .bat in a text editor and follow the note at the top.

**macOS or Linux:** from this folder, run:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000`.

Opening `index.html` directly (a `file://` address) also works, but it falls back to the built-in layout because browsers block reading `templates/default-layout.json` from disk.

> Browser drafts are stored per website, so a layout saved on the live site won't appear on your local copy, and the reverse. Use Export Layout and Import Layout to move work between them.

## Changing the default layout

The default layout is whatever is in `templates/default-layout.json`. It is also the first entry in the Templates menu. To replace it with your own design:

1. Open the planner and arrange the layout you want as the new default.
2. Click **Export Layout**. This downloads a file named like `sip-house-layout-2026-09-27.json`.
3. Rename that file to `default-layout.json`.
4. Replace the existing `templates/default-layout.json` (and commit it, if you're publishing to GitHub Pages).

New visitors and anyone who clicks **Reset to Defaults** will get the new layout. People with a saved draft keep their draft until they reset.

## Project structure

```
sip-house-planner/
├── index.html              Page structure
├── styles.css              All styles
├── app.js                  All app logic
├── view3d.js               Draws the 3D view
├── templates/              Default layout and starter plans for the Templates menu (one JSON file each)
├── assets/
│   ├── favicon.svg, favicon-32.png, apple-touch-icon.png
│   ├── og-image.png        Link preview image (1200 × 630)
│   └── screenshots/        Images used in this README
├── Start-Planner.bat       Local launcher for Windows
├── START-HERE.txt          Quick local instructions for Windows
├── README.md
├── TEST-CHECKLIST.md       Manual test pass before each release
├── LICENSE
├── .gitignore
├── .gitattributes          Keeps Windows line endings in the .bat file
└── .nojekyll               Tells GitHub Pages to serve files as-is
```

### Publishing on GitHub Pages

1. Push these files to the root of the `main` branch.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
4. The site will be live at `https://sal-r.github.io/sip-house-planner/` within a minute or two.

## Templates and credits

The Templates menu has four layouts based on plans published by [Extreme Panel Technologies](https://extremepanel.com/):

1. [Extreme Panels Tiny Cottage](https://extremepanel.com/project/extreme-tiny-cottage-plan/), designed by Lew Oliver
2. [Extreme Panels Alvin](https://extremepanel.com/project/extreme-attainable-homes-alvin/)
3. [Extreme Panels Simon](https://extremepanel.com/project/extreme-attainable-homes-simon/)
4. [Extreme Panels Theodore](https://extremepanel.com/project/extreme-attainable-homes-theodore/)

Each was redrawn by eye from the published floor plan image, so room sizes are close to the labels but not exact. Every room, item, and doorway is rounded to the nearest 3″ (0.25′) so it lines up with the planner's grid. To make that work, the exterior walls are set to 9″ (the published panels are 8.5″) and the interior walls to 4.5″. Porches and decks sit outside the footprint and are left out. An L-shaped room is drawn as two touching rooms (like Bedroom #1 and Bedroom #1 Entry), a sliding door is drawn as a cased opening, a double door as a bifold, and a dining table and its chairs are one item. The Tiny Cottage's curved corner desk is drawn as an L-shaped desk made of two boxes. SIP House Planner is not affiliated with or endorsed by Extreme Panel Technologies, and these are not their official plans. A loaded template shows its credit and a link at the top of the plan and on printed pages.

To add your own template, export a layout, save it in the `templates` folder, and add one line for it to the `TEMPLATES` list near the top of `app.js`.

## Important: concept tool only

SIP House Planner is for early concept sketches. **It is not a construction document.** Dimensions are nominal, areas are approximate, and the layout checks only catch obvious conflicts. Structure, SIP panel layout, spans, HVAC, plumbing, electrical, egress, and building code compliance all need review by qualified professionals such as an architect, engineer, SIP manufacturer, and your local building department.

## For developers

- **Smoke test:** `node tests/smoke.js` opens the real app in a browser, loads each template, tries the main features, and prints a pass or fail line for each check. It starts its own server and needs [Playwright](https://playwright.dev/). The app never loads it.
- **Draft code checks:** `drafts/code-checks.js` is a set of building code style checks (bedroom egress windows, minimum room sizes, hallway width, ceiling height, exit door width). It is not part of the app and nothing loads it. The numbers are rounded examples, not legal or code advice, and would need checking against the code for your area before anyone used them. Try it with `node drafts/code-checks.js templates/default-layout.json`.

## License

Copyright © 2026 Sal-r. All rights reserved. You're welcome to use the hosted app. The source code and assets are not licensed for reuse. See [LICENSE](LICENSE).
