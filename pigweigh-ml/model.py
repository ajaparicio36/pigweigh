import io
from pathlib import Path
from typing import TypedDict

from PIL import Image
from ultralytics import YOLO

MODEL_PATH = Path(__file__).parent / "models" / "pigweigh.pt"

_model: YOLO | None = None


class Detection(TypedDict):
    weight_kg: int
    view: str
    confidence: float
    class_name: str


class InferenceResult(TypedDict):
    weight_kg: int
    view: str
    confidence: float
    class_name: str
    detection_count: int
    all_detections: list[Detection]


def _parse_class_name(class_name: str) -> tuple[int, str]:
    weight_str, view = class_name.split("_")
    return int(weight_str.replace("KG", "")), view


def get_model() -> YOLO:
    global _model
    if _model is None:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(f"Model not found at {MODEL_PATH}")
        _model = YOLO(str(MODEL_PATH))
    return _model


def predict(image_bytes: bytes) -> InferenceResult:
    model = get_model()
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    results = model.predict(source=image, imgsz=640, verbose=False)

    detections: list[Detection] = []

    for result in results:
        if result.boxes is None:
            continue
        for box in result.boxes:
            class_id = int(box.cls.item())
            confidence = float(box.conf.item())
            class_name = model.names.get(class_id, f"unknown_{class_id}")
            weight_kg, view = _parse_class_name(class_name)
            detections.append(
                Detection(
                    weight_kg=weight_kg,
                    view=view,
                    confidence=round(confidence, 4),
                    class_name=class_name,
                )
            )

    if not detections:
        return InferenceResult(
            weight_kg=0,
            view="",
            confidence=0.0,
            class_name="",
            detection_count=0,
            all_detections=[],
        )

    best = max(detections, key=lambda d: d["confidence"])

    return InferenceResult(
        weight_kg=best["weight_kg"],
        view=best["view"],
        confidence=best["confidence"],
        class_name=best["class_name"],
        detection_count=len(detections),
        all_detections=detections,
    )
