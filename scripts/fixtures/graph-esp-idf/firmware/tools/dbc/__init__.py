class Message:
    def __init__(self, name):
        self.name = name


def load_messages(path):
    return [Message(path)]
