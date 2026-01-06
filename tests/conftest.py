"""
Pytest configuration and fixtures for MediScan Radiology System tests
"""

import pytest
import asyncio
import tempfile
import os
import shutil
from pathlib import Path
from typing import Generator, AsyncGenerator
from fastapi.testclient import TestClient
from unittest.mock import Mock, patch, MagicMock
import numpy as np
from PIL import Image
import io
import base64

# Import the main application
from pneumonia_backend import app, initialize_detector, Config
try:
    from rsna_detection_backend import RSNADetectionEngine, MedicalReportGenerator, LLMConfig
except Exception:
    # Provide lightweight stubs when optional heavy dependencies are not available
    class RSNADetectionEngine:
        def __init__(self, *args, **kwargs):
            pass

        def generate_clinical_findings(self, result):
            return ""

    class MedicalReportGenerator:
        def __init__(self, *args, **kwargs):
            pass

        def parse_report_sections(self, text):
            return {}

    class LLMConfig:
        def __init__(self, provider="", api_key="", model="", max_tokens=1500, temperature=0.2):
            self.provider = provider
            self.api_key = api_key
            self.model = model
            self.max_tokens = max_tokens
            self.temperature = temperature

@pytest.fixture(scope="session")
def event_loop():
    """Create an instance of the default event loop for the test session."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()

@pytest.fixture
def test_client():
    """Create a test client for the FastAPI application."""
    return TestClient(app)

@pytest.fixture
def mock_detector():
    """Create a mock detector for testing."""
    mock_detector = Mock(spec=RSNADetectionEngine)
    mock_detector.get_info.return_value = {
        "models_loaded": ["yolo11s", "yolo11m"],
        "ensemble_mode": True,
        "tta_enabled": True
    }
    return mock_detector

@pytest.fixture
def mock_report_generator():
    """Create a mock report generator for testing."""
    mock_generator = Mock(spec=MedicalReportGenerator)
    return mock_generator

@pytest.fixture
def sample_image():
    """Create a sample test image."""
    # Create a simple test image
    img = Image.new('RGB', (640, 640), color='white')
    # Add some content to make it look like an X-ray
    pixels = np.array(img)
    # Add some noise to simulate X-ray texture
    noise = np.random.randint(0, 50, pixels.shape, dtype=np.uint8)
    pixels = np.clip(pixels.astype(np.int16) + noise, 0, 255).astype(np.uint8)
    img = Image.fromarray(pixels)
    
    # Convert to bytes
    img_bytes = io.BytesIO()
    img.save(img_bytes, format='PNG')
    img_bytes.seek(0)
    return img_bytes.getvalue()

@pytest.fixture
def sample_dicom_data():
    """Create sample DICOM data for testing."""
    # This is a minimal DICOM file structure for testing
    dicom_data = b'\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'  # 16 bytes
    dicom_data += b'DICM'  # DICOM magic number
    dicom_data += b'\x00\x00\x00\x00'  # More padding
    return dicom_data

@pytest.fixture
def temp_upload_dir():
    """Create a temporary upload directory for testing."""
    temp_dir = tempfile.mkdtemp()
    yield temp_dir
    shutil.rmtree(temp_dir)

@pytest.fixture
def sample_detection_result():
    """Create a sample detection result for testing."""
    return {
        "analysis_id": "test-analysis-123",
        "timestamp": "2024-01-01T00:00:00Z",
        "model_used": "Ensemble (yolo11s, yolo11m) + TTA",
        "has_pneumonia": True,
        "confidence": 0.85,
        "num_detections": 2,
        "risk_level": "Moderate",
        "affected_area_percentage": 12.5,
        "bounding_boxes": [
            {
                "x1": 100, "y1": 150, "x2": 200, "y2": 250,
                "confidence": 0.85, "area_percentage": 8.0
            },
            {
                "x1": 300, "y1": 200, "x2": 400, "y2": 300,
                "confidence": 0.75, "area_percentage": 4.5
            }
        ],
        "processing_time_ms": 1250.5,
        "image_dimensions": {"width": 640, "height": 640},
        "detailed_findings": "Two areas of increased opacity detected in the lung fields with moderate confidence.",
        "ensemble_info": {
            "models_used": ["yolo11s", "yolo11m"],
            "tta_count": 8,
            "predictions_fused": 8,
            "wbf_enabled": True
        }
    }

@pytest.fixture
def sample_medical_report():
    """Create a sample medical report for testing."""
    return {
        "analysis_id": "test-analysis-123",
        "patient_info": {
            "age": "45",
            "gender": "Male",
            "symptoms": "Cough, fever, chest pain",
            "history": "No significant medical history"
        },
        "clinical_findings": "Two focal areas of increased opacity in the right lower lobe and left upper lobe, consistent with pneumonia.",
        "impression": "Bilateral pneumonia with moderate severity based on AI analysis.",
        "recommendations": [
            "Clinical correlation with patient symptoms",
            "Consider antibiotic therapy",
            "Follow-up imaging in 4-6 weeks",
            "Monitor oxygen saturation"
        ],
        "severity_assessment": "Moderate",
        "follow_up_instructions": "Follow up in 24-48 hours for clinical assessment. Seek immediate care if breathing difficulties worsen.",
        "disclaimer": "This AI-generated report requires review by a qualified radiologist.",
        "generated_by": "GEMINI gemini-2.0-flash-exp",
        "timestamp": "2024-01-01T00:00:00Z"
    }

@pytest.fixture
def mock_llm_config():
    """Create a mock LLM configuration for testing."""
    return LLMConfig(
        provider="gemini",
        api_key="test-api-key",
        model="gemini-2.0-flash-exp",
        max_tokens=1500,
        temperature=0.2
    )

@pytest.fixture(autouse=True)
def setup_test_environment(monkeypatch, temp_upload_dir):
    """Set up test environment variables and directories."""
    # Mock environment variables
    monkeypatch.setenv("USE_ENSEMBLE", "true")
    monkeypatch.setenv("MODEL_PATH_SINGLE", "test_models/single.pt")
    monkeypatch.setenv("MODEL_PATH_S", "test_models/yolo11s.pt")
    monkeypatch.setenv("MODEL_PATH_M", "test_models/yolo11m.pt")
    monkeypatch.setenv("CONF_THRESHOLD", "0.25")
    monkeypatch.setenv("IOU_THRESHOLD", "0.5")
    monkeypatch.setenv("USE_TTA", "true")
    monkeypatch.setenv("ENABLE_AI_REPORTS", "true")
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setenv("REPORT_MODEL", "google/gemini-2.0-flash-exp:free")
    monkeypatch.setenv("LOG_LEVEL", "INFO")
    
    # Set test directories
    monkeypatch.setattr(Config, "UPLOAD_DIR", Path(temp_upload_dir) / "uploads")
    monkeypatch.setattr(Config, "OUTPUT_DIR", Path(temp_upload_dir) / "outputs")
    
    # Create directories
    Config.UPLOAD_DIR.mkdir(exist_ok=True)
    Config.OUTPUT_DIR.mkdir(exist_ok=True)

@pytest.fixture
def mock_httpx_client():
    """Create a mock httpx client for testing API calls."""
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "choices": [{
                "message": {
                    "content": "Test medical report content"
                }
            }]
        }
        mock_response.text = "Test response"
        
        mock_client.return_value.__aenter__.return_value.post.return_value = mock_response
        yield mock_client
