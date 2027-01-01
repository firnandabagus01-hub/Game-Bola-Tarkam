#!/usr/bin/env python3
"""Validate Pack 05 source-to-TARKAM bone-name coverage; no asset mutation."""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / "inspection" / "mocap_pack05_report.json"
MAP = ROOT / "scripts" / "mocap" / "pack05_bone_map_hierarchy_candidate.json"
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



def read_glb_rig_details(path: Path) -> tuple[set[str], int]:
    """Read skin joint names and morph-target count from a glTF 2.0 binary."""
    data = path.read_bytes()
    if len(data) < 20 or data[:4] != b"glTF":
        raise ValueError(f"{path.name}: invalid or truncated GLB header")
    version, total_length = struct.unpack_from("<II", data, 4)
    if version != 2 or total_length != len(data):
        raise ValueError(f"{path.name}: unsupported or truncated GLB")
    json_length, json_type = struct.unpack_from("<II", data, 12)
    if json_type != 0x4E4F534A or 20 + json_length > len(data):
        raise ValueError(f"{path.name}: invalid GLB JSON chunk")
    document = json.loads(data[20:20 + json_length].decode("utf-8").rstrip(" \t\r\n\0"))

    nodes = document.get("nodes", [])
    joints: set[str] = set()
    for skin in document.get("skins", []):
        for index in skin.get("joints", []):
            if not isinstance(index, int) or index < 0 or index >= len(nodes):
                raise ValueError(f"{path.name}: skin references invalid node index {index}")
            name = nodes[index].get("name")
            if name:
                joints.add(name)

    # Count named morph targets once; fall back to the largest target-slot count
    # when the exporter omitted targetNames.
    named_targets: set[str] = set()
    max_target_slots = 0
    for mesh in document.get("meshes", []):
        extras = mesh.get("extras", {})
        for name in extras.get("targetNames", []) if isinstance(extras, dict) else []:
            if isinstance(name, str):
                named_targets.add(name)
        for primitive in mesh.get("primitives", []):
            max_target_slots = max(max_target_slots, len(primitive.get("targets", [])))
    morph_count = len(named_targets) if named_targets else max_target_slots
    return joints, morph_count


def classify_body_rig(target_bones: set[str], mapped_targets: set[str]) -> dict:
    """Summarize available target joints by body region without inventing rig controls."""
    groups = {
        "head_neck": lambda name: name in {"Head", "Neck"},
        "face_controls": lambda name: any(token in name.lower() for token in
                                          ("jaw", "eye", "brow", "mouth", "lip", "cheek", "tongue", "face")),
        "torso_pelvis": lambda name: name in {"Root", "Hips", "Abdomen", "Torso", "Chest"},
        "arms": lambda name: name.startswith(("Shoulder.", "UpperArm.", "LowerArm.")),
        "hands_fingers": lambda name: name.startswith(("Wrist.", "Index", "Middle", "Ring", "Pinky", "Thumb")),
        "legs": lambda name: name.startswith(("UpperLeg.", "LowerLeg.")),
        "feet": lambda name: name.startswith(("Foot.", "Toe.")),
    }
    report = {}
    for group, predicate in groups.items():
        bones = sorted(name for name in target_bones if predicate(name))
        mapped = sorted(name for name in bones if name in mapped_targets)
        report[group] = {
            "bones": bones,
            "mapped_bones": mapped,
            "bone_count": len(bones),
            "mapped_count": len(mapped),
            "coverage_percent": round(100 * len(mapped) / len(bones), 1) if bones else 0.0,
        }
    return report

def main() -> int:
    report = json.loads(REPORT.read_text())
    mapping = json.loads(MAP.read_text())
    results = report.get("results", [])
    errors = []
    if report.get("fbx_count") != 7 or len(results) != 7:
        errors.append("Expected exactly seven inspected FBX files.")

    for item in results:
        if not item.get("loaded") or item.get("errors"):
            errors.append(f"{item.get('file', 'unknown FBX')} did not load cleanly.")
        if item.get("skeleton_count") != 1 or item.get("animation_players") != 1:
            errors.append(f"{item.get('file', 'unknown FBX')} must contain one skeleton and one AnimationPlayer.")
        if not item.get("animation_details"):
            errors.append(f"{item.get('file', 'unknown FBX')} has no animation details.")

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
            "target_bones_without_source_mapping": sorted(target_bones - set(targets)),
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
    track_inventory = {}
    for item in results:
        for animation in item.get("animation_details", []):
            for track in animation.get("tracks", []):
                path = track.get("path", "")
                if any(path.startswith(prefix) for prefix in mapping["track_policy"]["ignore_prefixes"]):
                    track_counts["facial_tracks_ignored"] += 1
                else:
                    track_counts["non_facial_tracks"] += 1
                    track_inventory[path] = track_inventory.get(path, 0) + 1

    output = {
        "status": "pass" if not errors else "fail",
        "source_bone_count": len(source_bones),
        "mapped_bone_pairs": len(pairs),
        "intentionally_excluded_source_bones_present": sorted(set(mapping["excluded_source_bones"]) & source_bones),
        "target_models": model_results,
        "track_counts": track_counts,
        "unique_non_facial_track_paths": len(track_inventory),
        "non_facial_track_path_inventory": dict(sorted(track_inventory.items())),
        "errors": errors,
        "retargeting_warning": mapping["retargeting_warning"],
    }
    OUT.write_text(json.dumps(output, indent=2) + "\n")
    print(json.dumps(output, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
