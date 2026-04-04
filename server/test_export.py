import sys
import os
from pathlib import Path
sys.path.append(os.path.abspath("."))
from app.services.hearsona_service import HearsonaService

service = HearsonaService()
service.history = [{"user": "hello", "assistant": "hi"}]
try:
    res = service.export_chat("test")
    print("Success:", res)
except Exception as e:
    print("Error:", e)
