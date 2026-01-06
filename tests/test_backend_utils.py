import pytest
import numpy as np
import cv2
import io
from pathlib import Path

from pneumonia_backend import (
    RSNAPneumoniaDetector,
    process_standard_image,
    process_dicom_image,
    encode_image_array_to_base64,
    parse_medical_report,
)


def test_xyxy_iou_and_nms_simple():
    # Use RSNAPneumoniaDetector static methods indirectly via _xyxy_iou and _nms
    b1 = [0, 0, 10, 10]
    b2 = [5, 5, 15, 15]
    iou = RSNAPneumoniaDetector._xyxy_iou(b1, b2)
    assert 0.0 < iou < 1.0

    boxes = np.array([[0,0,10,10],[5,5,15,15],[20,20,30,30]])
    scores = np.array([0.9, 0.8, 0.7])
    keep = RSNAPneumoniaDetector._nms(boxes, scores, iou_thresh=0.3)
    assert isinstance(keep, list)
    assert 0 in keep


def test_encode_image_array_to_base64_roundtrip(tmp_path):
    # Create a small image array
    img = np.zeros((32,32,3), dtype=np.uint8)
    img[5:10,5:10] = [255,255,255]

    data_uri = encode_image_array_to_base64(img, fmt='.jpg')
    assert data_uri.startswith('data:image/jpeg;base64,')


def test_parse_medical_report_basic():
    text = """
    IMPRESSION: There is mild bilateral patchy airspace consolidation.

    RECOMMENDATIONS: - Clinical correlation. - Consider follow-up imaging.

    SEVERITY: mild
    CONFIDENCE: high confidence
    """

    parsed = parse_medical_report(text)
    assert 'impression' in parsed
    assert 'recommendations' in parsed
    assert parsed['severity'] == 'mild'
    assert parsed['confidence'] == 'high'
