import importlib.util
from pathlib import Path
import unittest


class WordshkSongKeysTest(unittest.TestCase):
    def test_new_song_characters_are_included(self):
        script = Path(__file__).with_name("build_wordshk_cards.py")
        spec = importlib.util.spec_from_file_location("build_wordshk_cards", script)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)

        keys = module.song_keys()
        self.assertIn("很|han2", keys[("很", "han2")])
        self.assertIn("信|seon3", keys[("信", "seon3")])


if __name__ == "__main__":
    unittest.main()
