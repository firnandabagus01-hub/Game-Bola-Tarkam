# TARKAM SORE — Unique Male Youth Character and Complete Rig Pipeline

Status: strict asset intake gate. No production model is replaced and no candidate is approved yet.

## Non-negotiable player requirements

All playable footballers are male children/teenagers. Every team must have its own distinct human mesh and identity. Changing shirt colours, names or numbers does not make a new character.

Each character must have believable child/teen proportions and a complete skinned rig from head to feet. A stated bone count is not proof of completeness.

## Mandatory skeleton coverage

- Head/neck: pelvis-to-spine chain, chest, clavicles, neck and head; jaw/eye/face controls where facial animation is expected.
- Arms: clavicle, upper arm, elbow/forearm, wrist and palm on both sides.
- Hands: separate thumb, index, middle, ring and pinky chains on BOTH hands, with articulated phalanges (not one rigid hand bone). Skin weights must deform knuckles and palm correctly.
- Legs: hips, upper legs, knees, lower legs, ankles and feet on both sides.
- Feet: toe/ball-of-foot articulation on both feet for planted steps, turns and kicking.
- Rig must include stable hierarchy, valid inverse bind matrices, sane skin weights, consistent scale and no broken joints.

## Goalkeeper hand requirements

A keeper must be able to spread fingers, oppose the thumbs, close both hands around the ball, cushion the catch, secure it against the chest, hold it, and throw/roll it. This needs articulated fingers and wrists plus tested animation/IK or hand-to-ball contact. A generic wave animation is not a goalkeeper catch test.

## Candidate-source audit

Poly Molly models with 25 bones and explicitly no finger bones are rejected for production intake. They must not be used as player models or accepted as a shortcut.

Current male child leads:
- [Male Child 01](https://models.codelove.in/models/male-child-01/) — source lists 80 bones, 6,660 triangles, 1.43 m, 10 clips, GLB, MIT commercial use.
- [Male Child 02](https://models.codelove.in/models/male-child-02/) — source lists 80 bones, 7,310 triangles, 1.43 m, 10 clips, GLB, MIT commercial use.

Important: the source pages publish only the total of 80 bones, not the detailed hierarchy proving finger, toe and face coverage. Therefore both are **unverified candidates**, not accepted rigs. The actual GLB skeleton must be inspected before either can pass. No claim is made that their 80 bones include complete fingers or toes.


Additional source-screening results:
- [Grab3D Teenager](https://grab3d.com/models/characters/teen-character/) is a male teen and CC0, but its published rigged versions are approximately 375k–751k triangles. That is unsuitable for the target mobile roster without substantial retopology/LOD work, and its page does not establish the required finger/toe hierarchy. It is not an accepted candidate.
- [Innerscene Leo child](https://www.innerscene.com/tools/library/3d-parts/leo-3d-person-child-standing-88a69d44) is a CC0 boy model, but it is a static mesh with no armature or animation. It cannot pass the player-rig gate as supplied.
- The available [Innerscene 163-bone male base](https://www.innerscene.com/tools/library/3d-parts/male-base-mesh-3d-person-rigged-a-pose-380e6d89) and [Vinish 65-bone bodies](https://vinish.dev/free-3d-models/base-bodies) document useful finger/toe or finger coverage, but are adult-height references rather than child/teen player bodies.
- Screening conclusion: the two CodeLove child GLBs remain the only currently shortlisted low-poly male-child leads, but neither is approved until its actual GLB is inspected. No source found in this screening establishes a ready-to-ship roster of 20 distinct youth players with the required complete rig.

A useful rig/animation reference is [Vinish 65-bone humanoid library](https://vinish.dev/free-3d-models/base-bodies) and its [143-clip animation library](https://vinish.dev/free-3d-models/animation-library). Its documentation explicitly lists three articulated joints plus end bones for each finger and compatible locomotion clips. However, the listed base male bodies are adult-height (1.66–1.93 m), so they are a skeleton/animation reference only, not approved child/teen player bodies. CC BY 4.0 credit is required.\n\nA second technical reference is [Innerscene male base mesh](https://www.innerscene.com/tools/library/3d-parts/male-base-mesh-3d-person-rigged-a-pose-380e6d89): CC0, 163 bones, with fingers, toes and face explicitly listed. It is an adult male, about 109k triangles, so it is **not** a production youth character and is too heavy to adopt unchanged for mobile. It is useful as a detailed rig-coverage reference only.

## Automated acceptance gate

A model cannot be marked approved unless all of these are verified from the actual GLB:
1. Skeleton node hierarchy contains complete left/right finger chains, including thumbs and all four fingers.
2. Both feet have toe articulation.
3. Head/neck and any required face controls are present and weighted.
4. Mesh skin weights deform every required region correctly.
5. Hand poses can open, spread, oppose and close around a football-sized sphere.
6. Keeper catch, secure, hold and throw tests pass without clipping or floating ball.
7. Football tests pass: idle, walk, jog, sprint, turn, stop, kick, tackle, fall and get-up.
8. Visual inspection from front, side, back and three-quarter views confirms natural human anatomy.
9. Android match-roster performance meets the 60 FPS target with suitable LODs.

The code registry defaults every uninspected rig field to unverified. Production assignment rejects any asset without explicit complete-rig approval. The new `npm run validate:character-rig -- path/to/model.glb` command checks GLB v2 structure, skinned joint names, all 15 articulated finger chains (3 joints × 5 fingers × 2 hands), toe base/end on both feet, body chain, inverse-bind-matrix presence and JOINTS_0/WEIGHTS_0 attributes. This is a structural gate only; visual deformation, ball grip and keeper motion still require viewport testing.

## Roster and production rules

- Stable player ID and unique visible asset ID per player.
- No visible mesh reuse between players or teams in the same career universe.
- Reuse a validated skeleton standard and animation clips only after compatibility tests.
- Preserve existing production GLBs until replacements pass all gates.
- First target: at least 20 genuinely distinct accepted male player models for two teams; expand the pool for every additional team.
- Free/commercially usable assets only; no paid pack, trial, subscription or billing.
