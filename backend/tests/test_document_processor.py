from app.services.document_processor import chunk_pages, extract_pages_from_txt


def test_extract_pages_from_txt():
    content = b"Hello DocuMind!\nThis is a test document."
    pages = extract_pages_from_txt(content)
    assert len(pages) == 1
    assert pages[0][0] == 1
    assert "Hello DocuMind!" in pages[0][1]


def test_chunk_pages_overlap():
    text = "A" * 1500
    chunks = chunk_pages([(1, text)], chunk_size=1000, chunk_overlap=200)
    assert len(chunks) == 2
    assert chunks[0][0] == 0
    assert chunks[0][1] == 1
    assert len(chunks[0][2]) == 1000
    assert chunks[1][0] == 1
    assert len(chunks[1][2]) == 700
