# Architecture and Flow Diagrams

This document contains rough flow diagrams (Mermaid) and plain-text descriptions for the main flows and the overall architecture of the project. You can preview Mermaid diagrams in editors that support Mermaid or by using online viewers.

## Overview

- Frontend: `aura-radiology` Next.js app — handles image capture/upload, UI for review, and report generation requests.
- Backend: `pneumonia_backend.py` — serves image upload, inference, and report generation endpoints. May use Flask, FastAPI, or similar.
- Models: `best.onnx`, `best.pt` — detection models used for inference.
- Storage: `uploads/` (images), `outputs/` (inference outputs and reports)
- LLM: external or on-prem model used for report text generation

## Mermaid: overall architecture

```mermaid
flowchart LR
  subgraph Frontend
    A[User Browser]
    B[Next.js App - aura-radiology]
    A --> B
  end

  subgraph Backend
    C[pneumonia_backend.py]
    D[Inference Worker]
    E[Report Generator (LLM)]
    F[File Storage: uploads/ outputs/]
    B -->|HTTP upload| C
    C -->|store image| F
    C -->|queue infer| D
    D -->|detections| C
    C -->|call report| E
    E -->|report json/text| C
    C -->|store report| F
  end

  subgraph Models
    G[best.onnx]
    H[best.pt]
    D --> G
    D --> H
  end

  subgraph External
    I[Optional LLM Provider]
    E --> I
  end
```

## Mermaid: Upload → Inference → Report flow

```mermaid
sequenceDiagram
  participant U as User
  participant FE as Frontend (Next.js)
  participant BE as Backend (pneumonia_backend.py)
  participant IW as Inference Worker
  participant M as Model (best.onnx / best.pt)
  participant LLM as Report Generator
  participant S as Storage (uploads/ outputs/)

  U->>FE: capture/upload image + patient metadata
  FE->>BE: POST /api/upload-image (multipart)
  BE->>S: write image to uploads/
  BE->>IW: POST /api/infer (upload_id)
  IW->>M: run model inference
  M-->>IW: detections (bbox, label, confidence)
  IW-->>BE: return detections
  BE->>FE: return inference result
  FE->>BE: POST /api/generate-report (detections + patient)
  BE->>LLM: build prompt + request
  LLM-->>BE: report_text + JSON summary
  BE->>S: write report to outputs/
  BE-->>FE: return report
```

## Mermaid: Model management & versioning

```mermaid
flowchart LR
  ModelRegistry[(Model Registry)]
  Dev[Model Dev / Training]
  CI[CI / Artifact Build]
  Deploy[Model Deployment]
  ProdInference[Inference Worker]

  Dev --> CI --> ModelRegistry --> Deploy --> ProdInference
  ProdInference -->|metadata| ModelRegistry
```

## Mermaid: Deployment topology (simple)

```mermaid
flowchart LR
  subgraph Cloud / On-prem
    A[API Server (pneumonia_backend.py)]
    B[Inference Worker (GPU/CPU)]
    C[File Storage (S3 / local)]
    D[LLM (on-prem or external)]
  end

  FE --> A
  A --> B
  B --> C
  A --> D
  A --> C
```

## Plain text descriptions

1. Upload flow
   - User uploads image via Next.js UI.
   - Frontend calls POST /api/upload-image with file and optional metadata.
   - Backend stores file in `uploads/`, returns `upload_id` and preview URL.

2. Inference flow
   - Frontend or backend triggers /api/infer with `upload_id`.
   - Inference worker loads image from `uploads/`, runs model (`best.onnx` or `best.pt`), and returns detections.
   - Backend attaches model metadata (name/version) and returns to frontend.

3. Report generation
   - Frontend requests report generation (POST /api/generate-report) sending patient metadata, detections, and options.
   - Backend builds a prompt and calls the LLM (on-prem or external) to generate `report_text` and `summary`.
   - Backend stores the report in `outputs/` and returns it to the frontend.

4. Model management
   - Models are trained/updated offline and pushed to a registry with `model_name`, `model_version`, and `artifact_id`.
   - Inference workers should record the model metadata into the inference response for traceability.

5. Deployment
   - Backend and inference worker can be packaged in Docker containers.
   - The LLM should be either a managed/cloud provider (with DPA) or an internal service to avoid PHI leakage.

## Notes & next steps

- If you'd like I can also produce PNG/SVG exports of these diagrams or add a simple `diagrams/` folder containing pre-rendered images.
- I can also add a small README describing how to run a Swagger UI for the `openapi.yml` file.

*** End of file
