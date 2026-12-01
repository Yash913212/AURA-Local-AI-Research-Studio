"""Exercise document boundary conditions, citations and atomic writes without Ollama."""
from types import SimpleNamespace
from io import BytesIO

import pytest
from pypdf import PdfWriter

from service.documents import DocumentLibrary, MODEL, UPLOAD_LIMIT, passages


class Embeddings:
    def __init__(self):
        self.fail = False
        self.prompts = []

    def embed(self, model, texts):
        assert model == MODEL
        if self.fail:
            return []
        return [[1, 0] if "violet" in text.lower() else [0, 1] for text in texts]

    def chat(self, model, prompt, **kwargs):
        self.prompts.append(prompt)
        return SimpleNamespace(content="violet [1]")


@pytest.fixture
def library(tmp_path):
    client = Embeddings()
    info = SimpleNamespace(tag=MODEL, kind="embedding", digest="v1")
    registry = SimpleNamespace(get_available_models=lambda: [info])
    return DocumentLibrary(tmp_path / "documents.db", lambda: client, lambda: registry), client, info


def test_rank_filter_cite_and_delete(library):
    lib, client, _ = library
    old = lib.add("../local.txt", b"orange")
    best = lib.add("notes.txt", b"violet room")
    result = lib.ask("local", "violet?")
    assert result["sources"][0] == {"name":"notes.txt", "id":best["id"], "text":"violet room", "page":1, "chunk":1}
    assert "[1] violet room" in client.prompts[-1]
    assert lib.ask("local", "violet?", [old["id"]])["sources"][0]["name"] == "local.txt"
    lib.remove(best["id"])
    with lib.db() as db:
        assert db.execute("SELECT count(*) FROM passages WHERE document_id=?", (best["id"],)).fetchone()[0] == 0


def test_invalid_batch_and_changed_digest(library):
    lib, client, info = library
    client.fail = True
    with pytest.raises(ValueError, match="incomplete"):
        lib.add("notes.txt", b"new text")
    assert lib.list() == []
    client.fail = False
    lib.add("before.txt", b"private")
    info.digest = "v2"
    with pytest.raises(ValueError, match="current embedding"):
        lib.ask("local", "search")
    info.kind = "unknown"
    with pytest.raises(ValueError, match="locally installed"):
        lib.add("after.txt", b"new")


@pytest.mark.parametrize("name,data", [
    ("e.exe", b"not text"), ("e.pdf", b"wrong"), ("e.txt", b"\x00\x00"),
    ("e.txt", b"\xff"), ("e.txt", b" " * (UPLOAD_LIMIT + 1)),
], ids=["type", "header", "binary", "encoding", "oversize"])
def test_invalid_input(name, data):
    with pytest.raises(ValueError):
        list(passages(name, data))


def test_chunk_coverage_and_pdf_without_text(library):
    text = "word " * 600
    chunks = list(passages("test.txt", text.encode()))
    assert chunks[0][1][-160:] == chunks[1][1][:160]
    assert chunks[-1][1].endswith("word")
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=400)
    pdf = BytesIO()
    writer.write(pdf)
    with pytest.raises(ValueError, match="no extractable text"):
        library[0].add("scan.pdf", pdf.getvalue())


def test_searchable_pdf_preserves_page_numbers(library):
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    typeface = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"), NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    for word in ("orange", "violet"):
        page = writer.add_blank_page(width=400, height=400)
        page[NameObject("/Resources")] = DictionaryObject({
            NameObject("/Font"): DictionaryObject({NameObject("/F1"):writer._add_object(typeface)})
        })
        stream = DecodedStreamObject()
        stream.set_data(f"BT /F1 12 Tf 20 360 Td ({word} optics lab) Tj ET".encode())
        page[NameObject("/Contents")] = writer._add_object(stream)
    buffer = BytesIO()
    writer.write(buffer)
    lib, _, _ = library
    result = lib.add("pages.pdf", buffer.getvalue())
    assert result["chunks"] == 2
    best = lib.ask("local", "violet")["sources"][0]
    assert (best["page"], best["text"]) == (2, "violet optics lab")
