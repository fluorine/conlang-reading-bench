"""A separately frozen follow-up. The previous courier controls agreement."""
from collections import Counter
from itertools import permutations, product
from random import Random

from .tier6 import (ENDINGS, INSTRUCTION, OBJECTS, ORDERS, PEOPLE, ROLES, ROOTS,
                    SWAPS, VERBS, english, parse)

LINKED_SEEDS = tuple(range(63201, 63205))
LINKED_HASH = "a33d1b18389b14e1f85e9ff1a405fc1273cb53d9472e703293b90c32627b56c2"
GROUPS = ("Ada Bo", "Cy Dee", "Eli Fay")
CLASS = {p: i for i, group in enumerate(GROUPS) for p in group.split()}

RULES = """A relay passes an object from sender via courier to recipient. Only the recipient keeps it.
Line: object, three people in arbitrary order, verb. luma = coin, poki = book, zova = key.
Start with the object's fixed assignment of endings -ru, -mi, -ta to roles, one per role. Each object has its own assignment.
1. dar leaves it unchanged. ka-dar swaps the endings of two roles. su-dar swaps a different pair. Each prefix always swaps the same pair of roles.
2. Except on the first line of a sequence, ALSO swap the resulting endings of two roles based on the PREVIOUS line's courier, even across objects. The groups (Ada, Bo), (Cy, Dee), (Eli, Fay) each trigger a different fixed pair. The two swaps can cancel. Start from the base assignment each line.
In the practice sequence only, the sender must be the current holder. Read top to bottom."""


def decode(sequence, bases, verbs, groups, holders=None):
    previous = None
    for obj, voice, names in sequence:
        # Invert surface marking by undoing agreement first and prefix second.
        roles = list(range(3))
        if previous is not None:
            a, b = groups[CLASS[previous]]
            roles[a], roles[b] = roles[b], roles[a]
        if voice:
            a, b = verbs[voice - 1]
            roles = [b if r == a else a if r == b else r for r in roles]
        people = [names[bases[obj].index(role)] for role in roles]
        if holders is not None:
            if holders[obj] != people[0]:
                return None
            holders[obj] = people[2]
        previous = people[1]
    return people


def solutions(starts, examples, queries):
    training = list(map(parse, examples))
    test = [(list(map(parse, pair)), role) for pair, role in queries]
    for bases, verbs, groups in product(product(ORDERS, repeat=3),
                                        permutations(SWAPS, 2), permutations(SWAPS)):
        if decode(training, bases, verbs, groups, list(starts)):
            yield [decode(pair, bases, verbs, groups)[role] for pair, role in test]


def build_linked(seed):
    rng = Random(seed)
    for attempt in range(1000):
        bases = [rng.choice(ORDERS) for _ in OBJECTS]
        verbs = rng.sample(SWAPS, 2)
        groups = rng.sample(SWAPS, 3)
        missing = rng.choice(ORDERS)
        starts = rng.sample(PEOPLE, 3)

        def line(obj, voice, people, previous):
            endings = list(bases[obj])
            if voice:
                a, b = verbs[voice - 1]
                endings[a], endings[b] = endings[b], endings[a]
            if previous is not None:
                a, b = groups[CLASS[previous]]
                endings[a], endings[b] = endings[b], endings[a]
            tokens = [f"{p}-{ENDINGS[s]}" for p, s in zip(people, endings)]
            rng.shuffle(tokens)
            return " ".join([ROOTS[obj], *tokens, VERBS[voice]])

        holders, previous = list(starts), None
        practice, control = [], []
        plan = [(o, v) for o in range(3) for v in range(3) if v != missing[o]] * 2
        rng.shuffle(plan)
        for obj, voice in plan:
            holder = holders[obj]
            triple = [holder, *rng.sample([p for p in PEOPLE if p != holder], 2)]
            practice.append(line(obj, voice, triple, previous))
            control.append(english(obj, triple))
            previous, holders[obj] = triple[1:]
        queries, plain, answers = [], [], []
        roles = [0, 1, 2] * 2
        rng.shuffle(roles)
        targets = [(i, missing[i]) for i in range(3)] * 2
        rng.shuffle(targets)
        for (obj, voice), role in zip(targets, roles):
            first = rng.choice([i for i in range(3) if i != obj])
            x, y = rng.sample(PEOPLE, 3), rng.sample(PEOPLE, 3)
            queries.append(([line(first, missing[first], x, None), line(obj, voice, y, x[1])], role))
            plain.append(([english(first, x), english(obj, y)], role))
            answers.append(y[role])
        if max(Counter(answers).values()) > 2 or list(solutions(starts, practice, queries)) != [answers]:
            continue

        def prompt(rules, log, tasks):
            return "\n".join([rules, "Starting holders: " + ", ".join(
                f"{o} = {p}" for o, p in zip(OBJECTS, starts)), *log,
                "Each question starts a NEW two-line sequence. Ignore ownership constraints. "
                "Identify the requested role on its SECOND line.",
                *(f"{i}. {a}\n   {b} / {ROLES[r]}?" for i, ((a, b), r)
                  in enumerate(tasks, 1)), INSTRUCTION])

        return dict(seed=seed, attempt=attempt, answers=answers, queries=queries,
                    starts=starts, examples=practice, minimal=prompt(RULES, practice, queries),
                    english=prompt("Each sender sends an object via a courier to a recipient. "
                                   "Only the recipient keeps it. Practice sequence:", control, plain))
    raise ValueError("no unique linked grammar within attempt limit")
