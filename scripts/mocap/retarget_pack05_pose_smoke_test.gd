extends SceneTree

const FBX_DIR := "res://assets/mocap_pack05_eval"
const MODEL_DIR := "res://assets/target_models"
const MAP_PATH := "res://assets/pack05_bone_map_hierarchy_candidate.json"
const OUTPUT_PATH := "res://pack05_retarget_pose_smoke_test.json"
const FBX_FILES := [
    "01_Dribble_01_ue5.fbx",
    "02_Dribble_02_ue5.fbx",
    "08_Side_Foot_Kick_ue5.fbx",
    "09_Power_Kick_ue5.fbx",
    "15_Goalkeeper_Save_01_ue5.fbx",
    "18_Defending_01_ue5.fbx",
    "19_Defending_02_ue5.fbx",
]
const MODEL_FILES := [
    "beach_character.glb",
    "casual_character.glb",
    "hoodie_character.glb",
    "punk.glb",
]
const TRANSLATION_SCALE := 0.01
const SAMPLE_FRACTIONS := [0.0, 0.25, 0.5, 0.75, 0.9]

func _initialize() -> void:
    call_deferred("_run")

func _find_skeleton(root: Node) -> Skeleton3D:
    if root is Skeleton3D:
        return root as Skeleton3D
    var found := root.find_children("*", "Skeleton3D", true, false)
    return found[0] as Skeleton3D if not found.is_empty() else null

func _find_animation_player(root: Node) -> AnimationPlayer:
    if root is AnimationPlayer:
        return root as AnimationPlayer
    var found := root.find_children("*", "AnimationPlayer", true, false)
    return found[0] as AnimationPlayer if not found.is_empty() else null

func _load_scene(path: String) -> Node:
    var packed = load(path)
    if packed == null or not packed is PackedScene:
        return null
    var instance = packed.instantiate()
    if instance != null:
        get_root().add_child(instance)
    return instance

func _run_one(source_file: String, model_file: String, pairs: Dictionary) -> Dictionary:
    var source_root := _load_scene(FBX_DIR + "/" + source_file)
    var target_root := _load_scene(MODEL_DIR + "/" + model_file)
    if source_root == null or target_root == null:
        if source_root != null:
            source_root.queue_free()
        if target_root != null:
            target_root.queue_free()
        return {"source": source_file, "model": model_file, "error": "Could not load source or target scene"}
    var source_skeleton := _find_skeleton(source_root)
    var target_skeleton := _find_skeleton(target_root)
    var player := _find_animation_player(source_root)
    if source_skeleton == null or target_skeleton == null or player == null:
        source_root.queue_free()
        target_root.queue_free()
        return {"source": source_file, "model": model_file, "error": "Missing Skeleton3D or AnimationPlayer"}

    var animation_names := player.get_animation_list()
    if animation_names.is_empty():
        source_root.queue_free()
        target_root.queue_free()
        return {"source": source_file, "model": model_file, "error": "No source animation"}
    var animation_name: StringName = animation_names[0]
    var animation: Animation = player.get_animation(animation_name)
    var source_indices := {}
    for i in range(source_skeleton.get_bone_count()):
        source_indices[source_skeleton.get_bone_name(i)] = i
    var target_to_source := {}
    var missing_pairs: Array[String] = []
    for source_name in pairs.keys():
        var target_name: String = pairs[source_name]
        var source_index := source_skeleton.find_bone(source_name)
        var target_index := target_skeleton.find_bone(target_name)
        if source_index < 0 or target_index < 0:
            missing_pairs.append(str(source_name) + " -> " + target_name)
        else:
            target_to_source[target_index] = source_index

    var sample_results: Array = []
    var max_reconstruction_error := 0.0
    var max_target_pose_translation := 0.0
    var max_target_pose_rotation_degrees := 0.0
    var max_translation_detail := {}
    var max_rotation_detail := {}
    var root_motion_samples: Array = []
    for fraction in SAMPLE_FRACTIONS:
        target_skeleton.reset_bone_poses()
        player.play(animation_name)
        player.seek(animation.length * fraction, true)
        source_skeleton.force_update_all_bone_transforms()

        var desired_globals := {}
        for target_index in range(target_skeleton.get_bone_count()):
            var parent_index := target_skeleton.get_bone_parent(target_index)
            var parent_global := Transform3D.IDENTITY
            if parent_index >= 0:
                parent_global = desired_globals[parent_index]
            var target_local_rest := target_skeleton.get_bone_rest(target_index)
            var target_global_rest := target_skeleton.get_bone_global_rest(target_index)
            var desired_global := parent_global * target_local_rest

            if target_to_source.has(target_index):
                var source_index: int = target_to_source[target_index]
                var source_rest := source_skeleton.get_bone_global_rest(source_index)
                var source_pose := source_skeleton.get_bone_global_pose(source_index)
                var source_delta := source_rest.affine_inverse() * source_pose
                source_delta.origin *= TRANSLATION_SCALE
                if target_skeleton.get_bone_name(target_index) == "Root":
                    root_motion_samples.append({
                        "fraction": fraction,
                        "source_root_motion": [
                            source_delta.origin.x / TRANSLATION_SCALE,
                            source_delta.origin.y / TRANSLATION_SCALE,
                            source_delta.origin.z / TRANSLATION_SCALE,
                        ],
                        "scaled_root_motion": [source_delta.origin.x, source_delta.origin.y, source_delta.origin.z],
                    })
                    # Gameplay physics owns player translation; do not double-apply FBX root travel.
                    source_delta.origin = Vector3.ZERO
                desired_global = target_global_rest * source_delta

            var desired_local := parent_global.affine_inverse() * desired_global
            target_skeleton.set_bone_pose(target_index, desired_local)
            desired_globals[target_index] = desired_global

            var motion_delta := target_local_rest.affine_inverse() * desired_local
            var translation_amount := motion_delta.origin.length()
            if translation_amount > max_target_pose_translation:
                max_target_pose_translation = translation_amount
                max_translation_detail = {
                    "bone": target_skeleton.get_bone_name(target_index),
                    "sample_fraction": fraction,
                    "length": translation_amount,
                }
            var rotation_amount := rad_to_deg(motion_delta.basis.get_rotation_quaternion().angle_to(Quaternion.IDENTITY))
            if rotation_amount > max_target_pose_rotation_degrees:
                max_target_pose_rotation_degrees = rotation_amount
                max_rotation_detail = {
                    "bone": target_skeleton.get_bone_name(target_index),
                    "sample_fraction": fraction,
                    "degrees": rotation_amount,
                }

        target_skeleton.force_update_all_bone_transforms()
        var sample_error := 0.0
        for target_index in target_to_source.keys():
            var actual := target_skeleton.get_bone_global_pose(target_index)
            var expected: Transform3D = desired_globals[target_index]
            sample_error = max(sample_error, actual.origin.distance_to(expected.origin))
        max_reconstruction_error = max(max_reconstruction_error, sample_error)

        var key_bones := {}
        for bone_name in ["Root", "Body", "Hips", "Abdomen", "Torso", "Chest", "Neck", "Head", "UpperLeg.L", "LowerLeg.L", "Foot.L", "UpperLeg.R", "LowerLeg.R", "Foot.R"]:
            var index := target_skeleton.find_bone(bone_name)
            if index >= 0:
                var pose := target_skeleton.get_bone_global_pose(index)
                key_bones[bone_name] = {
                    "global_origin": [pose.origin.x, pose.origin.y, pose.origin.z],
                    "global_rotation_xyzw": [
                        pose.basis.get_rotation_quaternion().x,
                        pose.basis.get_rotation_quaternion().y,
                        pose.basis.get_rotation_quaternion().z,
                        pose.basis.get_rotation_quaternion().w,
                    ],
                }
        sample_results.append({
            "fraction": fraction,
            "time_seconds": animation.length * fraction,
            "max_global_reconstruction_error": sample_error,
            "key_bones": key_bones,
        })

    player.stop()
    source_root.queue_free()
    target_root.queue_free()
    return {
        "source": source_file,
        "model": model_file,
        "animation": str(animation_name),
        "duration_seconds": animation.length,
        "mapped_pairs": target_to_source.size(),
        "missing_pairs": missing_pairs,
        "translation_scale": TRANSLATION_SCALE,
        "max_global_reconstruction_error": max_reconstruction_error,
        "max_target_pose_translation": max_target_pose_translation,
        "max_target_pose_rotation_degrees": max_target_pose_rotation_degrees,
        "max_translation_detail": max_translation_detail,
        "max_rotation_detail": max_rotation_detail,
        "root_motion_samples": root_motion_samples,
        "samples": sample_results,
    }

func _run() -> void:
    var map_file := FileAccess.open(MAP_PATH, FileAccess.READ)
    if map_file == null:
        push_error("Cannot read hierarchy candidate map")
        quit(2)
        return
    var map_data = JSON.parse_string(map_file.get_as_text())
    map_file.close()
    if not map_data is Dictionary:
        push_error("Hierarchy candidate map JSON is invalid")
        quit(2)
        return
    var pairs: Dictionary = map_data.get("source_to_target", {})
    var results: Array = []
    var failures: Array[String] = []
    for model_file in MODEL_FILES:
        for source_file in FBX_FILES:
            var result := _run_one(source_file, model_file, pairs)
            if result.has("error") or not result.get("missing_pairs", []).is_empty():
                failures.append(source_file + " / " + model_file + ": " + str(result.get("error", result.get("missing_pairs"))))
            results.append(result)
    var output := {
        "purpose": "Numerical pose-retarget smoke test only. It does not prove mesh deformation quality or authorize gameplay use.",
        "candidate_map": "pack05_bone_map_hierarchy_candidate.json",
        "source_to_target_translation_scale": TRANSLATION_SCALE,
        "sample_fractions": SAMPLE_FRACTIONS,
        "combination_count": results.size(),
        "failure_count": failures.size(),
        "failures": failures,
        "results": results,
        "warning": "Global-rest delta retargeting is a prototype. Visual skin deformation, foot contact, root-motion policy, and animation quality still require inspection before enabling clips.",
    }
    var out := FileAccess.open(OUTPUT_PATH, FileAccess.WRITE)
    if out == null:
        push_error("Cannot write pose retarget smoke test report")
        quit(2)
        return
    out.store_string(JSON.stringify(output, "\t"))
    out.close()
    print("Pack05 retarget smoke test: " + str(results.size()) + " combinations; failures=" + str(failures.size()))
    quit(1 if not failures.is_empty() else 0)
