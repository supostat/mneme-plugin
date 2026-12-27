import os; from tools.replay import parse_candump_line


def test_bridge_parses_lines():
    from tools.bridge.bridge import run_bridge

    assert run_bridge([os.linesep]) == [parse_candump_line(os.linesep)]
