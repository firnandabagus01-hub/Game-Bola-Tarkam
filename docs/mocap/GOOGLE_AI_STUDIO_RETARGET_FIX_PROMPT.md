# Google AI Studio — Pack 05 FBX-to-GLB Retarget Repair

Work only on a development branch. Do not merge to main or overwrite the live preview until visual validation passes.

## Project context
Target: beach_character.glb (62 bones, 12 skinned meshes). Source archive: Tarkam-Soccer-Mocap-Evaluation.zip, containing:
- 01_Dribble_01_ue5.fbx
- 02_Dribble_02_ue5.fbx
- 08_Side_Foot_Kick_ue5.fbx
- 09_Power_Kick_ue5.fbx
- 15_Goalkeeper_Save_01_ue5.fbx
- 18_Defending_01_ue5.fbx
- 19_Defending_02_ue5.fbx

A previous automated run reported 7/7 clips processed and zero runtime errors, but rendered previews showed severe deformation: folded torso, elongated limbs and displaced feet. A successful CI run is NOT proof of correct retargeting.

## Required audit
Inspect the existing retarget implementation and relevant model/animation code. Check:
1. Source and target skeleton hierarchies and actual parent-child relationships.
2. Source/target bind and rest transforms, local/world quaternions, inverse bind matrices and mesh bind matrices.
3. Coordinate conversion, FBX axis correction, units (centimetres vs metres), root transforms and scale.
4. Skinning influences and whether target skinned meshes share the expected skeleton.
5. Animation track bindings; sample the actual animated source bones, not duplicate skeleton objects.
6. Whether the retarget formula transfers rotations in the correct basis and solves target-local transforms using the current target parent's world transform.

Do not assume matching names mean matching axes, rest pose or hierarchy. Do not blindly add/remove a 90-degree rotation or change translation scale without measurements. Do not animate target bone positions unless the rig and source data require it.

## Required repair
Implement a mathematically consistent retarget method that preserves the target character's original bind pose and mesh deformation. Keep the target character and game architecture. Do not replace mocap with procedural motion or use a generic roll as a slide tackle. Do not invent facial bones/blendshapes; the current target GLB has no facial rig.

## Required visual tests
Render every one of the seven clips on the same target GLB at first frame, 25%, 50%, 75% and final frame. Also render the untouched bind pose. Save preview images and a machine-readable report.

A clip passes only if:
- torso, head and limbs remain connected and anatomically plausible;
- no limb stretches, folds, flips or detaches unexpectedly;
- feet and hands remain attached to their joints;
- original mesh proportions and bind pose are preserved;
- motion resembles the source clip, not an unrelated fallback;
- no missing or unresolved animation bindings occur.

If a clip fails, mark it failed and do not activate it in gameplay. Report failed bones, transforms and likely cause. Never declare success based only on track count or completed rendering.

## Performance and safety
Preserve mobile performance and target 60 FPS. Keep expensive retarget conversion in an offline/build-time pipeline where practical; do not retarget FBX every gameplay frame. Do not change Firebase, ranked matchmaking, controls, gameplay rules or unrelated assets.

## Deliverables
- Focused code fix on a development branch.
- Before/after visual previews for all seven clips.
- Report with source/target mapping, hierarchy validation, unit/axis conversion and per-clip pass/fail.
- Build/test results.
- Clear statement of what is and is not ready to merge.

Do not merge to main until visual acceptance criteria pass.
