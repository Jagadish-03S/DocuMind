import io
from typing import List, Tuple
import fitz  # PyMuPDF
from docx import Document as DocxDocument
from PIL import Image
import pytesseract


def extract_pages_from_pdf(file_bytes: bytes) -> List[Tuple[int, str]]:
    """Extract text per page from PDF using PyMuPDF, with OCR fallback for scanned pages."""
    pages: List[Tuple[int, str]] = []
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    try:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text").strip()
            if not text:
                # OCR fallback for scanned PDF pages
                try:
                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    text = pytesseract.image_to_string(img).strip()
                except Exception:
                    text = ""
            if text:
                pages.append((idx, text))
    finally:
        doc.close()
    return pages


def extract_pages_from_docx(file_bytes: bytes) -> List[Tuple[int, str]]:
    """Extract text from DOCX file."""
    doc = DocxDocument(io.BytesIO(file_bytes))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    full_text = "\n".join(paragraphs)
    return [(1, full_text)] if full_text else []


def extract_pages_from_txt(file_bytes: bytes) -> List[Tuple[int, str]]:
    """Extract text from plain text file."""
    text = file_bytes.decode("utf-8", errors="replace").strip()
    return [(1, text)] if text else []


def chunk_pages(
    pages: List[Tuple[int, str]],
    chunk_size: int = 1000,
    chunk_overlap: int = 200,
) -> List[Tuple[int, int, str]]:
    """
    Split extracted pages into overlapping chunks.
    Returns list of (chunk_index, page_number, content).
    """
    chunks: List[Tuple[int, int, str]] = []
    chunk_index = 0

    for page_num, page_text in pages:
        start = 0
        text_len = len(page_text)
        while start < text_len:
            end = min(start + chunk_size, text_len)
            chunk_text = page_text[start:end].strip()
            if chunk_text:
                chunks.append((chunk_index, page_num, chunk_text))
                chunk_index += 1
            if end >= text_len:
                break
            start += max(1, chunk_size - chunk_overlap)

    return chunks
