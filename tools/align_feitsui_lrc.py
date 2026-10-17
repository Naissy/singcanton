#!/usr/bin/env python3
"""Align a complete LRC with Feitsui's matching simplified/traditional lyrics.

This is an import-time check, not a lyric source or a pronunciation converter.
It refuses to produce output when the two source texts differ.
"""

import argparse
import html
import json
import re
from pathlib import Path


HAN = re.compile(r"[\u3400-\u9fff]")
TIMESTAMP = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\]")


def compact(value):
    return "".join(value.split())


def feitsui_lines(source):
    article = re.search(r"<article\b[^>]*>(.*?)</article>", source, re.S | re.I)
    if not article:
        raise ValueError("Feitsui lyric article not found")
    lines = []
    for paragraph in re.findall(r"<p\b[^>]*>(.*?)</p>", article.group(1), re.S | re.I):
        for part in re.split(r"<br\s*/?>", paragraph, flags=re.I):
            line = html.unescape(re.sub(r"<[^>]+>", "", part)).strip()
            if HAN.search(line) and not line.startswith(("翡翠粵語歌詞", "翡翠粤语歌词")):
                lines.append(line)
    if not lines:
        raise ValueError("Feitsui lyric article has no lyric lines")
    return lines


def align(hans_html, hant_html, lrc_text):
    hans = feitsui_lines(hans_html)
    hant = feitsui_lines(hant_html)
    if len(hans) != len(hant):
        raise ValueError("Feitsui simplified/traditional line counts differ")
    for index, (simple_line, traditional_line) in enumerate(zip(hans, hant), 1):
        if len(compact(simple_line)) != len(compact(traditional_line)):
            raise ValueError(f"Feitsui line {index} has nonparallel scripts")
    simple = "".join(compact(line) for line in hans)
    traditional = "".join(compact(line) for line in hant)
    position = 0
    rows = []
    for number, raw in enumerate(lrc_text.splitlines(), 1):
        if not raw.strip():
            continue
        stamps = TIMESTAMP.findall(raw)
        if not stamps:
            if re.match(r"^\[[a-zA-Z]+:", raw):
                continue
            raise ValueError(f"LRC line {number} has no timestamp")
        lyric = TIMESTAMP.sub("", raw).strip()
        if not lyric:
            continue
        normalized = compact(lyric)
        if simple[position:position + len(normalized)] != normalized:
            raise ValueError(f"LRC line {number} differs from Feitsui at character {position}")
        characters = iter(traditional[position:position + len(normalized)])
        text = "".join(char if char.isspace() else next(characters) for char in lyric)
        position += len(normalized)
        for minute, second in stamps:
            rows.append({"startSeconds": round(int(minute) * 60 + float(second), 2), "text": text})
    if position != len(simple):
        raise ValueError(f"LRC ends at character {position}, Feitsui has {len(simple)}")
    rows.sort(key=lambda row: row["startSeconds"])
    if not rows:
        raise ValueError("LRC has no lyric lines")
    if any(current["startSeconds"] >= following["startSeconds"] for current, following in zip(rows, rows[1:])):
        raise ValueError("LRC has duplicate or unsorted timestamps")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hans", type=Path, required=True)
    parser.add_argument("--hant", type=Path, required=True)
    parser.add_argument("--lrc", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    rows = align(args.hans.read_text(), args.hant.read_text(), args.lrc.read_text())
    args.out.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
    print(f"Aligned {len(rows)} timed lines, {len(set(row['text'] for row in rows))} unique lines")


if __name__ == "__main__":
    main()
