import struct; import tools.replay


def replay_frames(path):
    import tools.codegen

    with open(path) as log:
        return [tools.replay.parse_candump_line(line) for line in log], tools.codegen, struct
