def parse_candump_line(line):
    return line.split()


class ReplayReader:
    def __init__(self, path):
        self.path = path
