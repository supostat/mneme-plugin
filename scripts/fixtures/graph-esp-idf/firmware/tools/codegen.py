"""Generate C headers from the DBC."""
import dbc


def generate_header(messages):
    def emit_define(message):
        return f"#define {_constant_name(message.name)} 1"

    return "\n".join(emit_define(message) for message in messages)


def _constant_name(name):
    return name.upper()


class HeaderWriter:
    def write_header(self, path, text):
        with open(path, "w") as header:
            header.write(text)


async def watch_dbc(path):
    return dbc.load_messages(path)
