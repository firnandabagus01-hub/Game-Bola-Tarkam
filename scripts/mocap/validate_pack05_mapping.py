#!/usr/bin/env python3
"""Validate Pack 05 source-to-TARKAM bone-name coverage; no asset mutation."""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / "inspection" / "mocap_pack05_report.json"
MAP = ROOT / "scripts" / "mocap" / "pack05_bone_map.json"
MODELS = [
    ROOT / "public/models/beach_character.glb",
    ROOT / "public/models/casual_character.glb",
    ROOT / "public/models/hoodie_character.glb",
    ROOT / "public/models/punk.glb",
]
OUT = ROOT / "inspection" / "pack05_mapping_validation.json"


def read_glb_joint_names(path: Path) -> set[str]:
    data = path.read_bytes()
    if data[:4] != b"glTF":
        raise ValueError(f"{path.name}: invalid GLB magic")
    version, total_length = struct.unpack_from("<II", data, 4)
    if version != 2 or total_length != len(data):
        raise ValueError(f"{path.name}: unsupported or truncated GLB")
    json_length, json_type = struct.unpack_from("<II", data, 12)
    if json_type != 0x4E4F534A:
        raise ValueError(f"{path.name}: first GLB chunk is not JSON")
    document = json.loads(data[20:20 + json_length].decode("utf-8").rstrip(" \t\r\n\0"))
    names = set()
    for skin in document.get("skins", []):
        for index in skin.get("joints", []):
            node = document.get("nodes", [])[index]
            if node.get("name"):
                names.add(node["name"])
    return names


def main() -> int:
    report = json.loads(REPORT.read_text())
    mapping = json.loads(MAP.read_text())
    results = report.get("results", [])
    errors = []
    if report.get("fbx_count") != 7 or len(results) != 7:
        errors.append("Expected exactly seven inspected FBX files.")

    source_sets = [set(item.get("bone_names", [])) for item in results]
    if source_sets and any(names != source_sets[0] for names in source_sets[1:]):
        errors.append("Pack 05 FBX skeleton bone lists are not identical.")
    source_bones = source_sets[0] if source_sets else set()

    pairs = mapping["source_to_target"]
    targets = list(pairs.values())
    if len(targets) != len(set(targets)):
        errors.append("Two source bones map to the same target bone.")
    missing_source = sorted(set(pairs) - source_bones)
    if missing_source:
        errors.append("Mapped source bones missing from FBX: " + ", ".join(missing_source))

    model_results = []
    for model in MODELS:
        if not model.is_file():
            errors.append(f"Missing target model: {model.relative_to(ROOT)}")
            continue
        target_bones, morph_target_count = read_glb_rig_details(model)
        missing_target = sorted(set(targets) - target_bones)
        body_groups = classify_body_rig(target_bones, set(targets))
        facial_bones = body_groups["face_controls"]["bones"]
        model_results.append({
            "model": str(model.relative_to(ROOT)),
            "target_joint_count": len(target_bones),
            "mapped_pairs": len(pairs) - len(missing_target),
            "missing_target_bones": missing_target,
            "body_rig_coverage": body_groups,
            "facial_rig": {
                "facial_bone_count": len(facial_bones),
                "facial_bones": facial_bones,
                "morph_target_count": morph_target_count,
                "ready_for_expression_animation": bool(facial_bones or morph_target_count),
            },
        })
        if missing_target:
            errors.append(f"{model.name} lacks mapped target bones: " + ", ".join(missing_target))

    track_counts = {"facial_tracks_ignored": 0, "non_facial_tracks": 0}
    for item in results:
        for animation in item.get("animation_details", []):
            for track in animation.get("tracks", []):
                path = track.get("path", "")
                if any(path.startswith(prefix) for prefix in mapping["track_policy"]["ignore_prefixes"]):
                    track_counts["facial_tracks_ignored"] += 1
                else:
                    track_counts["non_facial_tracks"] += 1

    output = {
        "status": "pass" if not errors else "fail",
        "source_bone_count": len(source_bones),
        "mapped_bone_pairs": len(pairs),
        "intentionally_excluded_source_bones_present": sorted(set(mapping["excluded_source_bones"]) & source_bones),
        "target_models": model_results,
        "track_counts": track_counts,
        "errors": errors,
        "retargeting_warning": mapping["retargeting_warning"],
    }
    OUT.write_text(json.dumps(output, indent=2) + "\n")
    print(json.dumps(output, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
