extends SceneTree

const FBX_DIR := "res://assets/mocap_pack05_eval"
const MODEL_PATH := "res://assets/target_models/beach_character.glb"
const MAP_PATH := "res://assets/pack05_bone_map_hierarchy_candidate.json"
const OUTPUT_DIR := "res://previews/pack05_retarget"
const FBX_FILES := [
    "01_Dribble_01_ue5.fbx",
    "02_Dribble_02_ue5.fbx",
    "08_Side_Foot_Kick_ue5.fbx",
    "09_Power_Kick_ue5.fbx",
    "15_Goalkeeper_Save_01_ue5.fbx",
    "18_Defending_01_ue5.fbx",
    "19_Defending_02_ue5.fbx",
]
const TRANSLATION_SCALE := 0.01
const SAMPLE_FRACTION := 0.5

func _initialize() -> void:
    call_deferred("_run")

func _find_skeleton(root: Node) -> Skeleton3D:
    if root is Skeleton3D:
        return root as Skeleton3D
    var found := root.find_children("*", "Skeleton3D", true, false)
    return found[0] as Skeleton3D if not found.is_empty() else null

func _find_player(root: Node) -> AnimationPlayer:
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

func _apply_retarget(source: Skeleton3D, target: Skeleton3D, pairs: Dictionary) -> Dictionary:
    var target_to_source := {}
    var missing: Array[String] = []
    for source_name in pairs.keys():
        var target_name: String = pairs[source_name]
        var source_index := source.find_bone(source_name)
        var target_index := target.find_bone(target_name)
        if source_index < 0 or target_index < 0:
            missing.append(str(source_name) + " -> " + target_name)
        else:
            target_to_source[target_index] = source_index

    target.reset_bone_poses()
    var desired_globals := {}
    for target_index in range(target.get_bone_count()):
        var parent_index := target.get_bone_parent(target_index)
        var parent_global := Transform3D.IDENTITY
        if parent_index >= 0:
            parent_global = desired_globals[parent_index]
        var target_local_rest := target.get_bone_rest(target_index)
        var target_global_rest := target.get_bone_global_rest(target_index)
        var desired_global := parent_global * target_local_rest
        if target_to_source.has(target_index):
            var source_index: int = target_to_source[target_index]
            var source_rest := source.get_bone_global_rest(source_index)
            var source_pose := source.get_bone_global_pose(source_index)
            var delta := source_rest.affine_inverse() * source_pose
            delta.origin *= TRANSLATION_SCALE
            if target.get_bone_name(target_index) == "Root":
                delta.origin = Vector3.ZERO
            desired_global = target_global_rest * delta
        var desired_local := parent_global.affine_inverse() * desired_global
        target.set_bone_pose(target_index, desired_local)
        desired_globals[target_index] = desired_global
    target.force_update_all_bone_transforms()
    return {"mapped": target_to_source.size(), "missing": missing}

func _run() -> void:
    var map_file := FileAccess.open(MAP_PATH, FileAccess.READ)
    if map_file == null:
        push_error("Cannot read candidate map")
        quit(2)
        return
    var map_data = JSON.parse_string(map_file.get_as_text())
    map_file.close()
    var pairs: Dictionary = map_data.get("source_to_target", {})

    DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUTPUT_DIR))
    var camera := Camera3D.new()
    camera.position = Vector3(2.5, 1.55, 3.4)
    camera.fov = 38.0
    camera.look_at(Vector3(0, 0.94, 0), Vector3.UP)
    get_root().add_child(camera)
    camera.current = true

    var light := DirectionalLight3D.new()
    light.rotation_degrees = Vector3(-38, -25, 0)
    light.light_energy = 2.2
    get_root().add_child(light)

    var world := WorldEnvironment.new()
    var environment := Environment.new()
    environment.background_mode = Environment.BG_COLOR
    environment.background_color = Color(0.12, 0.15, 0.18)
    environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    environment.ambient_light_color = Color(0.78, 0.82, 0.88)
    environment.ambient_light_energy = 0.7
    world.environment = environment
    get_root().add_child(world)

    var floor := MeshInstance3D.new()
    var plane := PlaneMesh.new()
    plane.size = Vector2(5, 5)
    floor.mesh = plane
    floor.position.y = -0.02
    var floor_material := StandardMaterial3D.new()
    floor_material.albedo_color = Color(0.17, 0.22, 0.17)
    floor_material.roughness = 1.0
    floor.material_override = floor_material
    get_root().add_child(floor)

    var output_files: Array[String] = []
    var errors: Array[String] = []
    for filename in FBX_FILES:
        var source_root := _load_scene(FBX_DIR + "/" + filename)
        var target_root := _load_scene(MODEL_PATH)
        if source_root == null or target_root == null:
            errors.append(filename + ": scene load failed")
            if source_root != null:
                source_root.queue_free()
            if target_root != null:
                target_root.queue_free()
            continue
        var source_skeleton := _find_skeleton(source_root)
        var target_skeleton := _find_skeleton(target_root)
        var player := _find_player(source_root)
        if source_skeleton == null or target_skeleton == null or player == null:
            errors.append(filename + ": skeleton or AnimationPlayer missing")
            source_root.queue_free()
            target_root.queue_free()
            continue
        var animations := player.get_animation_list()
        if animations.is_empty():
            errors.append(filename + ": no animation clip")
            source_root.queue_free()
            target_root.queue_free()
            continue
        var animation: Animation = player.get_animation(animations[0])
        if filename == FBX_FILES[0]:
            target_skeleton.reset_bone_poses()
            await process_frame
            await RenderingServer.frame_post_draw
            var neutral_image := get_root().get_texture().get_image()
            var neutral_path: String = OUTPUT_DIR + "/neutral_rest_pose.png"
            var neutral_error := neutral_image.save_png(ProjectSettings.globalize_path(neutral_path))
            if neutral_error == OK:
                output_files.append(neutral_path)
            else:
                errors.append("neutral target preview: PNG save failed " + str(neutral_error))
        player.play(animations[0])
        player.seek(animation.length * SAMPLE_FRACTION, true)
        source_skeleton.force_update_all_bone_transforms()
        var applied := _apply_retarget(source_skeleton, target_skeleton, pairs)
        if not applied.missing.is_empty():
            errors.append(filename + ": missing mapping " + str(applied.missing))
        await process_frame
        await RenderingServer.frame_post_draw
        var image := get_root().get_texture().get_image()
        var stem: String = filename.get_basename()
        var output_path: String = OUTPUT_DIR + "/" + stem + "_midpoint.png"
        var save_error := image.save_png(ProjectSettings.globalize_path(output_path))
        if save_error != OK:
            errors.append(filename + ": PNG save failed " + str(save_error))
        else:
            output_files.append(output_path)
        player.stop()
        source_root.queue_free()
        target_root.queue_free()
        await process_frame

    var output := {
        "purpose": "Rendered Godot preview of hierarchy-candidate retarget at 50% of each source clip. Visual inspection is still required.",
        "model": "beach_character.glb",
        "sample_fraction": SAMPLE_FRACTION,
        "translation_scale": TRANSLATION_SCALE,
        "candidate_mapping_pairs": pairs.size(),
        "previews": output_files,
        "errors": errors,
    }
    var out := FileAccess.open("res://pack05_visual_preview_report.json", FileAccess.WRITE)
    if out != null:
        out.store_string(JSON.stringify(output, "\t"))
        out.close()
    print(JSON.stringify(output, "\t"))
    quit(1 if not errors.is_empty() else 0)
