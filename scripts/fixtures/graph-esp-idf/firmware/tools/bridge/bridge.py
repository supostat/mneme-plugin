from replay import parse_candump_line


def run_bridge(lines):
    return [parse_candump_line(line) for line in lines]
