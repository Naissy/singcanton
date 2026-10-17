"""Extract licensed, published words.hk entries used by existing song cards.

Usage: python3 build_wordshk_cards.py /path/to/all-*.csv.gz
The full CSV stays outside the site; only matching reviewed public entries are emitted.
"""

import csv
import gzip
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote


SONG_DIR = Path(__file__).parent
OUTPUT = SONG_DIR / "wordshk-cards.js"
READING_FILES = [SONG_DIR.parents[1] / "jyut-dict/src/dictionaries/cedict/data" / name
                 for name in ("CC-CANTO.txt", "READINGS.txt")]
SYLLABLE = re.compile(r"[a-z]+[1-6]", re.I)


def explanation_readings(cards):
    """Add only fully aligned readings from the bundled Cantonese dictionary."""
    words = defaultdict(Counter)
    for path in READING_FILES:
        with path.open() as handle:
            for row in handle:
                match = re.match(r"^(\S+) (\S+) \[[^]]*\] \{([^}]+)\}", row)
                if not match:
                    continue
                traditional, simplified, raw = match.groups()
                syllables = tuple(raw.lower().split())
                if not all(SYLLABLE.fullmatch(s) for s in syllables):
                    continue
                for word in {traditional, simplified}:
                    if len(word) == len(syllables):
                        words[word][syllables] += 1
    words["好凍"][('hou2', 'dung3')] += 10
    words["好似"][('hou2', 'ci5')] += 10
    words["咁凍"][('gam3', 'dung3')] += 10
    words["冰"][('bing1',)] += 10
    words["咁"][('gam3',)] += 10
    unique = {word: counts.most_common(1)[0][0] for word, counts in words.items()
              if len(counts) == 1 or counts.most_common(1)[0][1] > counts.most_common(2)[1][1]}
    max_length = min(max(map(len, unique)), 7)
    aligned = 0
    seen = set()
    for entries in cards.values():
        for entry in entries:
            if entry["id"] in seen:
                continue
            seen.add(entry["id"])
            for sense in entry["senses"]:
                source = sense["yue"]
                result = []
                offset = 0
                while offset < len(source):
                    char = source[offset]
                    if not re.match(r"[\u3400-\u9fff]", char):
                        offset += 1
                        continue
                    match = next((unique[source[offset:offset + size]]
                                  for size in range(min(max_length, len(source) - offset), 0, -1)
                                  if source[offset:offset + size] in unique), None)
                    if match is None:
                        result = []
                        break
                    result.extend(match)
                    offset += len(match)
                if result:
                    sense["jyutping"] = " ".join(result)
                    aligned += 1
    return aligned


def song_keys():
    wanted = defaultdict(set)
    for page in SONG_DIR.glob("*/index.html"):
        source = page.read_text()
        match = re.search(
            r'<script id="dictionary-data" type="application/json">(.*?)</script>',
            source, re.S,
        )
        if not match:
            continue
        for key, entry in json.loads(match.group(1)).get("entries", {}).items():
            term, separator, reading = key.partition("|")
            if not separator:
                continue
            wanted[(term, reading)].add(key)
            wanted[(entry.get("traditional", term), reading)].add(key)
        song_match = re.search(
            r'<script id="song-data" type="application/json">(.*?)</script>',
            source, re.S,
        )
        if song_match:
            for line in json.loads(song_match.group(1)).get("lines", []):
                for unit in line.get("units", []):
                    term, reading = unit.get("character"), unit.get("jyutping")
                    if term and reading:
                        wanted[(term, reading)].add(f"{term}|{reading}")
    return wanted


def parse_definition(raw):
    pos = re.findall(r"\(pos:([^)]*)\)", raw)
    labels = re.findall(r"\(label:([^)]*)\)", raw)
    senses = []
    for part in re.split(r"\n\s*----\s*\n", raw):
        chunks = re.split(r"\n<eg>\n", part)
        head = chunks[0]
        yue = re.search(r"(?:^|\n)yue:([^\n]*)", head)
        eng = re.search(r"(?:^|\n)eng:([^\n]*)", head)
        examples = []
        for chunk in chunks[1:]:
            example_yue = re.search(r"(?:^|\n)yue:([^\n]*)", chunk)
            example_eng = re.search(r"(?:^|\n)eng:([^\n]*)", chunk)
            if example_yue:
                examples.append({"yue": example_yue.group(1).replace("#", "").strip(),
                                 "eng": example_eng.group(1).strip() if example_eng else ""})
        if yue or eng:
            senses.append({"yue": yue.group(1).replace("#", "").strip() if yue else "",
                           "eng": eng.group(1).strip() if eng else "",
                           "examples": examples[:4]})
    return {"pos": pos[:2], "labels": labels[:2], "senses": senses[:3]}


def main(source):
    wanted = song_keys()
    cards = defaultdict(list)
    with gzip.open(source, "rt", encoding="utf-8-sig", newline="") as handle:
        for row in csv.reader(handle):
            if len(row) != 6 or row[4] != "OK" or row[5] != "已公開":
                continue
            for spelling in row[1].split(","):
                term, separator, reading = spelling.rpartition(":")
                if not separator or (term, reading) not in wanted:
                    continue
                parsed = parse_definition(row[2])
                parsed.update({"id": row[0], "term": term,
                               "url": f"https://words.hk/zidin/{quote(term)}#w{row[0]}"})
                for key in wanted[(term, reading)]:
                    if all(previous["id"] != row[0] for previous in cards[key]):
                        cards[key].append(parsed)
    for entries in cards.values():
        entries.sort(key=lambda item: ("書面語" in item["labels"],
                                       not any(sense["examples"] for sense in item["senses"])))
    aligned = explanation_readings(cards)
    data = json.dumps(cards, ensure_ascii=False, separators=(",", ":"))
    OUTPUT.write_text("window.singcantonWordshkCards=" + data + ";\n")
    print(f"Saved {len(cards)} song readings, {aligned} aligned explanations to {OUTPUT} ({OUTPUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 build_wordshk_cards.py /path/to/all-*.csv.gz")
    main(sys.argv[1])
