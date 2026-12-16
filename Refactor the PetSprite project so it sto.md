Refactor the PetSprite project so it stops treating a sprite sheet as the unit of work. The current code slices 2048x768 sheets (8 columns x 3 rows of 256x256 cells) and rebuilds whole sheets. Change it so each individual image is the unit of work, and adding one new image only requires processing that image, never the whole sheet.

Project location: ~/assets/pet/actions and ~/assets/pet/reactions

Goals:

1. Frames as individual files
   - Store every frame as its own 256x256 RGBA PNG under frames/<category>/<name>.png, where category is "actions" or "reactions" (or any category the user names).
   - Names are descriptive and stable, for example actions/walk_01.png, reactions/surprised.png. Do not depend on grid index for identity.
   - Keep empty cells out of the library. Do not write blank frames.

2. Manifest
   - Keep a manifest.json (or YAML if you prefer) that maps each frame name to: category, source sheet file, original grid position (row, col), and an optional tag list such as ["walk", "loop"].
   - The manifest is the source of truth for ordering and grouping. Do not infer order from filenames alone.

3. Commands (single entry point, sprite_tool.py)
   - import <sheet.png> --category <name> : slices ONE sheet once, writes its frames into frames/<category>/, and adds only those new entries to the manifest. Skip cells that already exist in the manifest. Print the empty cells it skipped.
   - add <image.png> --category <name> --name <frame_name> [--tags a,b] : adds ONE new image as a frame. It validates size (must be 256x256, or resize with --resize flag) and updates only the manifest entry for that frame. It must not touch other frames or rebuild anything.
   - remove <frame_name> : deletes that one frame file and its manifest entry.
   - list [--category <name>] : prints frame names with category and tags.
   - build --category <name> [--order name1,name2,...] -o <out.png> : assembles a sheet from the manifest, in manifest order or the given order, using 8 columns and as many rows as needed. Unused slots stay transparent. This command is optional and only used when a sheet is wanted for export.
   - preview <frame_name> or preview --category <name> : writes a PNG or GIF preview so the user can check frames.

4. Validation and safety
   - Validate every image: exact size, RGBA, non-empty alpha. Report clear errors instead of crashing.
   - Do not overwrite an existing frame unless --force is passed.
   - Write the manifest atomically (write to a temp file, then rename) so a failed command does not corrupt it.

5. Backward compatibility
   - Keep the existing slice behavior working by making it an alias for import, or document the change clearly.

6. Tests
   - Add a small pytest file (tests/test_sprite_tool.py) that creates a synthetic 2048x768 sheet in a temp directory, imports it, adds one new image, and checks that: only the new frame file and manifest entry were added, existing frames are byte-identical afterward, and build produces a 2048x768 sheet.
   - Run the tests and fix any failures before finishing.

7. Output
   - Update README.md with the new workflow: import a sheet once, add single images later, build a sheet only when exporting.
   - When done, show me the commands to run for: importing actions.png and reactions.png from their existing paths, adding one new image called "dance" to the actions category, and building a new actions sheet.

Work in small steps. Show me the file tree and a summary of changes before running anything destructive. Ask before deleting any existing output folder.
