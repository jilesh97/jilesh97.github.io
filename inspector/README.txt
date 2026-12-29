CI Report Inspector | Jilesh Mehta | Personal prototype

From the extracted folder, with Python 3.10+ and no external dependencies:
  python inspector.py sample.xml
  python -m unittest -v

One synthetic run per file. One named testsuite with direct testcase children.
Each test has a name, optional classname and explicit numeric attempt (1-999999).
Attempt is an extension for this demonstration, not a universal JUnit attribute.
Use an empty testcase for a pass, or one failure, error or skipped child.
Use small UTF-8 samples (up to 32000 characters), no DTDs or comments.

The key is class + name within this suite. Repeated rows for the same
attempt and outcome are duplicates. Conflicts stop analysis. Failure and error
count as failed rows. Highest attempt wins; skipped is not a pass. A pass after
a failure or error counts as recovered. Ordering in the XML doesn't matter.
Sample: 3 failed rows, 1 repeated row, 1 recovered test, 1 still failing.

The site implements the same rules locally in JavaScript. No reports are sent.
The demo assumes stable unique test identities. Do not combine runs or use
these counts as release approval: production also needs source provenance,
parameter IDs, expected coverage and an explicit rerun policy.
