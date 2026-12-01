from types import SimpleNamespace

from typer.testing import CliRunner
import main
from models.client import OllamaError


runner = CliRunner()


def test_help_preserves_commands():
    result = runner.invoke(main.app,["--help"])
    assert result.exit_code == 0
    for command in ("chat","models","doctor","setup","benchmark","structured","compare",
                    "temperature","quantize","quantization","report"):
        assert command in result.stdout


def test_models_connection_error(monkeypatch):
    def unavailable():
        raise OllamaError("Cannot reach local Ollama")
    monkeypatch.setattr(main,"ModelRegistry",unavailable)
    result = runner.invoke(main.app,["models"])
    assert result.exit_code == 1
    assert "Cannot reach local Ollama" in result.stdout


def test_chat_through_cli(monkeypatch, tmp_path):
    import config
    from persistence.chat_service import ChatService
    from test_chat_engine import LocalStub
    monkeypatch.setattr(config,"DATA_DIR",tmp_path)
    service = ChatService(tmp_path/"db",LocalStub())
    monkeypatch.setattr(main,"_select_model",lambda tag:"chat:a")
    monkeypatch.setattr(main,"ChatService",lambda:service)
    result = runner.invoke(main.app,["chat","--no-stream"],input="hello\nsecond\n/save test thread\n/quit\n")
    assert result.exit_code == 0, result.exception
    row = service.list()[0]
    assert row["title"] == "test thread" and row["message_count"] == 4

def test_interactive_and_invalid_model_selection(monkeypatch):
    model = SimpleNamespace(tag="exact:1",size_gb=1,kind="chat")
    embedding = SimpleNamespace(tag="embed:latest",size_gb=.1,kind="embedding")
    monkeypatch.setattr(main,"ModelRegistry",lambda:SimpleNamespace(get_available_models=lambda:[embedding,model]))
    result = runner.invoke(main.app,["chat","--model","embed:latest"])
    assert result.exit_code == 1 and "exact:1" in result.stdout
    monkeypatch.setattr(main.sys.stdin,"isatty",lambda:True)
    monkeypatch.setattr(main.Prompt,"ask",lambda *a,choices,default:default if choices==["exact:1"] else None)
    assert main._select_model() == "exact:1"


def test_benchmark_arguments_and_legacy_quantization_spellings(monkeypatch):
    recorded = []
    monkeypatch.setattr(main,"_run",lambda *a,**kw:recorded.append((a,kw)))
    assert runner.invoke(main.app,["benchmark","-m","m:1","-c","10","--warmups","0","--cold"]).exit_code == 0
    assert recorded[-1][0][:5] == ("benchmark","m:1",10,1,0)
    assert recorded[-1][0][8] is True
    for name in ("quantization","quantize"):
        assert runner.invoke(main.app,[name]).exit_code == 0
        assert recorded[-1][0][0] == "quantization"
