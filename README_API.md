# YOLOv11 Reporting Agent — API README

This document contains quick API usage examples and notes about payload conventions, model versioning, and LLM defaults for the reporting agent.

Base URL (replace with your backend):

    https://api.example.local

1) Upload image (multipart/form-data)

Example cURL:

```powershell
curl -X POST "https://api.example.local/api/upload-image" `
  -H "Accept: application/json" `
  -F "image=@C:/path/to/image.jpg" `
  -F "patient_id=12345" `
  -F "study_date=2025-10-20"
```

Response (example):

```json
{
  "upload_id": "a1b2c3d4",
  "file_path": "uploads/image_a1b2c3d4.jpg",
  "preview_url": "/uploads/image_a1b2c3d4.jpg"
}
```

2) Run inference

Example cURL:

```powershell
curl -X POST "https://api.example.local/api/infer" `
  -H "Content-Type: application/json" `
  -d '{"upload_id":"a1b2c3d4","model":"onnx","threshold":0.25}'
```

Response (example):

```json
{
  "request_id": "r123",
  "detections": [
    {"label":"pneumonia","confidence":0.94,"bbox":[120,80,420,360]}
  ],
  "heatmaps": null
}
```

3) Generate report

Example cURL:

```powershell
curl -X POST "https://api.example.local/api/generate-report" `
  -H "Content-Type: application/json" `
  -d '{
    "patient": {"name":"John Doe","id":"12345","age":68,"sex":"M","clinical_history":"Fever, cough"},
    "study": {"modality":"CXR","view":"AP","date":"2025-10-20"},
    "detections": [{"label":"pneumonia","confidence":0.94,"bbox":[120,80,420,360]}],
    "options": {"style":"concise","include_recommendations":true,"language":"en"}
  }'
```

Response (example):

```json
{
  "report_id": "rep-001",
  "report_text": "Findings...\nImpression...",
  "summary": {"impression":"Right lower lobe consolidation...","findings":["Right lower lobe consolidation"],"recommendations":["Follow-up in 48-72 hours"]}
}
```

Conventions and important notes

- bbox coordinate convention: by default the API uses pixel coordinates in the format [x_min, y_min, x_max, y_max]. If normalized coordinates are required, add an `image_width` and `image_height` field to the `infer` response and set a `coords_type: "normalized"` flag. Frontend and backend must agree on the format.
- Model versioning: inference responses should include model metadata in headers or the JSON body, e.g. `model_name: "yolov11"`, `model_version: "2025-10-20-v1"`, and the `onnx`/`pt` files should be tagged with a release or commit SHA. This is critical for reproducibility.
- LLM defaults: when calling an LLM for report generation, prefer deterministic settings for clinical text. Example defaults:
  - temperature: 0.0 - 0.2
  - max_tokens: 512
  - stop sequences: ["\n\n", "<END>"]
  - response_format: when `options.style` is `structured`, request both a natural-language `report_text` and a JSON `summary` object with `impression`, `findings`, and `recommendations` fields.

Security and privacy

- Do not send PHI to third-party LLMs unless you have a signed DPA and appropriate encryption/consent; prefer on-prem or private cloud deployments for any PHI-containing text.
- Use TLS for all API requests and store files encrypted at rest where possible.

If you want, I can also add an OpenAPI UI (Swagger) file and a small script to validate requests against the JSON Schemas.
