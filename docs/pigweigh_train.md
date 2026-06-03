# pigweigh_train — Model Training

## Overview

Two parallel approaches to pig weight estimation from images. Both are classification models that predict a discrete weight class from a single top/side-view pig photo.

---

## Approach 1: YOLOv6s-cls (ultralytics)

### Training
- **Model**: `yolo26s-cls.pt` (YOLOv6 Small classification, 26M params)
- **Input**: 224×224 RGB images
- **Classes**: 95 weight classes (31kg–192kg, discrete)
- **Batch**: 192, **Epochs**: 100, **Dropout**: 0.35
- **Device**: GPU (CUDA)

### Results
| Metric | Value |
|--------|-------|
| Train loss (final) | 0.067 |
| Validation loss (final) | 15.44 (severe overfitting) |
| Top-1 accuracy | ~2.3% (essentially random) |
| TFLite validation accuracy | ~37.7% |

The model overfits severely. Validation accuracy is barely above random chance for 95 classes.

### Export Chain
```
.pt (PyTorch) → ONNX (2.12 GB) → TF SavedModel → TFLite
```

The `convert_to_tflite.py` script handles conversion and adds a critical preprocessing wrapper:
- YOLO exports TFLite expecting `[0, 1]` input pixels
- Flutter app passes raw `[0, 255]` pixels
- Script wraps the SavedModel with a `÷255` normalization op as the first graph node

### Output Files
| File | Size | Format |
|------|------|--------|
| `best.pt` | 1.07 GB | PyTorch checkpoint |
| `last.pt` | 1.07 GB | PyTorch checkpoint (last epoch) |
| `best.onnx` | 2.12 GB | ONNX export |
| `best_float32.tflite` | 2.12 GB | Float32 TFLite |
| `best_float16.tflite` | 1.06 GB | Float16 TFLite |

---

## Approach 2: MobileNetV2 (TensorFlow/Keras)

### Architecture
- **Backbone**: MobileNetV2 (ImageNet pre-trained, 224×224 input)
- **Preprocessing**: `Rescaling(scale=1/127.5, offset=-1)` baked into model (raw `[0,255]` in → `[-1,1]` internally)
- **Head**: GAP → Dense(256) → BatchNorm → ReLU → Dropout(0.35) → Dense(num_classes, softmax)
- **Softmax baked in**: Flutter reads probabilities directly (no post-processing)

### Training Pipeline (3-phase)
1. **Head only** (15 epochs, lr=1e-3): Base frozen, train new classification head
2. **Fine-tune top** (30 epochs, lr=5e-5): Unfreeze last 50 backbone layers
3. **Full model** (10 epochs, lr=5e-6): All layers unfrozen (optional, skip with `--full-epochs 0`)

### Features
- **Class weights**: Inverse-frequency weighting for heavily imbalanced dataset (39kg: 460 images, 48kg: 14 images)
- **Augmentation**: HorizontalFlip, RandomRotation(±18°), RandomZoom(±10%), RandomTranslation(±5%), RandomBrightness(±25%), RandomContrast(±25%)
- **Callbacks**: ModelCheckpoint (val_accuracy), EarlyStopping (patience=10), ReduceLROnPlateau (factor=0.4)

### Output (to `output/`)
- `best_model.keras`
- `pig_weight_estimation.tflite` (float32)
- `pig_weight_estimation_int8.tflite` (optional INT8)
- `pig_weight_labels.txt` (numerically sorted)

---

## Dataset

| Split | Classes | Notes |
|-------|---------|-------|
| Train | ~95 folders (31kg–192kg) | ~10,600 images, heavily imbalanced |
| Valid | 53 folders | Smaller subset |
| Test | 80 folders | Held-out |

Images are 224×224 RGB photographs of pigs from top/side views.

---

## Labels

- **YOLO**: Alphabetically sorted by filesystem (e.g. `100kg`, `101kg`, …, `99kg`)
- **MobileNetV2**: Numerically sorted (`31kg`, `33kg`, …, `192kg`)

The old Flutter app uses 34 labels (17 weight classes × 2 views: Top/Side), not the full 95 YOLO classes. This mismatch needs reconciliation in the new architecture.

---

## Current Model (.pt) — Key Facts

| Property | Value |
|----------|-------|
| Model type | YOLOv6s-cls (ultralytics) |
| File | `yolo26s-cls.pt` (root of repo) |
| Params | ~26M |
| Input | 224×224×3 |
| Classes | 95 (not yet finalized) |
| Accuracy | Poor (~37.7% on TFLite validation) |

---

## Serving Plan (New Architecture)

In the new architecture, the model will be served differently:

- **Model file**: `yolo26s-cls.pt` (or a retrained `.pt`) stays in the `backend/` folder
- **No conversion needed**: The Python FastAPI backend loads the `.pt` directly via `ultralytics.YOLO()`
- **Inference endpoint**: `POST /predict` (image upload → weight class + confidence)
- **No more TFLite/ExecuTorch**: The mobile app becomes a thin client; inference moves to the server

This eliminates the ONNX → TF SavedModel → TFLite conversion chain and the `÷255` normalization wrapper.
