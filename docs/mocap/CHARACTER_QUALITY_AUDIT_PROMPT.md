# TARKAM SORE — Character Quality & Deformation Audit

## Objective
Audit the actual player character models used by TARKAM SORE. The five Pack 05 retarget diagnostic files are animation/mapping tools; they do not upgrade character anatomy, mesh quality, materials, facial rigging, or skin deformation. Keep the retarget work separate from this character-quality stage.

## First: identify the real in-game character
1. Trace the player model asset paths from the current game code and identify which GLB/model is actually rendered in Google AI Studio Preview.
2. List every character model and relevant mesh/material/texture/rig asset used by gameplay.
3. Do not assume beach_character.glb is the production player model. It is a Pack 05 test target unless code proves otherwise.
4. Record exact file paths, skeleton bone count, skinned mesh count, material/texture count, morph-target count, and animation clips for each candidate.
5. Render screenshots of the current in-game player from front, side, back, and three-quarter views under the actual game lighting.

## Visual and technical audit
Inspect:
- Human proportions and anatomy: head, neck, shoulders, torso, pelvis, arms, hands/fingers, legs, feet.
- Face: skull silhouette, eyes, eyelids, brows, nose, ears, lips, jaw and facial expression capability.
- Mesh topology and deformation: shoulder, clavicle, elbows, wrists, fingers, hips, knees, ankles and neck.
- Skin/hair/clothing materials: texture resolution, roughness, normal/bump maps, shading, eye separation, hair geometry and clipping.
- Rig: bone hierarchy, rest pose, skin weights, inverse bind matrices, facial bones and morph targets.
- Animation compatibility: whether the model can safely use the verified soccer clips without damaging proportions or skinning.
- Mobile rendering cost and frame-time impact.

## Important constraints
- Do not replace the current player model until its actual asset path and dependencies are understood.
- Do not change gameplay, controls, Firebase, ranked matchmaking, camera, or unrelated systems.
- Do not fake realism by merely changing material color, adding noise, or scaling body parts.
- Do not claim facial animation exists unless facial bones or morph targets are present and tested.
- Do not create procedural animation as a substitute for missing human animation.
- Do not modify or discard the five Pack 05 diagnostic files or the retarget branch work.
- Use only assets with clear free-use licensing; no paid assets, trials, subscriptions, or billing.
- Preserve mobile performance and the 60 FPS target.

## Decision gate
For each current character model, classify it:
A. Keep and improve: mesh, rig and topology are suitable; specify safe improvements.
B. Keep as animation test rig only: useful for retarget tests but not suitable as the production player.
C. Replace with a better free human model: explain why and list required compatibility criteria before any replacement.

Do not replace a production asset automatically. If a replacement is recommended, first provide exact candidate asset links, license evidence, skeleton/format details, and a migration plan. Wait for approval before swapping it into gameplay.

## Required deliverables
1. Character asset inventory with exact paths.
2. Current in-game screenshots: front, side, back and three-quarter.
3. Audit report identifying why the character looks doll-like, separating model, rig, materials, lighting and animation causes.
4. Keep/improve/test-only/replace recommendation for each model.
5. A prioritized repair plan with file-by-file changes.
6. Build and runtime test results, including mobile performance measurements if code changes are made.

Do not declare the character-quality stage complete until the actual in-game model has been identified and visually inspected. Do not merge changes to main without review.
