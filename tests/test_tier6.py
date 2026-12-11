import unittest
from pathlib import Path

from conlang import tier6, tier6_linked
from conlang.suite import read
from experiments.build_tier6_site import grade


class RelayTest(unittest.TestCase):
    def test_transfer_and_english_alignment(self):
        for seeds, build, linked in [(tier6.SEEDS, tier6.build, False),
                                     (tier6_linked.LINKED_SEEDS, tier6_linked.build_linked, True)]:
            for seed in seeds:
                item = build(seed)
                seen = {tier6.parse(line)[:2] for line in item["examples"]}
                self.assertEqual(len(seen), 6)
                plain = [line for line in item["english"].splitlines() if " / " in line]
                self.assertEqual(len(plain), 6)
                for (query, role), gold, line in zip(item["queries"], item["answers"], plain):
                    for example in query if linked else [query]:
                        self.assertNotIn(tier6.parse(example)[:2], seen)
                    names = [w for w in line.split(" / ")[0].rstrip(".").split() if w in tier6.PEOPLE]
                    self.assertEqual(names[role], gold)
                    self.assertTrue(line.endswith(tier6.ROLES[role] + "?"))

    def test_linked_context_changes_interpretation(self):
        item = tier6_linked.build_linked(63201)
        queries = [([pair[1]], role) for pair, role in item["queries"]]
        blind, = tier6_linked.solutions(item["starts"], item["examples"], queries)
        self.assertNotEqual(blind, item["answers"])

    def test_reject_misaligned_or_incomplete_bundle(self):
        model = "gpt-6.3-astra"
        bundle = read(Path("reports/tier6/linked") / f"{model}.json")
        args = tier6.suite("linked")
        rows = bundle["responses"]
        rows["63201/minimal"]["prompt_hash"] = rows["63201/english"]["prompt_hash"]
        with self.assertRaisesRegex(ValueError, "mismatch"):
            grade(bundle, model, *args)
        del rows["63201/minimal"]
        with self.assertRaisesRegex(ValueError, "incomplete"):
            grade(bundle, model, *args)

    def test_capped_attempt_consumes_budget_but_earns_no_credit(self):
        model = "gpt-6.1-terra"
        bundle = read(Path("reports/tier6/linked") / f"{model}.json")
        data = grade(bundle, model, *tier6.suite("linked"))["minimal"]
        self.assertEqual(data["by_story"], [6, 6, 6, 0])
        self.assertEqual(data["capped"], 1)
        self.assertAlmostEqual(data["perThousand"], 18000 / 15081, places=4)
        self.assertAlmostEqual(data["perThousandOutput"], 18000 / 12745, places=4)
