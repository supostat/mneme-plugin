import codegen, dbc as dbc_package
from tools.replay import ReplayReader


def test_generate_header():
    assert codegen.generate_header(dbc_package.load_messages("phos.dbc"))
    assert ReplayReader("empty.log")
