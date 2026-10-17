import unittest

from align_feitsui_lrc import align


class AlignFeitsuiLrcTest(unittest.TestCase):
    def test_expands_multiple_timestamps_after_exact_script_alignment(self):
        hans = "<article><p>我爱你<br>ngo5 oi3 nei5<br>翡翠粤语歌词<br>你好吗<br>nei5 hou2 maa1</p></article>"
        hant = "<article><p>我愛你<br>ngo5 oi3 nei5<br>翡翠粵語歌詞<br>你好嗎<br>nei5 hou2 maa1</p></article>"
        lrc = "[00:02.00]我爱你\n[00:05.00][00:03.00]你好吗\n"
        self.assertEqual(align(hans, hant, lrc), [
            {"startSeconds": 2.0, "text": "我愛你"},
            {"startSeconds": 3.0, "text": "你好嗎"},
            {"startSeconds": 5.0, "text": "你好嗎"},
        ])

    def test_rejects_different_lyric_version(self):
        hans = "<article><p>我爱你</p></article>"
        hant = "<article><p>我愛你</p></article>"
        with self.assertRaisesRegex(ValueError, "differs"):
            align(hans, hant, "[00:02.00]我想你")


if __name__ == "__main__":
    unittest.main()
