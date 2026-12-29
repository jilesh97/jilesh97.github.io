import unittest
from pathlib import Path


class InspectorTests(unittest.TestCase):
    def analyse(self, text):
        self.assertTrue(Path(__file__).with_name("inspector.py").exists(), "Missing report inspector")
        from inspector import analyse
        return analyse(text)

    def test_sample(self):
        result = self.analyse(Path(__file__).with_name("sample.xml").read_text())
        self.assertEqual((result["raw"], result["duplicates"], result["remaining"]), (3, 1, 1))
        self.assertEqual([case["status"] for case in result["tests"]], ["recovered", "failed"])

    def test_numeric_order_and_skips(self):
        result = self.analyse("""<testsuite name="sample">
            <testcase name="a" attempt="10"><error/></testcase>
            <testcase name="a" attempt="2"/>
            <testcase name="b" attempt="1"><skipped/></testcase></testsuite>""")
        self.assertEqual([case["status"] for case in result["tests"]], ["failed", "skipped"])

    def test_identity_includes_class(self):
        self.assertEqual(len(self.analyse("""<testsuite name="s">
          <testcase name="x" classname="a" attempt="1"/>
          <testcase name="x" classname="b" attempt="1"><failure/></testcase>
          </testsuite>""")["tests"]), 2)

    def test_reject_ambiguous_input(self):
        for row in ('', '<testcase name="x"/>', '<testcase name="a" attempt="0"/>',
                    '<testcase name="x" attempt="1"><skipped/><error/></testcase>',
                    '<testcase name="x" attempt="1"/><testcase name="x" attempt="1"><error/></testcase>'):
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.analyse(f'<testsuite name="s">{row}</testsuite>')
