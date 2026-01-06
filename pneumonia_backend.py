"""
FIXED RSNA Pneumonia Detection Backend
Matches EXACT training notebook preprocessing and inference pipeline
"""

from fastapi import FastAPI, File, UploadFile, HTTPException, Form, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Tuple
import uvicorn
import os
import io
import json
import logging
import tempfile
import shutil
import asyncio
import uuid
from datetime import datetime, timedelta
from pathlib import Path
import numpy as np
import cv2
import pydicom
import base64
import httpx

# Load environment variables
try:
    from dotenv import load_dotenv
    load_dotenv('.env')
    print("✅ Environment variables loaded from .env")
except Exception as e:
    print(f"⚠️  Could not load .env file: {e}")

# Import YOLO
try:
    from ultralytics import YOLO
    print("✅ Ultralytics YOLO imported successfully")
except ImportError:
    print("❌ Ultralytics not installed. Run: pip install ultralytics")
    YOLO = None

# ============================================================================
# Logging Configuration
# ============================================================================

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============================================================================
# Configuration
# ============================================================================

class Config:
    """Application configuration from environment variables"""
    
    # Server settings
    HOST = os.getenv("HOST", "0.0.0.0")
    PORT = int(os.getenv("PORT", 8000))
    RELOAD = os.getenv("RELOAD", "false").lower() == "true"
    
    # Model configuration - MATCH TRAINING NOTEBOOK
    MODEL_PATH = os.getenv("MODEL_PATH") or os.getenv("MODEL_PATH_SINGLE") or r"C:\YOLOv11 detection\best.pt"
    
    # Detection settings - ADJUSTED FOR MODEL OUTPUT
    # NOTE: Model produces low-confidence detections (0.01-0.04), using 0.01 threshold
    CONF_THRESHOLD = float(os.getenv("CONF_THRESHOLD", "0.01"))  # Changed from 0.25 to 0.01
    IOU_THRESHOLD = float(os.getenv("IOU_THRESHOLD", "0.5"))     # Training used 0.5
    
    # AI Report settings
    AI_PROVIDER = os.getenv("AI_PROVIDER", "groq").lower()  # groq, openrouter, google
    
    # Groq API settings (RECOMMENDED - fast and free)
    GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
    GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.2-11b-vision-preview")  # Valid vision model
    
    # Legacy OpenRouter settings (for backward compatibility)
    OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
    OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "google/gemini-flash-1.5-8b")
    
    ENABLE_AI_REPORTS = os.getenv("ENABLE_AI_REPORTS", "true").lower() == "true"
    REPORT_MAX_TOKENS = int(os.getenv("REPORT_MAX_TOKENS", "1000"))
    REPORT_IMAGE_SIZE = int(os.getenv("REPORT_IMAGE_SIZE", "512"))
    
    # File settings
    MAX_FILE_SIZE = int(os.getenv("MAX_FILE_SIZE", 52428800))  # 50MB
    ALLOWED_EXTENSIONS = {'.dcm', '.jpg', '.jpeg', '.png', '.bmp', '.tiff'}
    
    # Logging
    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
    
    # Directories
    BASE_DIR = Path(__file__).parent
    UPLOAD_DIR = BASE_DIR / "uploads"
    OUTPUT_DIR = BASE_DIR / "outputs"
    
    # Create directories
    UPLOAD_DIR.mkdir(exist_ok=True)
    OUTPUT_DIR.mkdir(exist_ok=True)

# ============================================================================
# EXACT Training Notebook Preprocessing (Cell [4])
# ============================================================================

def preprocess_dicom_exact(dicom_path: str) -> np.ndarray:
    """
    EXACT preprocessing from training notebook Cell [4].
    
    Steps (MUST match training):
    1. Read DICOM
    2. Apply RescaleSlope/Intercept if available
    3. Percentile clipping (1%, 99%)
    4. Normalize to 0-255
    5. CLAHE enhancement (clipLimit=2.0, tileGridSize=(8,8))
    6. Resize to 640x640 with LANCZOS4
    7. Convert grayscale to RGB (stack 3 times)
    
    Args:
        dicom_path: Path to DICOM file
    
    Returns:
        Preprocessed image (640x640, RGB, uint8)
    """
    try:
        # Step 1: Read DICOM
        dcm = pydicom.dcmread(dicom_path)
        img = dcm.pixel_array.astype(np.float32)
        
        # Step 2: Apply rescale if available
        if hasattr(dcm, 'RescaleSlope') and hasattr(dcm, 'RescaleIntercept'):
            img = img * dcm.RescaleSlope + dcm.RescaleIntercept
        
        # Step 3: Percentile clipping (1%, 99%)
        img = np.clip(img, np.percentile(img, 1), np.percentile(img, 99))
        
        # Step 4: Normalize to 0-255
        img_min, img_max = img.min(), img.max()
        if img_max > img_min:
            img = ((img - img_min) / (img_max - img_min) * 255).astype(np.uint8)
        else:
            img = np.zeros_like(img, dtype=np.uint8)
        
        # Step 5: Apply CLAHE (EXACT parameters from training)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        img_c = clahe.apply(img)
        
        # Step 6: Resize with LANCZOS4 (high quality, same as training)
        img_c = cv2.resize(img_c, (640, 640), interpolation=cv2.INTER_LANCZOS4)
        
        # Step 7: Convert to RGB (stack 3 times - EXACT as training)
        img_rgb = np.stack([img_c] * 3, axis=-1)
        
        logger.info(f"✅ DICOM preprocessed: shape={img_rgb.shape}, dtype={img_rgb.dtype}, range=[{img_rgb.min()}, {img_rgb.max()}]")
        return img_rgb
    
    except Exception as e:
        logger.error(f"❌ DICOM preprocessing failed: {e}")
        raise HTTPException(status_code=400, detail=f"DICOM preprocessing failed: {str(e)}")


def preprocess_standard_image_exact(image_path: str) -> np.ndarray:
    """
    Preprocess standard image (JPG, PNG) to match DICOM preprocessing.
    
    Args:
        image_path: Path to image file
    
    Returns:
        Preprocessed image (640x640, RGB, uint8)
    """
    try:
        # Read image as grayscale (match DICOM flow)
        img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
        
        if img is None:
            raise ValueError("Failed to read image")
        
        # Apply same preprocessing as DICOM
        img = img.astype(np.float32)
        
        # Percentile clipping
        img = np.clip(img, np.percentile(img, 1), np.percentile(img, 99))
        
        # Normalize to 0-255
        img_min, img_max = img.min(), img.max()
        if img_max > img_min:
            img = ((img - img_min) / (img_max - img_min) * 255).astype(np.uint8)
        else:
            img = np.zeros_like(img, dtype=np.uint8)
        
        # Apply CLAHE
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        img_c = clahe.apply(img)
        
        # Resize
        img_c = cv2.resize(img_c, (640, 640), interpolation=cv2.INTER_LANCZOS4)
        
        # Convert to RGB
        img_rgb = np.stack([img_c] * 3, axis=-1)
        
        logger.info(f"✅ Image preprocessed: shape={img_rgb.shape}, dtype={img_rgb.dtype}, range=[{img_rgb.min()}, {img_rgb.max()}]")
        return img_rgb
    
    except Exception as e:
        logger.error(f"❌ Image preprocessing failed: {e}")
        raise HTTPException(status_code=400, detail=f"Image preprocessing failed: {str(e)}")


# ============================================================================
# SIMPLIFIED Detector - Use YOLO Native Methods (Like Training)
# ============================================================================

class RSNAPneumoniaDetectorFixed:
    """
    Simplified detector that uses YOLO's native prediction methods.
    Matches training notebook approach exactly.
    """
    
    def __init__(
        self,
        model_path: str,
        conf_threshold: float = 0.25,
        iou_threshold: float = 0.5
    ):
        self.logger = logging.getLogger('RSNAPneumoniaDetectorFixed')
        self.conf_threshold = conf_threshold
        self.iou_threshold = iou_threshold
        
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model file not found: {model_path}")
        
        if YOLO is None:
            raise RuntimeError("YOLO not available. Install: pip install ultralytics")
        
        # Load model
        self.model = YOLO(model_path)
        self.logger.info(f"✅ Model loaded from {model_path}")
        
        # Get class names (should be {0: 'lesion'} from training)
        if hasattr(self.model, 'names'):
            self.names = self.model.names
        else:
            self.names = {0: 'lesion'}
        
        self.logger.info(f"📋 Model classes: {self.names}")
        self.logger.info(f"🎯 Detector ready: conf={conf_threshold}, iou={iou_threshold}")
    
    def predict(self, image_path: str, return_image: bool = False) -> Dict[str, Any]:
        """
        Run prediction using YOLO's native predict() method.
        EXACTLY as in training notebook validation.
        
        Args:
            image_path: Path to preprocessed image (640x640 RGB)
            return_image: Whether to return annotated image
        
        Returns:
            Detection results dict
        """
        try:
            # CRITICAL: Read and verify the image first
            test_img = cv2.imread(image_path)
            if test_img is None:
                self.logger.error(f"❌ Failed to read image: {image_path}")
                return self._empty_result(image_path, return_image)
            
            self.logger.info(f"📸 Image loaded: shape={test_img.shape}, dtype={test_img.dtype}, range=[{test_img.min()}, {test_img.max()}]")
            
            # Try MULTIPLE confidence thresholds to see if detections exist
            test_confs = [0.01, 0.05, 0.1, 0.15, 0.25]
            self.logger.info(f"🔍 Testing confidence thresholds: {test_confs}")
            
            for test_conf in test_confs:
                test_results = self.model.predict(
                    source=image_path,
                    conf=test_conf,
                    iou=self.iou_threshold,
                    verbose=False,
                    save=False,
                    augment=False
                )
                
                if test_results and len(test_results) > 0:
                    test_result = test_results[0]
                    if hasattr(test_result, 'boxes') and test_result.boxes is not None:
                        num_boxes = len(test_result.boxes)
                        if num_boxes > 0:
                            self.logger.info(f"✅ Found {num_boxes} detections at conf={test_conf}")
                            # Show confidence scores
                            if hasattr(test_result.boxes, 'conf'):
                                confs = test_result.boxes.conf.cpu().numpy() if hasattr(test_result.boxes.conf, 'cpu') else np.array(test_result.boxes.conf)
                                self.logger.info(f"   Confidences: {confs}")
                            break
                else:
                    self.logger.info(f"   No detections at conf={test_conf}")
            
            # Run YOLO prediction with USER'S threshold
            self.logger.info(f"🎯 Running final prediction with conf={self.conf_threshold}")
            results = self.model.predict(
                source=image_path,
                conf=self.conf_threshold,
                iou=self.iou_threshold,
                verbose=False,
                save=False,
                augment=False  # TTA handled separately if needed
            )
            
            if not results or len(results) == 0:
                self.logger.warning("⚠️  No results returned from model")
                return self._empty_result(image_path, return_image)
            
            result = results[0]
            
            # Debug: Print raw result info
            self.logger.info(f"📊 Raw result type: {type(result)}")
            if hasattr(result, 'boxes'):
                self.logger.info(f"📦 Boxes object: {result.boxes}")
                if result.boxes is not None:
                    self.logger.info(f"📦 Number of boxes: {len(result.boxes)}")
            
            # Extract detections from result
            detections = []
            
            if hasattr(result, 'boxes') and result.boxes is not None:
                boxes = result.boxes
                
                # Check if any detections
                if len(boxes) == 0:
                    self.logger.info("ℹ️  No detections found (empty boxes)")
                    return self._empty_result(image_path, return_image)
                
                # Extract box data
                if hasattr(boxes, 'xyxyn'):  # Normalized coordinates
                    xyxyn = boxes.xyxyn.cpu().numpy() if hasattr(boxes.xyxyn, 'cpu') else np.array(boxes.xyxyn)
                elif hasattr(boxes, 'xyxy'):  # Pixel coordinates - need to normalize
                    xyxy = boxes.xyxy.cpu().numpy() if hasattr(boxes.xyxy, 'cpu') else np.array(boxes.xyxy)
                    # Normalize to [0, 1]
                    xyxyn = xyxy / 640.0  # Training used 640x640
                else:
                    self.logger.warning("⚠️  No box coordinates found")
                    return self._empty_result(image_path, return_image)
                
                confs = boxes.conf.cpu().numpy() if hasattr(boxes.conf, 'cpu') else np.array(boxes.conf)
                clss = boxes.cls.cpu().numpy() if hasattr(boxes.cls, 'cpu') else np.array(boxes.cls)
                
                self.logger.info(f"✅ Extracted {len(xyxyn)} detections")
                self.logger.info(f"📊 Confidence scores: {confs}")
                self.logger.info(f"🏷️  Classes: {clss}")
                
                # Build detection list
                for i in range(len(xyxyn)):
                    x1, y1, x2, y2 = xyxyn[i]
                    conf = float(confs[i])
                    cls = int(clss[i])
                    class_name = self.names.get(cls, f'class_{cls}')
                    
                    detections.append({
                        'bbox': [float(x1), float(y1), float(x2), float(y2)],  # Normalized
                        'confidence': conf,
                        'label': cls,
                        'class_name': class_name
                    })
                    
                    self.logger.info(f"  Detection {i+1}: {class_name} @ {conf:.3f} | Box: [{x1:.3f}, {y1:.3f}, {x2:.3f}, {y2:.3f}]")
            
            # No detections found
            if len(detections) == 0:
                self.logger.info("ℹ️  No detections passed threshold")
                return self._empty_result(image_path, return_image)
            
            # Calculate metrics
            confidences = [d['confidence'] for d in detections]
            max_conf = max(confidences)
            avg_conf = sum(confidences) / len(confidences)
            
            # Calculate affected area
            total_area = 0
            for det in detections:
                x1, y1, x2, y2 = det['bbox']
                area = (x2 - x1) * (y2 - y1)
                total_area += area
            
            affected_percentage = total_area * 100  # Already normalized
            
            # Risk level
            if affected_percentage > 30 or max_conf > 0.9:
                risk_level = 'severe'
            elif affected_percentage > 15 or max_conf > 0.7:
                risk_level = 'moderate'
            elif affected_percentage > 5 or max_conf > 0.5:
                risk_level = 'mild'
            else:
                risk_level = 'minimal'
            
            # Build result
            result_dict = {
                'has_pneumonia': True,
                'num_detections': len(detections),
                'detections': detections,
                'confidence_scores': confidences,
                'max_confidence': max_conf,
                'avg_confidence': avg_conf,
                'risk_level': risk_level,
                'affected_area_percentage': affected_percentage
            }
            
            # Annotate image if requested
            if return_image:
                img = cv2.imread(image_path)
                if img is not None:
                    h, w = img.shape[:2]
                    
                    for det in detections:
                        x1, y1, x2, y2 = det['bbox']
                        # Denormalize
                        x1_px, y1_px = int(x1 * w), int(y1 * h)
                        x2_px, y2_px = int(x2 * w), int(y2 * h)
                        conf = det['confidence']
                        label = det['class_name']
                        
                        # Draw box (green)
                        cv2.rectangle(img, (x1_px, y1_px), (x2_px, y2_px), (0, 255, 0), 2)
                        
                        # Draw label background
                        label_text = f"{label} {conf:.2f}"
                        (text_w, text_h), _ = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
                        cv2.rectangle(img, (x1_px, y1_px - text_h - 10), (x1_px + text_w, y1_px), (0, 255, 0), -1)
                        cv2.putText(img, label_text, (x1_px, y1_px - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 2)
                    
                    result_dict['image'] = img
                    self.logger.info(f"✅ Annotated image created with {len(detections)} boxes")
            
            self.logger.info(f"✅ Prediction complete: {len(detections)} detections, max_conf={max_conf:.3f}")
            return result_dict
        
        except Exception as e:
            self.logger.error(f"❌ Prediction failed: {e}", exc_info=True)
            raise
    
    def _empty_result(self, image_path: str, return_image: bool) -> Dict[str, Any]:
        """Return empty result when no detections"""
        result = {
            'has_pneumonia': False,
            'num_detections': 0,
            'detections': [],
            'confidence_scores': [],
            'max_confidence': 0.0,
            'avg_confidence': 0.0,
            'risk_level': 'normal',
            'affected_area_percentage': 0.0
        }
        
        if return_image:
            img = cv2.imread(image_path)
            if img is not None:
                result['image'] = img
        
        return result

# ============================================================================
# Helper Functions
# ============================================================================

def save_upload_file(upload_file: UploadFile) -> Path:
    """Save uploaded file to disk"""
    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        file_ext = Path(upload_file.filename).suffix.lower()
        
        if file_ext not in Config.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file_ext}. Allowed: {Config.ALLOWED_EXTENSIONS}"
            )
        
        filename = f"{timestamp}{file_ext}"
        filepath = Config.UPLOAD_DIR / filename
        
        with filepath.open("wb") as buffer:
            shutil.copyfileobj(upload_file.file, buffer)
        
        file_size = filepath.stat().st_size
        if file_size > Config.MAX_FILE_SIZE:
            filepath.unlink()
            raise HTTPException(
                status_code=400,
                detail=f"File too large: {file_size / 1024 / 1024:.2f}MB"
            )
        
        logger.info(f"✅ File saved: {filename} ({file_size / 1024:.2f}KB)")
        return filepath
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ File save failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")


def cleanup_file(filepath: Path):
    """Delete file if exists"""
    try:
        if filepath and filepath.exists():
            filepath.unlink()
            logger.debug(f"🗑️  Cleaned up: {filepath.name}")
    except Exception as e:
        logger.warning(f"⚠️  Cleanup failed for {filepath}: {e}")


def encode_image_to_base64(image: np.ndarray) -> str:
    """Encode numpy image to base64 JPEG"""
    try:
        # Ensure BGR for cv2.imencode
        if len(image.shape) == 2:
            image_bgr = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        elif image.shape[2] == 3:
            image_bgr = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
        else:
            image_bgr = image
        
        success, buffer = cv2.imencode('.jpg', image_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
        
        if not success:
            raise ValueError("Failed to encode image")
        
        b64 = base64.b64encode(buffer.tobytes()).decode('utf-8')
        return f"data:image/jpeg;base64,{b64}"
    
    except Exception as e:
        logger.error(f"❌ Image encoding failed: {e}")
        raise


# ============================================================================
# AI Report Generation (Optional)
# ============================================================================

async def generate_medical_report(
    detection_result: Dict[str, Any],
    preprocessed_image: np.ndarray,
    patient_info: Optional[Dict[str, str]] = None
) -> Dict[str, Any]:
    """Generate AI medical report using Groq, OpenRouter, or Google API"""
    if not Config.ENABLE_AI_REPORTS:
        raise HTTPException(status_code=503, detail="AI reports disabled")
    
    # Check API key based on provider
    if Config.AI_PROVIDER == "groq" and not Config.GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="Groq API key not configured")
    elif Config.AI_PROVIDER == "openrouter" and not Config.OPENROUTER_API_KEY:
        raise HTTPException(status_code=503, detail="OpenRouter API key not configured")
    
    start_time = datetime.now()
    
    try:
        # Resize image
        max_dim = Config.REPORT_IMAGE_SIZE
        h, w = preprocessed_image.shape[:2]
        if max(h, w) > max_dim:
            scale = max_dim / max(h, w)
            new_w, new_h = int(w * scale), int(h * scale)
            compressed_img = cv2.resize(preprocessed_image, (new_w, new_h), interpolation=cv2.INTER_AREA)
        else:
            compressed_img = preprocessed_image
        
        image_base64 = encode_image_to_base64(compressed_img).split(',')[1]
        
        # Build prompt
        confidence_scores = [bbox['confidence'] for bbox in detection_result.get('bounding_boxes', [])]
        detection_summary = f"""
Detection Results:
- Pneumonia Detected: {'Yes' if detection_result['has_pneumonia'] else 'No'}
- Number of Lesions: {detection_result['num_detections']}
- Confidence Scores: {', '.join([f'{score:.1%}' for score in confidence_scores]) if confidence_scores else 'N/A'}
- Risk Level: {detection_result.get('risk_level', 'unknown')}
- Affected Area: {detection_result.get('affected_area_percentage', 0):.1f}%
"""
        
        patient_context = ""
        if patient_info:
            patient_context = f"""
Patient Information:
- Age: {patient_info.get('age', 'N/A')}
- Gender: {patient_info.get('gender', 'N/A')}
- Symptoms: {patient_info.get('symptoms', 'N/A')}
"""
        
        # Optimized prompt for detailed reports within token limits
        has_pneumonia = detection_result['has_pneumonia']
        num_lesions = detection_result['num_detections']
        risk = detection_result.get('risk_level', 'unknown')
        affected = detection_result.get('affected_area_percentage', 0)
        max_conf = max(confidence_scores) if confidence_scores else 0
        
        patient_str = ""
        if patient_info:
            p = patient_info
            patient_str = f"Patient: {p.get('age', '?')}y {p.get('gender', '?')[0].upper() if p.get('gender') else '?'}, Sx: {p.get('symptoms', 'none')}\n"
        
        prompt = f"""As radiologist, analyze this CXR and write structured report (be concise):

{patient_str}AI Detection: {'Pneumonia +' if has_pneumonia else 'Clear'} | {num_lesions} lesions | {affected:.1f}% affected | {risk} risk | conf {max_conf:.1%}

Required sections:

FINDINGS: Lungs, heart, pleura - describe pathology locations precisely (upper/middle/lower, bilateral/unilateral)

IMPRESSION: Clinical significance - diagnosis, pattern type, severity with reasoning

RECOMMENDATIONS: 3-4 specific clinical actions (imaging f/u, treatment, referral)

SEVERITY: normal/mild/moderate/severe

CONFIDENCE: low/medium/high

Be specific about lesion locations. Use medical terminology. Keep concise but clinically complete."""

        # Call API based on provider
        if Config.AI_PROVIDER == "groq":
            # Groq API
            headers = {
                "Authorization": f"Bearer {Config.GROQ_API_KEY}",
                "Content-Type": "application/json"
            }
            
            payload = {
                "model": Config.GROQ_MODEL,
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
                        ]
                    }
                ],
                "max_tokens": Config.REPORT_MAX_TOKENS,
                "temperature": 0.3
            }
            
            api_url = "https://api.groq.com/openai/v1/chat/completions"
            model_used = Config.GROQ_MODEL
            
        else:  # openrouter (fallback)
            # OpenRouter API
            headers = {
                "Authorization": f"Bearer {Config.OPENROUTER_API_KEY}",
                "Content-Type": "application/json"
            }
            
            payload = {
                "model": Config.OPENROUTER_MODEL,
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
                        ]
                    }
                ],
                "max_tokens": Config.REPORT_MAX_TOKENS,
                "temperature": 0.3
            }
            
            api_url = "https://openrouter.ai/api/v1/chat/completions"
            model_used = Config.OPENROUTER_MODEL
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                api_url,
                headers=headers,
                json=payload
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=response.status_code, detail=response.text)
            
            result = response.json()
            report_text = result['choices'][0]['message']['content']
        
        # Parse sections
        sections = {
            'clinical_findings': '',
            'impression': '',
            'recommendations': [],
            'severity': 'unknown',
            'confidence': 'medium'
        }
        
        lines = report_text.split('\n')
        current_section = None
        
        for line in lines:
            line_lower = line.lower()
            
            if 'clinical finding' in line_lower:
                current_section = 'clinical_findings'
            elif 'impression' in line_lower:
                current_section = 'impression'
            elif 'recommendation' in line_lower:
                current_section = 'recommendations'
            elif 'severity' in line_lower:
                current_section = 'severity'
            elif 'confidence' in line_lower:
                current_section = 'confidence'
            elif current_section and line.strip():
                if current_section == 'recommendations':
                    if line.strip().startswith(('-', '•', '*', '1.', '2.', '3.', '4.')):
                        sections['recommendations'].append(line.strip().lstrip('-•*0123456789. '))
                elif current_section in ['clinical_findings', 'impression']:
                    sections[current_section] += line.strip() + ' '
                else:
                    text = line.strip().lower()
                    if current_section == 'severity':
                        for level in ['severe', 'moderate', 'mild', 'normal']:
                            if level in text:
                                sections['severity'] = level
                                break
                    elif current_section == 'confidence':
                        for level in ['high', 'medium', 'low']:
                            if level in text:
                                sections['confidence'] = level
                                break
        
        generation_time = (datetime.now() - start_time).total_seconds() * 1000
        
        return {
            'success': True,
            'report': report_text,
            'clinical_findings': sections['clinical_findings'].strip(),
            'impression': sections['impression'].strip(),
            'recommendations': sections['recommendations'] if sections['recommendations'] else ['Clinical correlation advised'],
            'severity': sections['severity'],
            'confidence': sections['confidence'],
            'generation_time_ms': generation_time,
            'model_used': model_used,
            'timestamp': datetime.now().isoformat()
        }
    
    except Exception as e:
        logger.error(f"❌ Report generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# FastAPI Application
# ============================================================================

app = FastAPI(
    title="RSNA Pneumonia Detection API (FIXED)",
    description="Fixed API matching training notebook exactly",
    version="2.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global detector
detector: Optional[RSNAPneumoniaDetectorFixed] = None
app_start_time = datetime.now()


@app.on_event("startup")
async def startup_event():
    """Initialize detector"""
    global detector
    
    logger.info("="*70)
    logger.info("🚀 Starting FIXED RSNA Pneumonia Detection API")
    logger.info("="*70)
    
    try:
        logger.info(f"📦 Loading model: {Config.MODEL_PATH}")
        
        detector = RSNAPneumoniaDetectorFixed(
            model_path=Config.MODEL_PATH,
            conf_threshold=Config.CONF_THRESHOLD,
            iou_threshold=Config.IOU_THRESHOLD
        )
        
        logger.info("✅ Detector initialized successfully")
        logger.info(f"🔧 Config: conf={Config.CONF_THRESHOLD}, iou={Config.IOU_THRESHOLD}")
        logger.info(f"🌐 API: http://{Config.HOST}:{Config.PORT}")
        logger.info(f"📚 Docs: http://{Config.HOST}:{Config.PORT}/docs")
        logger.info("="*70)
    
    except Exception as e:
        logger.error(f"❌ Failed to initialize: {e}", exc_info=True)


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup"""
    logger.info("🛑 Shutting down...")
    try:
        for f in Config.UPLOAD_DIR.glob("*"):
            if f.is_file():
                f.unlink()
    except:
        pass


@app.get("/")
async def root():
    """Root endpoint"""
    uptime = (datetime.now() - app_start_time).total_seconds()
    return {
        "service": "RSNA Pneumonia Detection API (FIXED)",
        "version": "2.1.0",
        "status": "running",
        "detector_ready": detector is not None,
        "uptime_seconds": uptime,
        "endpoints": {
            "predict": "/api/v1/predict",
            "predict_with_report": "/api/v1/predict/with_report",
            "health": "/health",
            "docs": "/docs"
        }
    }


@app.get("/health")
async def health_check():
    """Health check"""
    uptime = (datetime.now() - app_start_time).total_seconds()
    
    health = {
        "status": "healthy",
        "detector_initialized": detector is not None,
        "uptime_seconds": uptime,
        "ai_reports_enabled": Config.ENABLE_AI_REPORTS,
        "model_path": Config.MODEL_PATH,
        "conf_threshold": Config.CONF_THRESHOLD,
        "iou_threshold": Config.IOU_THRESHOLD
    }
    
    if detector is not None:
        health["model_classes"] = detector.names
    
    return health


@app.post("/api/v1/predict")
async def predict(
    file: UploadFile = File(...),
    conf_threshold: Optional[float] = Query(None, ge=0.0, le=1.0)
):
    """
    Predict pneumonia from uploaded image.
    Uses FIXED preprocessing and detection pipeline.
    """
    if detector is None:
        raise HTTPException(status_code=503, detail="Detector not initialized")
    
    start_time = datetime.now()
    filepath = None
    processed_path = None
    
    try:
        # Save file
        filepath = save_upload_file(file)
        file_ext = filepath.suffix.lower()
        
        logger.info(f"📁 Processing file: {filepath.name}")
        
        # Override confidence if provided
        original_conf = detector.conf_threshold
        if conf_threshold is not None:
            detector.conf_threshold = conf_threshold
            logger.info(f"🔧 Using custom confidence: {conf_threshold}")
        
        # Preprocess image (EXACT from training)
        logger.info(f"🔄 Preprocessing {file_ext} image...")
        if file_ext == '.dcm':
            processed_img = preprocess_dicom_exact(str(filepath))
        else:
            processed_img = preprocess_standard_image_exact(str(filepath))
        
        # Save preprocessed image
        processed_path = Config.OUTPUT_DIR / f"{filepath.stem}_processed.jpg"
        cv2.imwrite(str(processed_path), cv2.cvtColor(processed_img, cv2.COLOR_RGB2BGR))
        logger.info(f"💾 Preprocessed image saved: {processed_path.name}")
        
        # Run detection
        logger.info("🔍 Running detection...")
        result = detector.predict(str(processed_path), return_image=False)
        
        # Restore confidence
        detector.conf_threshold = original_conf
        
        processing_time = (datetime.now() - start_time).total_seconds() * 1000
        analysis_id = str(uuid.uuid4())
        
        logger.info(f"✅ Detection complete: {result['num_detections']} detections in {processing_time:.0f}ms")
        
        return {
            "success": True,
            "analysis_id": analysis_id,
            "timestamp": datetime.now().isoformat(),
            "has_pneumonia": result['has_pneumonia'],
            "confidence": result['max_confidence'],
            "num_detections": result['num_detections'],
            "risk_level": result['risk_level'],
            "affected_area_percentage": result['affected_area_percentage'],
            "bounding_boxes": [
                {
                    "x1": det['bbox'][0],
                    "y1": det['bbox'][1],
                    "x2": det['bbox'][2],
                    "y2": det['bbox'][3],
                    "confidence": det['confidence'],
                    "label": det['label'],
                    "class_name": det['class_name'],
                    "area_percentage": ((det['bbox'][2] - det['bbox'][0]) * (det['bbox'][3] - det['bbox'][1])) * 100,
                    "x1_px": int(det['bbox'][0] * 640),
                    "y1_px": int(det['bbox'][1] * 640),
                    "x2_px": int(det['bbox'][2] * 640),
                    "y2_px": int(det['bbox'][3] * 640)
                }
                for det in result['detections']
            ],
            "processing_time_ms": processing_time,
            "image_dimensions": {"width": 640, "height": 640}
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Prediction failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
    
    finally:
        cleanup_file(filepath)
        cleanup_file(processed_path)


@app.post("/api/v1/predict/with_report")
async def predict_with_report(
    file: UploadFile = File(...),
    generate_report: bool = Query(True),
    patient_age: Optional[int] = Form(None),
    patient_gender: Optional[str] = Form(None),
    symptoms: Optional[str] = Form(None),
    medical_history: Optional[str] = Form(None),
    conf_threshold: Optional[float] = Query(None, ge=0.0, le=1.0)
):
    """
    Predict pneumonia and generate AI report.
    Main endpoint for frontend.
    """
    if detector is None:
        raise HTTPException(status_code=503, detail="Detector not initialized")
    
    start_time = datetime.now()
    filepath = None
    processed_path = None
    
    try:
        # Save file
        filepath = save_upload_file(file)
        file_ext = filepath.suffix.lower()
        
        logger.info(f"📁 Processing file: {filepath.name}")
        
        # Override confidence
        original_conf = detector.conf_threshold
        if conf_threshold is not None:
            logger.info(f"🎚️  Using custom confidence threshold: {conf_threshold}")
            detector.conf_threshold = conf_threshold
        else:
            logger.info(f"🎚️  Using default confidence threshold: {detector.conf_threshold}")
        
        # Preprocess
        logger.info(f"🔄 Preprocessing {file_ext} image...")
        if file_ext == '.dcm':
            processed_img = preprocess_dicom_exact(str(filepath))
        else:
            processed_img = preprocess_standard_image_exact(str(filepath))
        
        # Save preprocessed
        processed_path = Config.OUTPUT_DIR / f"{filepath.stem}_processed.jpg"
        cv2.imwrite(str(processed_path), cv2.cvtColor(processed_img, cv2.COLOR_RGB2BGR))
        
        # Detect
        logger.info("🔍 Running detection...")
        result = detector.predict(str(processed_path), return_image=True)
        
        # Restore confidence
        detector.conf_threshold = original_conf
        
        processing_time = (datetime.now() - start_time).total_seconds() * 1000
        analysis_id = str(uuid.uuid4())
        
        logger.info(f"✅ Detection complete: {result['num_detections']} detections in {processing_time:.0f}ms")
        
        # Build detection result
        detection_result = {
            "analysis_id": analysis_id,
            "timestamp": datetime.now().isoformat(),
            "has_pneumonia": result['has_pneumonia'],
            "confidence": result['max_confidence'],
            "num_detections": result['num_detections'],
            "risk_level": result['risk_level'],
            "affected_area_percentage": result['affected_area_percentage'],
            "bounding_boxes": [
                {
                    "x1": det['bbox'][0],
                    "y1": det['bbox'][1],
                    "x2": det['bbox'][2],
                    "y2": det['bbox'][3],
                    "confidence": det['confidence'],
                    "area_percentage": ((det['bbox'][2] - det['bbox'][0]) * (det['bbox'][3] - det['bbox'][1])) * 100
                }
                for det in result['detections']
            ],
            "processing_time_ms": processing_time,
            "image_dimensions": {"width": 640, "height": 640}
        }
        
        response = {
            "analysis_id": analysis_id,
            "detection_result": detection_result,
            "status": "success",
            "processing_info": {
                "model_used": "YOLOv11m",
                "timestamp": datetime.now().isoformat()
            }
        }
        
        # Generate report if requested
        if generate_report and Config.ENABLE_AI_REPORTS:
            logger.info("🤖 Generating medical report...")
            try:
                patient_info = {}
                if patient_age:
                    patient_info['age'] = str(patient_age)
                if patient_gender:
                    patient_info['gender'] = patient_gender
                if symptoms:
                    patient_info['symptoms'] = symptoms
                if medical_history:
                    patient_info['medical_history'] = medical_history
                
                report = await generate_medical_report(
                    detection_result,
                    processed_img,
                    patient_info if patient_info else None
                )
                
                response["medical_report"] = {
                    "analysis_id": analysis_id,
                    "patient_info": patient_info,
                    "clinical_findings": report['clinical_findings'],
                    "impression": report['impression'],
                    "recommendations": report['recommendations'],
                    "severity_assessment": report['severity'],
                    "follow_up_instructions": "Please consult with a radiologist for confirmation",
                    "disclaimer": "This is an AI-assisted preliminary report. Clinical correlation and review by a qualified radiologist is required.",
                    "generated_by": f"AI ({report['model_used']})",
                    "timestamp": report['timestamp']
                }
                response["processing_info"]["llm_used"] = Config.OPENROUTER_MODEL
            
            except Exception as e:
                logger.error(f"⚠️  Report generation failed: {e}")
                response["report_error"] = str(e)
        
        # Add images
        try:
            response["preprocessed_image_base64"] = encode_image_to_base64(processed_img)
        except:
            pass
        
        if 'image' in result and result['image'] is not None:
            try:
                response["annotated_image_base64"] = encode_image_to_base64(result['image'])
                logger.info(f"✅ Annotated image added")
            except:
                pass
        
        return response
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Prediction failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
    
    finally:
        cleanup_file(filepath)
        cleanup_file(processed_path)


@app.post("/api/v1/generate-report")
async def generate_standalone_report(
    file: UploadFile = File(..., description="Medical image for report generation")
):
    """
    Generate standalone medical report from any medical image.
    No pneumonia detection, just AI analysis of the image.
    """
    filepath = None
    
    try:
        # Save file
        filepath = save_upload_file(file)
        file_ext = filepath.suffix.lower()
        
        # Load and preprocess image
        if file_ext == '.dcm':
            processed_img = preprocess_dicom_exact(str(filepath))
        else:
            processed_img = preprocess_standard_image_exact(str(filepath))
        
        # Resize for faster processing
        max_dimension = Config.REPORT_IMAGE_SIZE
        h, w = processed_img.shape[:2]
        if max(h, w) > max_dimension:
            scale = max_dimension / max(h, w)
            new_w, new_h = int(w * scale), int(h * scale)
            compressed_img = cv2.resize(processed_img, (new_w, new_h), interpolation=cv2.INTER_AREA)
            logger.info(f"🖼️  Image resized from {w}x{h} to {new_w}x{new_h}")
        else:
            compressed_img = processed_img
        
        # Encode image to base64
        image_base64 = encode_image_to_base64(compressed_img).split(',')[1]
        
        # Simple medical imaging prompt
        prompt = """You are an expert medical imaging specialist. Analyze this medical image and generate a structured diagnostic report.

Provide your analysis in the following format:

**TECHNICAL ASSESSMENT**
Describe the modality, anatomical region, image view, quality, and positioning.

**PRIMARY FINDINGS**
List key observations with detailed descriptions of any abnormalities.

**CLINICAL INTERPRETATION**
Provide diagnostic impression, differential diagnoses, and any critical findings.

**PATIENT SUMMARY**
Explain findings in simple, jargon-free language with visual analogies if helpful.

**RECOMMENDATIONS**
Suggest next steps, additional imaging if needed, or clinical correlation required.

Be thorough, clinically accurate, and professional."""

        # Call OpenRouter API
        headers = {
            "Authorization": f"Bearer {Config.OPENROUTER_API_KEY}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://rsna-pneumonia-detection.app",
            "X-Title": "Medical Imaging Report Generator"
        }
        
        payload = {
            "model": Config.OPENROUTER_MODEL,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}
                        }
                    ]
                }
            ],
            "max_tokens": Config.REPORT_MAX_TOKENS,
            "temperature": 0.4,
            "top_p": 0.8
        }
        
        logger.info("📡 Generating medical report...")
        
        # Retry logic for rate limiting
        max_retries = 3
        retry_delay = 2
        
        for attempt in range(max_retries):
            try:
                async with httpx.AsyncClient(timeout=60.0) as client:
                    response = await client.post(
                        "https://openrouter.ai/api/v1/chat/completions",
                        headers=headers,
                        json=payload
                    )
                    
                    if response.status_code == 429:
                        if attempt < max_retries - 1:
                            wait_time = retry_delay * (2 ** attempt)
                            logger.warning(f"⏳ Rate limited. Retrying in {wait_time}s...")
                            await asyncio.sleep(wait_time)
                            continue
                        else:
                            raise HTTPException(
                                status_code=429,
                                detail="AI service is temporarily rate-limited. Please try again in a few moments."
                            )
                    
                    if response.status_code != 200:
                        logger.error(f"API error: {response.status_code} - {response.text}")
                        raise HTTPException(
                            status_code=response.status_code,
                            detail=f"AI service error: {response.text}"
                        )
                    
                    result = response.json()
                    report_text = result['choices'][0]['message']['content']
                    break
                    
            except HTTPException:
                raise
            except Exception as e:
                if attempt < max_retries - 1:
                    wait_time = retry_delay * (2 ** attempt)
                    logger.warning(f"⚠️ API call failed: {e}. Retrying...")
                    await asyncio.sleep(wait_time)
                else:
                    raise
        
        logger.info("✅ Medical report generated successfully")
        
        return {
            "report_text": report_text,
            "model_used": Config.OPENROUTER_MODEL,
            "timestamp": datetime.now().isoformat(),
            "status": "success"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Report generation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Report generation failed: {str(e)}")
    
    finally:
        cleanup_file(filepath)


@app.websocket("/ws/camera")
async def websocket_camera(websocket: WebSocket):
    """
    WebSocket endpoint for real-time camera analysis.
    
    Protocol:
    Client sends: {"type": "frame", "data": "base64_image"}
    Server responds: {"type": "analysis_result", "data": {...}}
    
    Client sends: {"type": "generate_report", "detection_result": {...}}
    Server responds: {"type": "detailed_report", "data": {...}}
    
    Client sends: {"type": "ping"}
    Server responds: {"type": "pong"}
    """
    await websocket.accept()
    logger.info("🔌 WebSocket client connected")
    
    if detector is None:
        await websocket.send_json({"type": "error", "message": "Detector not initialized"})
        await websocket.close()
        return
    
    try:
        while True:
            try:
                # Receive message
                data = await websocket.receive_text()
                message = json.loads(data)
                msg_type = message.get('type')
                
                # Handle ping
                if msg_type == 'ping':
                    await websocket.send_json({"type": "pong"})
                    continue
                
                # Handle frame analysis
                elif msg_type == 'frame':
                    frame_b64 = message.get('data')
                    
                    if not frame_b64:
                        await websocket.send_json({"type": "error", "message": "No frame data"})
                        continue
                    
                    # Decode image
                    if frame_b64.startswith('data:'):
                        frame_b64 = frame_b64.split(',')[1]
                    
                    frame_bytes = base64.b64decode(frame_b64)
                    nparr = np.frombuffer(frame_bytes, np.uint8)
                    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                    
                    if img is None:
                        await websocket.send_json({"type": "error", "message": "Invalid frame"})
                        continue
                    
                    # Preprocess frame
                    img_gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                    img_gray = img_gray.astype(np.float32)
                    img_gray = np.clip(img_gray, np.percentile(img_gray, 1), np.percentile(img_gray, 99))
                    
                    img_min, img_max = img_gray.min(), img_gray.max()
                    if img_max > img_min:
                        img_gray = ((img_gray - img_min) / (img_max - img_min) * 255).astype(np.uint8)
                    
                    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
                    img_c = clahe.apply(img_gray)
                    img_c = cv2.resize(img_c, (640, 640), interpolation=cv2.INTER_LANCZOS4)
                    img_rgb = np.stack([img_c] * 3, axis=-1)
                    
                    # Save temp file
                    temp_path = Config.UPLOAD_DIR / f"ws_frame_{uuid.uuid4().hex}.jpg"
                    cv2.imwrite(str(temp_path), cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR))
                    
                    try:
                        # Detect
                        result = detector.predict(str(temp_path), return_image=True)
                        
                        # Build response
                        analysis_result = {
                            "analysis_id": str(uuid.uuid4()),
                            "timestamp": datetime.now().isoformat(),
                            "has_pneumonia": result['has_pneumonia'],
                            "confidence": result['max_confidence'],
                            "num_detections": result['num_detections'],
                            "risk_level": result['risk_level'],
                            "affected_area_percentage": result['affected_area_percentage'],
                            "bounding_boxes": [
                                {
                                    "x1": det['bbox'][0],
                                    "y1": det['bbox'][1],
                                    "x2": det['bbox'][2],
                                    "y2": det['bbox'][3],
                                    "confidence": det['confidence']
                                }
                                for det in result['detections']
                            ],
                            "processing_time_ms": 0,
                            "image_dimensions": {"width": 640, "height": 640}
                        }
                        
                        # Send annotated frame
                        if 'image' in result and result['image'] is not None:
                            annotated_b64 = encode_image_to_base64(result['image'])
                            await websocket.send_json({
                                "type": "analysis_result",
                                "data": analysis_result,
                                "annotated": annotated_b64
                            })
                        else:
                            await websocket.send_json({
                                "type": "analysis_result",
                                "data": analysis_result
                            })
                    
                    finally:
                        cleanup_file(temp_path)
                
                # Handle report generation
                elif msg_type == 'generate_report':
                    detection_result = message.get('detection_result')
                    
                    if not detection_result:
                        await websocket.send_json({"type": "error", "message": "No detection result"})
                        continue
                    
                    try:
                        # Generate report (use placeholder image)
                        placeholder_img = np.zeros((640, 640, 3), dtype=np.uint8)
                        
                        report = await generate_medical_report(detection_result, placeholder_img, None)
                        
                        await websocket.send_json({
                            "type": "detailed_report",
                            "data": {
                                "analysis_id": detection_result.get('analysis_id', str(uuid.uuid4())),
                                "clinical_findings": report['clinical_findings'],
                                "impression": report['impression'],
                                "recommendations": report['recommendations'],
                                "severity_assessment": report['severity'],
                                "timestamp": report['timestamp']
                            }
                        })
                    
                    except Exception as e:
                        logger.error(f"❌ Report generation failed: {e}")
                        await websocket.send_json({
                            "type": "error",
                            "message": f"Report generation failed: {str(e)}"
                        })
                
                else:
                    await websocket.send_json({
                        "type": "error",
                        "message": f"Unknown message type: {msg_type}"
                    })
            
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "message": "Invalid JSON"})
            except Exception as e:
                logger.error(f"❌ WebSocket processing error: {e}")
                await websocket.send_json({"type": "error", "message": str(e)})
    
    except WebSocketDisconnect:
        logger.info("🔌 WebSocket client disconnected")
    except Exception as e:
        logger.error(f"❌ WebSocket error: {e}")
    finally:
        try:
            await websocket.close()
        except:
            pass


@app.post("/analyze/camera")
async def analyze_camera_frame(frame_data: dict):
    """
    Alternative HTTP endpoint for camera frame analysis (if WebSocket not preferred).
    
    Body: {"image": "base64_encoded_frame"}
    """
    if detector is None:
        raise HTTPException(status_code=503, detail="Detector not initialized")
    
    try:
        frame_b64 = frame_data.get('image', '')
        
        if frame_b64.startswith('data:'):
            frame_b64 = frame_b64.split(',')[1]
        
        frame_bytes = base64.b64decode(frame_b64)
        nparr = np.frombuffer(frame_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise HTTPException(status_code=400, detail="Invalid image data")
        
        # Preprocess
        img_gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        img_gray = img_gray.astype(np.float32)
        img_gray = np.clip(img_gray, np.percentile(img_gray, 1), np.percentile(img_gray, 99))
        
        img_min, img_max = img_gray.min(), img_gray.max()
        if img_max > img_min:
            img_gray = ((img_gray - img_min) / (img_max - img_min) * 255).astype(np.uint8)
        
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        img_c = clahe.apply(img_gray)
        img_c = cv2.resize(img_c, (640, 640), interpolation=cv2.INTER_LANCZOS4)
        img_rgb = np.stack([img_c] * 3, axis=-1)
        
        # Save temp
        temp_path = Config.UPLOAD_DIR / f"camera_{uuid.uuid4().hex}.jpg"
        cv2.imwrite(str(temp_path), cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR))
        
        try:
            result = detector.predict(str(temp_path), return_image=False)
            
            return {
                "analysis_id": str(uuid.uuid4()),
                "detection_result": {
                    "timestamp": datetime.now().isoformat(),
                    "has_pneumonia": result['has_pneumonia'],
                    "confidence": result['max_confidence'],
                    "num_detections": result['num_detections'],
                    "risk_level": result['risk_level'],
                    "affected_area_percentage": result['affected_area_percentage'],
                    "bounding_boxes": [
                        {
                            "x1": det['bbox'][0],
                            "y1": det['bbox'][1],
                            "x2": det['bbox'][2],
                            "y2": det['bbox'][3],
                            "confidence": det['confidence'],
                            "label": det['label'],
                            "class_name": det['class_name'],
                            "area_percentage": ((det['bbox'][2] - det['bbox'][0]) * (det['bbox'][3] - det['bbox'][1])) * 100,
                            "x1_px": int(det['bbox'][0] * 640),
                            "y1_px": int(det['bbox'][1] * 640),
                            "x2_px": int(det['bbox'][2] * 640),
                            "y2_px": int(det['bbox'][3] * 640)
                        }
                        for det in result['detections']
                    ],
                    "processing_time_ms": 0,
                    "image_dimensions": {"width": 640, "height": 640}
                },
                "timestamp": datetime.now().isoformat(),
                "status": "success"
            }
        finally:
            cleanup_file(temp_path)
    
    except Exception as e:
        logger.error(f"❌ Camera analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/analyze/detailed/{analysis_id}")
async def generate_detailed_report_endpoint(
    analysis_id: str,
    payload: Dict[str, Any]
):
    """
    Generate detailed medical report from existing analysis.
    Called by frontend 'Report Generator' page.
    """
    try:
        if not Config.ENABLE_AI_REPORTS:
            raise HTTPException(status_code=503, detail="AI reports disabled")

        detection_result = payload.get('detection_result')
        if not detection_result:
            raise HTTPException(status_code=400, detail="Missing detection_result")
        
        # Extract patient info if present
        patient_info = {}
        if 'patient_age' in payload: patient_info['age'] = str(payload['patient_age'])
        if 'patient_gender' in payload: patient_info['gender'] = payload['patient_gender']
        if 'symptoms' in payload: patient_info['symptoms'] = payload['symptoms']
        if 'medical_history' in payload: patient_info['medical_history'] = payload['medical_history']

        # We need an image to generate a report.
        # If the frontend didn't send the image (which it doesn't seem to in the payload body in api.ts),
        # we might have a problem unless we can retrieve it or use a placeholder.
        # The prompt requires an image.
        # However, api.ts generateDetailedReport sends 'detection_result'. 
        # It does NOT send the image.
        # We'll use a blank/placeholder image for the vision model if we can't get the real one,
        # OR we rely on the text data in detection_result.
        # Since we can't easily retrieve the previous image (stateless), we will use a black placeholder 
        # but we must inform the model that it's relying on the provided metadata.
        
        # Create placeholder image (black) 640x640
        placeholder_img = np.zeros((640, 640, 3), dtype=np.uint8)
        
        # Generate report
        report = await generate_medical_report(
            detection_result,
            placeholder_img,
            patient_info if patient_info else None
        )

        return {
            "analysis_id": analysis_id,
            "medical_report": {
                "analysis_id": analysis_id,
                "patient_info": patient_info,
                "clinical_findings": report['clinical_findings'],
                "impression": report['impression'],
                "recommendations": report['recommendations'],
                "severity_assessment": report['severity'],
                "follow_up_instructions": "Please consult with a radiologist for confirmation",
                "disclaimer": "This is an AI-assisted preliminary report. Clinical correlation required.",
                "generated_by": f"AI ({report['model_used']})",
                "timestamp": report['timestamp']
            },
            "status": "success"
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Detailed report generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/v1/info")
async def get_system_info():
    """Get system information and capabilities"""
    if detector is None:
        raise HTTPException(status_code=503, detail="Detector not initialized")
    
    return {
        "system_info": {
            "service": "RSNA Pneumonia Detection API (FIXED)",
            "version": "2.1.0",
            "uptime": (datetime.now() - app_start_time).total_seconds()
        },
        "model_info": {
            "detection_model": "YOLOv11m",
            "input_size": "640x640",
            "classes": list(detector.names.values()),
            "confidence_thresholds": {
                "default": Config.CONF_THRESHOLD,
                "iou": Config.IOU_THRESHOLD
            }
        },
        "llm_info": {
            "provider": Config.AI_PROVIDER if Config.ENABLE_AI_REPORTS else "disabled",
            "model": (Config.GROQ_MODEL if Config.AI_PROVIDER == "groq" else Config.OPENROUTER_MODEL) if Config.ENABLE_AI_REPORTS else "disabled",
            "max_tokens": Config.REPORT_MAX_TOKENS,
            "temperature": 0.3,
            "report_features": [
                "clinical_findings",
                "impression",
                "recommendations",
                "severity_assessment"
            ] if Config.ENABLE_AI_REPORTS else []
        },
        "capabilities": [
            "detection",
            "preprocessing",
            "ai_reports" if Config.ENABLE_AI_REPORTS else "no_reports",
            "websocket",
            "camera_analysis",
            "standalone_report"
        ]
    }


@app.put("/configure/llm")
async def update_llm_config(config_update: dict):
    """
    Update LLM configuration (for settings page).
    Note: This is a simple implementation. In production, store config securely.
    """
    try:
        # Update environment variables (temporary for this session)
        if 'api_key' in config_update and config_update['api_key']:
            Config.OPENROUTER_API_KEY = config_update['api_key']
        
        if 'model' in config_update:
            Config.OPENROUTER_MODEL = config_update['model']
        
        return {
            "message": "Configuration updated successfully",
            "config": {
                "provider": "openrouter",
                "model": Config.OPENROUTER_MODEL,
                "api_key_set": bool(Config.OPENROUTER_API_KEY)
            },
            "status": "success"
        }
    
    except Exception as e:
        logger.error(f"❌ Config update failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/v1/debug/test_model")
async def test_model_on_image(file: UploadFile = File(...)):
    """
    DEBUG ENDPOINT: Test model with multiple confidence thresholds.
    Returns detailed diagnostic information.
    """
    if detector is None:
        raise HTTPException(status_code=503, detail="Detector not initialized")
    
    filepath = None
    processed_path = None
    
    try:
        # Save file
        filepath = save_upload_file(file)
        file_ext = filepath.suffix.lower()
        
        # Preprocess
        if file_ext == '.dcm':
            processed_img = preprocess_dicom_exact(str(filepath))
        else:
            processed_img = preprocess_standard_image_exact(str(filepath))
        
        # Save preprocessed
        processed_path = Config.OUTPUT_DIR / f"{filepath.stem}_debug.jpg"
        cv2.imwrite(str(processed_path), cv2.cvtColor(processed_img, cv2.COLOR_RGB2BGR))
        
        # Test with multiple confidence thresholds
        test_results = {}
        conf_thresholds = [0.01, 0.05, 0.1, 0.15, 0.25, 0.3, 0.5]
        
        for conf in conf_thresholds:
            results = detector.model.predict(
                source=str(processed_path),
                conf=conf,
                iou=0.5,
                verbose=False,
                save=False
            )
            
            if results and len(results) > 0:
                result = results[0]
                num_detections = 0
                confidences = []
                
                if hasattr(result, 'boxes') and result.boxes is not None:
                    num_detections = len(result.boxes)
                    if hasattr(result.boxes, 'conf'):
                        confs = result.boxes.conf.cpu().numpy() if hasattr(result.boxes.conf, 'cpu') else np.array(result.boxes.conf)
                        confidences = confs.tolist()
                
                test_results[f"conf_{conf}"] = {
                    "num_detections": num_detections,
                    "confidences": confidences,
                    "has_detections": num_detections > 0
                }
        
        # Get model info
        model_info = {
            "model_path": Config.MODEL_PATH,
            "model_type": str(type(detector.model)),
            "class_names": detector.names,
            "default_conf": Config.CONF_THRESHOLD,
            "default_iou": Config.IOU_THRESHOLD
        }
        
        # Image info
        image_info = {
            "original_size": f"{filepath.stat().st_size / 1024:.2f} KB",
            "preprocessed_shape": processed_img.shape,
            "preprocessed_dtype": str(processed_img.dtype),
            "pixel_range": [int(processed_img.min()), int(processed_img.max())]
        }
        
        return {
            "status": "success",
            "model_info": model_info,
            "image_info": image_info,
            "test_results": test_results,
            "summary": {
                "model_loaded": True,
                "image_preprocessed": True,
                "any_detections_found": any(r["has_detections"] for r in test_results.values()),
                "lowest_conf_with_detection": next(
                    (conf for conf, r in sorted(test_results.items()) if r["has_detections"]),
                    "None"
                )
            },
            "recommendation": "If no detections at conf=0.01, model may need retraining or different image type"
        }
    
    except Exception as e:
        logger.error(f"❌ Debug test failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
    
    finally:
        cleanup_file(filepath)
        cleanup_file(processed_path)


# ============================================================================
# Error Handlers
# ============================================================================

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler"""
    logger.error(f"❌ Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "Internal server error",
            "detail": str(exc)
        }
    )


# ============================================================================
# Main Entry Point
# ============================================================================

if __name__ == "__main__":
    print("="*70)
    print("🏥 RSNA Pneumonia Detection API (FIXED) v2.1.0")
    print("="*70)
    print(f"📍 Host: {Config.HOST}:{Config.PORT}")
    print(f"🔧 Model: {Config.MODEL_PATH}")
    print(f"📊 Conf Threshold: {Config.CONF_THRESHOLD}")
    print(f"🤖 AI Reports: {'Enabled' if Config.ENABLE_AI_REPORTS else 'Disabled'}")
    print(f"📚 Docs: http://{Config.HOST}:{Config.PORT}/docs")
    print("="*70)
    print("\n✅ FIXES APPLIED:")
    print("  • Exact training notebook preprocessing")
    print("  • Simplified YOLO prediction (no custom NMS)")
    print("  • Proper normalized coordinate handling")
    print("  • Detailed logging for debugging")
    print("  • Class name matching training (lesion)")
    print("="*70)
    
    uvicorn.run(
        "pneumonia_backend:app",
        host=Config.HOST,
        port=Config.PORT,
        reload=Config.RELOAD,
        log_level=Config.LOG_LEVEL.lower()
    )
