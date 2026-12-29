"""Inspect a small, single-run JUnit subset. See README.txt for the attempt policy."""
import argparse
import json
from pathlib import Path
import re
from xml.etree import ElementTree as ET


def analyse(text):
    if len(text) > 32000 or "<!" in text:
        raise ValueError("Use a small sample without declarations or comments.")
    try:
        suite = ET.fromstring(text)
    except ET.ParseError as exc:
        raise ValueError("Malformed XML.") from exc
    if suite.tag != "testsuite" or not suite.get("name", "").strip() or not len(suite):
        raise ValueError("Expected one named testsuite with test cases.")
    groups = {}
    raw = duplicates = 0
    for case in suite:
        name = case.get("name", "").strip()
        number = case.get("attempt", "")
        if case.tag != "testcase" or not name or not re.fullmatch("[1-9][0-9]{0,5}", number):
            raise ValueError("Each testcase needs a name and attempt from 1 to 999999.")
        if len(case) > 1 or (len(case) and (case[0].tag not in {"failure", "error", "skipped"} or len(case[0]))):
            raise ValueError("Use one failure, error, skipped or no outcome element.")
        outcome = case[0].tag if len(case) else "passed"
        raw += outcome in {"failure", "error"}
        key = (case.get("classname", "").strip(), name)
        history = groups.setdefault(key, {})
        attempt = int(number)
        if attempt in history:
            if history[attempt] != outcome:
                raise ValueError("Conflicting results for one attempt.")
            duplicates += 1
        history[attempt] = outcome

    tests = []
    for (classname, name), history in groups.items():
        latest = history[max(history)]
        if latest in {"failure", "error"}:
            latest = "failed"
        elif latest == "passed" and {"failure", "error"}.intersection(history.values()):
            latest = "recovered"
        tests.append(dict(classname=classname, name=name, status=latest, attempts=len(history)))
    return dict(raw=raw, duplicates=duplicates, tests=tests,
                remaining=sum(t["status"] == "failed" for t in tests))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    try:
        with args.report.open(encoding="utf-8") as stream:
            print(json.dumps(analyse(stream.read(32001)), indent=2))
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
