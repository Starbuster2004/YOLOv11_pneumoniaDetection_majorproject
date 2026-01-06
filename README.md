
# 🫁 RSNA Pneumonia Detection & AI Reporting System

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![YOLOv11](https://img.shields.io/badge/YOLO-v11-orange)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104-green)

> **A cutting-edge medical imaging solution combining YOLOv11 object detection with GenAI-powered medical reporting.**

## 🌟 Overview

This project implements a state-of-the-art **Pneumonia Detection System** using the **YOLOv11** architecture, trained on the RSNA Pneumonia Detection Challenge dataset. Beyond simple detection, it integrates a **Generative AI (LLM)** pipeline to automatically draft comprehensive medical reports based on visual findings and patient metadata.

The system features a separate modern **Next.js** frontend for an intuitive user experience and a robust **FastAPI** backend handling inference and orchestration.

![Dashboard Preview](https://via.placeholder.com/1200x600?text=Dashboard+Preview+Image)

## ✨ Key Features

-   **⚡ Real-Time Detection**: Utilizes **YOLOv11m** for millisecond-latency detection of lung opacities/lesions.
-   **🤖 AI Medical Reports**: Generates structured, professional radiologist-style reports using **Llama 3.2 Vision** (via Groq) or **Gemini/Claude** (via OpenRouter).
-   **📹 Live Camera Analysis**: WebSocket-powered real-time inference on webcam feeds for instant screening.
-   **🖼️ DICOM Support**: Native support for medical DICOM files with automatic preprocessing (CLAHE, normalization).
-   **📊 Interactive Dashboard**: Modern dark-mode UI with zoomable image viewer, confidence heatmaps, and stats.
-   **🔧 Configurable Pipeline**: Adjustable confidence thresholds, IoU, and AI model settings.

## 🏗️ Architecture

The system is built as a decoupled full-stack application:

*   **Frontend**: Next.js 14, TailwindCSS, Framer Motion, Lucide Icons.
*   **Backend**: FastAPI, Uvicorn, PyTorch, Ultralytics YOLO.
*   **AI/LLM**: Groq API (Llama Vision) or OpenRouter (Universal).
*   **Storage**: Local file system (uploads/outputs) - *Scalable to S3*.

### Core Workflow
1.  **Ingest**: User uploads X-Ray (DICOM/JPG/PNG) or streams camera.
2.  **Preprocess**: Backend applies CLAHE enhancement and resizing (640x640).
3.  **Detect**: YOLOv11 runs inference to find bounding boxes of pneumonia.
4.  **Reason**: Detection results + Image are sent to the Vision LLM.
5.  **Report**: LLM generates clinical findings, impression, and recommendations.

## 🚀 Getting Started

### Prerequisites
-   Python 3.10+
-   Node.js 18+
-   CUDA-capable GPU (Recommended for faster inference)

### 1. Backend Setup

```bash
# Clone the repository
git clone https://github.com/Starbuster2004/YOLOv11_pneumoniaDetection_majorproject.git
cd YOLOv11_pneumoniaDetection_majorproject

# Create a virtual environment
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/Mac
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure Environment
# Copy example env or create one
# Ensure you set your GROQ_API_KEY in .env
```

### 2. Frontend Setup

```bash
cd aura-radiology

# Install dependencies
npm install

# Start development server
npm run dev
```

### 3. Running the System

1.  **Start Backend**:
    ```bash
    # From root directory
    start_backend.bat
    # OR manually:
    python pneumonia_backend.py
    ```
    Backend will run at: `http://localhost:8000` (Docs: `/docs`)

2.  **Start Frontend**:
    ```bash
    cd aura-radiology
    npm run dev
    ```
    Frontend will run at: `http://localhost:3000`

## 📁 Project Structure

```
├── aura-radiology/        # Next.js Frontend Application
│   ├── app/              # App Router pages
│   ├── components/       # UI Components
│   └── lib/              # API clients & utilities
├── models/               # Model artifacts directory
├── pneumonia_backend.py  # Main FastAPI Application Entry
├── best.pt               # YOLOv11 Trained Weights
├── requirements.txt      # Python Dependencies
├── .env                  # Configuration & Secrets
└── start_backend.bat     # Quick start script
```

## 🛠️ Configuration (.env)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `MODEL_PATH` | Path to YOLO `.pt` file | `best.pt` |
| `CONF_THRESHOLD` | Detection confidence | `0.01` (Medical) |
| `GROQ_API_KEY` | API Key for LLM Reports | Required |
| `GROQ_MODEL` | Vision Model ID | `llama-3.2-11b-vision-preview` |
| `ENABLE_AI_REPORTS` | Toggle LLM features | `true` |

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1.  Fork the project
2.  Create your feature branch (`git checkout -b feature/AmazingFeature`)
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4.  Push to the branch (`git push origin feature/AmazingFeature`)
5.  Open a Pull Request

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

## 🙏 Acknowledgments

-   **Ultralytics** for YOLOv11.
-   **RSNA** for the dataset.
-   **Groq** for ultra-fast inference API.
