extends SceneTree

const FBX_DIR := "res://assets/mocap_pack05_eval"
const MODEL_DIR := "res://assets/target_models"
const MAP_PATH := "res://assets/pack05_bone_map.json"
const OUTPUT_PATH := "res://pack05_rest_pose_comparison.json"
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

func _initialize() -> void:
    call_deferred("_run")

func _find_skeleton(root: Node) -> Skeleton3D:
    if root is Skeleton3D:
        return root as Skeleton3D
    var found := root.find_children("*", "Skeleton3D", true, false)
    if found.is_empty():
        return null
    return found[0] as Skeleton3D

func _vec(v: Vector3) -> Array:
    return [v.x, v.y, v.z]

func _quat(q: Quaternion) -> Array:
    return [q.x, q.y, q.z, q.w]

func _transform_snapshot(transform: Transform3D) -> Dictionary:
    return {
        "origin": _vec(transform.origin),
        "rotation_xyzw": _quat(transform.basis.get_rotation_quaternion()),
        "scale": _vec(transform.basis.get_scale()),
    }

func _mesh_node_details(root: Node3D, skeleton: Skeleton3D) -> Array:
    var mesh_nodes: Array = []
    if root is MeshInstance3D:
        mesh_nodes.append(root)
    mesh_nodes.append_array(root.find_children("*", "MeshInstance3D", true, false))
    var details: Array = []
    for mesh_node in mesh_nodes:
        if not mesh_node is MeshInstance3D:
            continue
        var item := {
            "name": str(mesh_node.name),
            "local_transform": _transform_snapshot(mesh_node.transform),
            "root_relative_transform": _transform_snapshot(root.global_transform.affine_inverse() * mesh_node.global_transform),
            "mesh_aabb_position": _vec(mesh_node.get_aabb().position),
            "mesh_aabb_size": _vec(mesh_node.get_aabb().size),
            "skeleton_path": str(mesh_node.skeleton),
            "skin_bind_count": 0,
            "skin_bind_bones": [],
        }
        var skin: Skin = mesh_node.skin
        if skin != null:
            item.skin_bind_count = skin.get_bind_count()
            for bind_index in range(skin.get_bind_count()):
                var bone_index := skin.get_bind_bone(bind_index)
                item.skin_bind_bones.append({
                    "bind_index": bind_index,
                    "bone_index": bone_index,
                    "bind_name": skin.get_bind_name(bind_index),
                    "bone_name": skeleton.get_bone_name(bone_index) if bone_index >= 0 and bone_index < skeleton.get_bone_count() else "",
                    "bind_pose_origin": _vec(skin.get_bind_pose(bind_index).origin),
                    "bind_pose_scale": _vec(skin.get_bind_pose(bind_index).basis.get_scale()),
                })
        details.append(item)
    return details

func _mesh_bounds_in_root(root: Node3D) -> Dictionary:
    var mesh_nodes: Array = []
    if root is MeshInstance3D:
        mesh_nodes.append(root)
    mesh_nodes.append_array(root.find_children("*", "MeshInstance3D", true, false))
    var has_bounds := false
    var minimum := Vector3(INF, INF, INF)
    var maximum := Vector3(-INF, -INF, -INF)
    var root_inverse := root.global_transform.affine_inverse()
    for mesh_node in mesh_nodes:
        if not mesh_node is MeshInstance3D:
            continue
        var aabb: AABB = mesh_node.get_aabb()
        for corner in range(8):
            var local_point := aabb.get_endpoint(corner)
            var root_point: Vector3 = root_inverse * mesh_node.global_transform * local_point
            minimum = minimum.min(root_point)
            maximum = maximum.max(root_point)
            has_bounds = true
    if not has_bounds:
        return {"mesh_count": mesh_nodes.size(), "available": false}
    var height := maximum.y - minimum.y
    return {
        "mesh_count": mesh_nodes.size(),
        "available": true,
        "minimum": _vec(minimum),
        "maximum": _vec(maximum),
        "raw_height": height,
        "current_runtime_base_scale_for_1_92m": 1.92 / height if height > 0.000001 else null,
    }

func _bone_snapshot(skeleton: Skeleton3D) -> Dictionary:
    var result := {}
    for index in range(skeleton.get_bone_count()):
        var parent_index := skeleton.get_bone_parent(index)
        var local_rest := skeleton.get_bone_rest(index)
        var global_rest := skeleton.get_bone_global_rest(index)
        result[skeleton.get_bone_name(index)] = {
            "index": index,
            "parent": skeleton.get_bone_name(parent_index) if parent_index >= 0 else "",
            "local_origin": _vec(local_rest.origin),
            "local_rotation": _quat(local_rest.basis.get_rotation_quaternion()),
            "local_scale": _vec(local_rest.basis.get_scale()),
            "global_origin": _vec(global_rest.origin),
            "global_rotation": _quat(global_rest.basis.get_rotation_quaternion()),
        }
    return result

func _load_scene_skeleton(path: String) -> Dictionary:
    var packed = load(path)
    if packed == null or not packed is PackedScene:
        return {"error": "Could not load PackedScene: " + path}
    var instance = packed.instantiate()
    if instance == null:
        return {"error": "Could not instantiate: " + path}
    get_root().add_child(instance)
    var root_node := instance as Node3D
    var skeleton := _find_skeleton(instance)
    if skeleton == null:
        instance.queue_free()
        return {"error": "No Skeleton3D found: " + path}
    var snapshot := _bone_snapshot(skeleton)
    var count := skeleton.get_bone_count()
    var root_transform := _transform_snapshot(root_node.transform) if root_node != null else {}
    var skeleton_transform := _transform_snapshot(skeleton.transform)
    var mesh_bounds := _mesh_bounds_in_root(root_node) if root_node != null else {"available": false}
    var mesh_details := _mesh_node_details(root_node, skeleton) if root_node != null else []
    instance.queue_free()
    return {
        "bone_count": count,
        "bones": snapshot,
        "root_transform": root_transform,
        "skeleton_transform": skeleton_transform,
        "mesh_bounds_in_root": mesh_bounds,
        "mesh_node_details": mesh_details,
    }

func _run() -> void:
    var map_file := FileAccess.open(MAP_PATH, FileAccess.READ)
    if map_file == null:
        push_error("Cannot read bone map")
        quit(2)
        return
    var map_data = JSON.parse_string(map_file.get_as_text())
    map_file.close()
    if not map_data is Dictionary:
        push_error("Bone map JSON is invalid")
        quit(2)
        return
    var pairs: Dictionary = map_data.get("source_to_target", {})
    var source_reference: Dictionary = {}
    var source_errors: Array[String] = []
    for filename in FBX_FILES:
        var loaded := _load_scene_skeleton(FBX_DIR + "/" + filename)
        if loaded.has("error"):
            source_errors.append(loaded.error)
            continue
        if source_reference.is_empty():
            source_reference = loaded.bones
        else:
            var current: Dictionary = loaded.bones
            if current.keys().size() != source_reference.keys().size():
                source_errors.append(filename + ": source skeleton bone count differs")
            else:
                for source_name in source_reference.keys():
                    if not current.has(source_name):
                        source_errors.append(filename + ": source skeleton bone names differ")
                        break
    var models: Array = []
    for filename in MODEL_FILES:
        var target := _load_scene_skeleton(MODEL_DIR + "/" + filename)
        if target.has("error"):
            models.append({"model": filename, "error": target.error})
            continue
        var target_bones: Dictionary = target.bones
        var rows: Array = []
        var missing_source: Array[String] = []
        var missing_target: Array[String] = []
        var parent_mismatches: Array = []
        for source_name in pairs.keys():
            var target_name: String = pairs[source_name]
            if not source_reference.has(source_name):
                missing_source.append(source_name)
                continue
            if not target_bones.has(target_name):
                missing_target.append(target_name)
                continue
            var source_bone: Dictionary = source_reference[source_name]
            var target_bone: Dictionary = target_bones[target_name]
            var source_parent: String = source_bone.parent
            var target_parent: String = target_bone.parent
            var expected_target_parent: String = str(pairs.get(source_parent, ""))
            var parent_matches := expected_target_parent.is_empty() or expected_target_parent == target_parent
            if not parent_matches:
                parent_mismatches.append({
                    "source_bone": source_name,
                    "target_bone": target_name,
                    "source_parent": source_parent,
                    "expected_target_parent": expected_target_parent,
                    "actual_target_parent": target_parent,
                })
            var source_local := Vector3(source_bone.local_origin[0], source_bone.local_origin[1], source_bone.local_origin[2])
            var target_local := Vector3(target_bone.local_origin[0], target_bone.local_origin[1], target_bone.local_origin[2])
            rows.append({
                "source_bone": source_name,
                "target_bone": target_name,
                "source_parent": source_parent,
                "target_parent": target_parent,
                "expected_target_parent": expected_target_parent,
                "parent_matches": parent_matches,
                "source_local_rest_origin": source_bone.local_origin,
                "target_local_rest_origin": target_bone.local_origin,
                "source_local_rest_rotation_xyzw": source_bone.local_rotation,
                "target_local_rest_rotation_xyzw": target_bone.local_rotation,
                "source_global_rest_origin": source_bone.global_origin,
                "target_global_rest_origin": target_bone.global_origin,
                "source_local_offset_length": source_local.length(),
                "target_local_offset_length": target_local.length(),
                "local_offset_length_ratio_target_over_source": target_local.length() / source_local.length() if source_local.length() > 0.00001 else null,
            })
        models.append({
            "model": filename,
            "target_bone_count": target.bone_count,
            "target_root_transform": target.root_transform,
            "target_skeleton_transform": target.skeleton_transform,
            "target_mesh_bounds_in_root": target.mesh_bounds_in_root,
            "target_mesh_node_details": target.mesh_node_details,
            "target_bone_hierarchy": target_bones,
            "mapped_pair_count": rows.size(),
            "missing_source_bones": missing_source,
            "missing_target_bones": missing_target,
            "parent_relationship_mismatches": parent_mismatches,
            "mapped_rest_pose_pairs": rows,
        })
    var output := {
        "purpose": "Diagnostic rest-pose and hierarchy comparison only; not a retargeted animation preview.",
        "source_skeleton_bone_count": source_reference.size(),
        "source_bone_hierarchy": source_reference,
        "source_errors": source_errors,
        "mapping_pair_count": pairs.size(),
        "models": models,
        "interpretation_warning": "Source and target coordinate systems, bind poses, mesh skin weights, root motion, and animation deformation are not corrected by this report. Raw transform differences are diagnostic and must not be applied directly as offsets.",
    }
    var out := FileAccess.open(OUTPUT_PATH, FileAccess.WRITE)
    if out == null:
        push_error("Cannot write rest-pose report")
        quit(2)
        return
    out.store_string(JSON.stringify(output, "\t"))
    out.close()
    print(JSON.stringify(output, "\t"))
    quit(1 if not source_errors.is_empty() else 0)
