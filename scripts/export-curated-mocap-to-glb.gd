extends SceneTree

const SOURCE_ROOT := "res://assets/mocap_intake"
const OUTPUT_ROOT := "res://output/curated"
const REPORT_PATH := "res://output/curated/mocap_conversion_manifest.json"
const EXPORT_FPS := 60.0

func _initialize() -> void:
	call_deferred("_run")

func _list_sources(path: String) -> Array[String]:
	var files: Array[String] = []
	var dir := DirAccess.open(path)
	if dir == null:
		return files
	dir.list_dir_begin()
	var name := dir.get_next()
	while name != "":
		if name != "." and name != "..":
			var full := path.path_join(name)
			if dir.current_is_dir():
				files.append_array(_list_sources(full))
			elif name.to_lower().ends_with(".fbx") or name.to_lower().ends_with(".glb"):
				files.append(full)
		name = dir.get_next()
	dir.list_dir_end()
	return files

func _run() -> void:
	var output_absolute := ProjectSettings.globalize_path(OUTPUT_ROOT)
	DirAccess.make_dir_recursive_absolute(output_absolute)
	var sources := _list_sources(SOURCE_ROOT)
	sources.sort()
	var results: Array[Dictionary] = []
	var failures: Array[String] = []

	for source_path in sources:
		var result: Dictionary = await _export_one(source_path)
		results.append(result)
		if not bool(result.get("ok", false)):
			failures.append(str(result.get("source", source_path)) + ": " + str(result.get("error", "unknown export error")))

	var report := {
		"godot_version": Engine.get_version_info(),
		"export_fps": EXPORT_FPS,
		"source_count": sources.size(),
		"expected_source_count": 17,
		"export_count": results.filter(func(item): return bool(item.get("ok", false))).size(),
		"results": results,
		"failures": failures,
		"limitations": [
			"GLB conversion preserves source animation tracks but does not retarget them to the TARKAM youth rig.",
			"Successful export does not prove visual motion quality, foot contact, or gameplay suitability.",
			"Retargeted clips still require target-rig deformation and camera review."
		]
	}
	var report_file := FileAccess.open(REPORT_PATH, FileAccess.WRITE)
	if report_file == null:
		push_error("Cannot write conversion manifest")
		quit(2)
		return
	report_file.store_string(JSON.stringify(report, "\t"))
	report_file.close()
	print(JSON.stringify(report, "\t"))
	quit(1 if sources.size() != 17 or not failures.is_empty() else 0)

func _export_one(source_path: String) -> Dictionary:
	var relative := source_path.trim_prefix(SOURCE_ROOT + "/")
	var stem := source_path.get_file().get_basename()
	var output_path := OUTPUT_ROOT.path_join(stem + ".glb")
	var resource = load(source_path)
	if resource == null or not resource is PackedScene:
		return {"source": relative, "ok": false, "error": "Source did not load as PackedScene"}

	var instance: Node = resource.instantiate()
	if instance == null:
		return {"source": relative, "ok": false, "error": "Could not instantiate source scene"}
	root.add_child(instance)
	await process_frame

	var source_clips: Array[Dictionary] = []
	var players := instance.find_children("*", "AnimationPlayer", true, false)
	for player in players:
		for animation_name in player.get_animation_list():
			if str(animation_name).to_upper() == "RESET":
				continue
			var animation: Animation = player.get_animation(animation_name)
			if animation == null:
				continue
			source_clips.append({
				"name": str(animation_name),
				"duration_seconds": animation.length,
				"track_count": animation.get_track_count()
			})

	if source_clips.is_empty():
		instance.queue_free()
		await process_frame
		return {"source": relative, "ok": false, "error": "No non-RESET animation clips found"}

	var document := GLTFDocument.new()
	document.image_format = "None"
	var state := GLTFState.new()
	state.bake_fps = EXPORT_FPS
	state.create_animations = true
	state.use_named_skin_binds = true

	var append_error := document.append_from_scene(instance, state)
	if append_error != OK:
		instance.queue_free()
		await process_frame
		return {"source": relative, "ok": false, "error": "GLTFDocument.append_from_scene failed: " + error_string(append_error)}

	var exported_animations := state.get_animations().size()
	if exported_animations == 0:
		instance.queue_free()
		await process_frame
		return {"source": relative, "ok": false, "error": "GLTF export contains zero animations"}

	var write_error := document.write_to_filesystem(state, output_path)
	instance.queue_free()
	await process_frame
	if write_error != OK:
		return {"source": relative, "ok": false, "error": "GLB write failed: " + error_string(write_error)}

	var absolute_output := ProjectSettings.globalize_path(output_path)
	if not FileAccess.file_exists(output_path):
		return {"source": relative, "ok": false, "error": "Output GLB was not created"}
	var output_size := FileAccess.get_file_as_bytes(output_path).size()
	if output_size < 1024:
		return {"source": relative, "ok": false, "error": "Output GLB is unexpectedly small"}

	return {
		"source": relative,
		"output": output_path.trim_prefix("res://"),
		"output_bytes": output_size,
		"source_animation_count": source_clips.size(),
		"exported_animation_count": exported_animations,
		"source_clips": source_clips,
		"ok": true
	}
