import replay


def test_replay_main_returns_the_path():
    assert replay.replay_main("can.log") == "can.log"
