#!/usr/bin/env python3
"""Unit tests for the Pack 05 GLB rig inspection helpers."""
import importlib.util
import json
import struct
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("validate_pack05_mapping.py")
SPEC = importlib.util.spec_from_file_location("pack05_validator", SCRIPT)
VALIDATOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VALIDATOR)


def write_glb(path: Path, document: dict) -> None:
    payload = json.dumps(document, separators=(",", ":")).encode("utf-8")
    payload += b" " * ((4 - len(payload) % 4) % 4)
    total = 12 + 8 + len(payload)
    path.write_bytes(
        b"glTF"
        + struct.pack("<II", 2, total)
        + struct.pack("<II", len(payload), 0x4E4F534A)
        + payload
    )


class Pack05ValidatorTests(unittest.TestCase):
    def test_reads_skin_joints_and_morph_target_slots(self):
        document = {
            "nodes": [{"name": "Root"}, {"name": "Head"}, {"name": "Jaw"}],
            "skins": [{"joints": [0, 1]}],
            "meshes": [{"primitives": [{"targets": [{}, {}, {}]}]}],
        }
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "character.glb"
            write_glb(path, document)
            bones, morph_count = VALIDATOR.read_glb_rig_details(path)
        self.assertEqual(bones, {"Root", "Head"})
        self.assertEqual(morph_count, 3)

    def test_named_morph_targets_are_counted_without_double_counting(self):
        document = {
            "nodes": [{"name": "Head"}],
            "skins": [{"joints": [0]}],
            "meshes": [
                {"extras": {"targetNames": ["Blink", "Smile"]},
                 "primitives": [{"targets": [{}, {}]}]},
                {"extras": {"targetNames": ["Blink"]},
                 "primitives": [{"targets": [{}]}]},
            ],
        }
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "face.glb"
            write_glb(path, document)
            _, morph_count = VALIDATOR.read_glb_rig_details(path)
        self.assertEqual(morph_count, 2)

    def test_rejects_invalid_joint_indices(self):
        document = {
            "nodes": [{"name": "Root"}],
            "skins": [{"joints": [4]}],
            "meshes": [],
        }
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "broken.glb"
            write_glb(path, document)
            with self.assertRaisesRegex(ValueError, "invalid node index"):
                VALIDATOR.read_glb_rig_details(path)

    def test_maps_all_four_finger_segments_in_order(self):
        mapping = json.loads((SCRIPT.parent / "pack05_bone_map.json").read_text())
        pairs = mapping["source_to_target"]
        self.assertEqual(len(pairs), 59)
        for side in ("l", "r"):
            suffix = side.upper()
            for finger in ("index", "middle", "ring", "pinky"):
                for source_segment in range(4):
                    source_name = (
                        f"{finger}_metacarpal_{side}" if source_segment == 0
                        else f"{finger}_{source_segment:02d}_{side}"
                    )
                    target_name = f"{finger.title()}{source_segment + 1}.{suffix}"
                    self.assertEqual(pairs[source_name], target_name)

    def test_classifies_face_controls_separately_from_head(self):
        bones = {"Root", "Head", "Neck", "Jaw", "Eye.L", "UpperArm.L", "Foot.R"}
        groups = VALIDATOR.classify_body_rig(bones, {"Root", "UpperArm.L", "Foot.R"})
        self.assertEqual(groups["head_neck"]["bone_count"], 2)
        self.assertEqual(groups["face_controls"]["bones"], ["Eye.L", "Jaw"])
        self.assertEqual(groups["arms"]["mapped_count"], 1)
        self.assertEqual(groups["feet"]["mapped_count"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
