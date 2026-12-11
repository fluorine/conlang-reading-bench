"""Tier 6. Infer a relay grammar, then use unseen object/voice combinations."""
from collections import Counter
from itertools import permutations, product
from random import Random

from .suite import digest
from .tier5_grammar import PEOPLE

OBJECTS = ("coin", "book", "key")
ROOTS = ("luma", "poki", "zova")
ENDINGS = ("ru", "mi", "ta")
VERBS = ("dar", "ka-dar", "su-dar")
ROLES = ("sender", "courier", "recipient")
SWAPS = ((0, 1), (0, 2), (1, 2))
ORDERS = tuple(permutations(range(3)))
SEEDS = tuple(range(63101, 63107))
FROZEN = "711f41b072811926b2cf3ceedea7450359875a69bca3506f256a85834a4af849"


def encode(rng, obj, voice, people, bases, swaps):
    suffixes = list(bases[obj])
    if voice:
        a, b = swaps[voice - 1]
        suffixes[a], suffixes[b] = suffixes[b], suffixes[a]
    words = [f"{name}-{ENDINGS[s]}" for name, s in zip(people, suffixes)]
    rng.shuffle(words)
    return " ".join([ROOTS[obj], *words, VERBS[voice]])


def parse(line):
    root, *words, verb = line.split()
    by_case = {word.split("-")[1]: word.split("-")[0] for word in words}
    return ROOTS.index(root), VERBS.index(verb), [by_case[s] for s in ENDINGS]


def solutions(starts, examples, queries):
    """Decode only visible lines. Enumerate suffix-to-role maps (inverse of encoder)."""
    training = list(map(parse, examples))
    test = [(parse(line), role) for line, role in queries]
    for bases in product(ORDERS, repeat=3):
        for pair in permutations(SWAPS, 2):
            changes = [range(3)]
            for a, b in pair:
                changes.append([b if i == a else a if i == b else i for i in range(3)])

            def read_roles(parsed):
                obj, voice, names = parsed
                return [names[bases[obj].index(changes[voice][r])] for r in range(3)]

            holders = list(starts)
            for event in training:
                sender, _, recipient = read_roles(event)
                if sender != holders[event[0]]:
                    break
                holders[event[0]] = recipient
            else:
                yield [read_roles(event)[role] for event, role in test]


RULES = """A relay passes an object from sender to courier to recipient. Only the recipient keeps it.
Each line is object, three people in arbitrary order, then verb. luma = coin, poki = book, zova = key.
For bare dar, each object has its own fixed assignment of -ru, -mi, -ta to the three roles (one per role).
ka-dar exchanges the endings of two roles. su-dar exchanges a different pair. Each prefix always swaps the same two roles across all objects, starting from that object's bare assignment.
In the practice log the sender must be the current holder. Lines are chronological."""
INSTRUCTION = "Return only a JSON array of six names in order. Keep reasoning brief."


def english(obj, people):
    a, b, c = people
    return f"{a} sent the {OBJECTS[obj]} via {b} to {c}."


def build(seed):
    rng = Random(seed)
    for attempt in range(1000):
        bases = [rng.choice(ORDERS) for _ in OBJECTS]
        swaps = rng.sample(SWAPS, 2)
        missing = rng.choice(ORDERS)
        starts = rng.sample(PEOPLE, 3)
        practice, control = [], []
        for obj, start in enumerate(starts):
            holder = start
            voices = [v for v in range(3) if v != missing[obj]] * 2
            rng.shuffle(voices)
            for voice in voices:
                via, end = rng.sample([p for p in PEOPLE if p != holder], 2)
                triple = (holder, via, end)
                practice.append(encode(rng, obj, voice, triple, bases, swaps))
                control.append(english(obj, triple))
                holder = end
        omit = rng.choice(ORDERS)
        tasks = [(obj, role) for obj in range(3) for role in range(3) if role != omit[obj]]
        rng.shuffle(tasks)
        queries, plain, answers = [], [], []
        for obj, role in tasks:
            triple = rng.sample(PEOPLE, 3)
            queries.append((encode(rng, obj, missing[obj], triple, bases, swaps), role))
            plain.append((english(obj, triple), role))
            answers.append(triple[role])
        if max(Counter(answers).values()) > 2:
            continue
        if list(solutions(starts, practice, queries)) != [answers]:
            continue
        start_text = "Starting holders: " + ", ".join(f"{o} = {p}" for o, p in zip(OBJECTS, starts))

        def prompt(rules, log, questions):
            return "\n".join([rules, start_text, *log,
                              "Each question below is an independent relay with a fresh start. "
                              "No holder constraints apply. Identify the requested person.",
                              *(f"{i}. {line} / {ROLES[role]}?" for i, (line, role)
                                in enumerate(questions, 1)), INSTRUCTION])

        return dict(seed=seed, attempt=attempt, answers=answers, queries=queries,
                    starts=starts, examples=practice,
                    minimal=prompt(RULES, practice, queries),
                    english=prompt("Each sender sends an object via a courier to a recipient. "
                                   "Only the recipient keeps it. Practice log:", control, plain))
    raise ValueError("no unique relay grammar within attempt limit")


def suite(variant="pilot"):
    if variant == "linked":
        from .tier6_linked import build_linked, LINKED_SEEDS, LINKED_HASH
        items, frozen = [build_linked(seed) for seed in LINKED_SEEDS], LINKED_HASH
    elif variant == "pilot":
        items, frozen = [build(seed) for seed in SEEDS], FROZEN
    else:
        raise ValueError("unknown relay variant")
    prompts = {f"{item['seed']}/{key}": item[key] for item in items for key in ("minimal", "english")}
    keys = {str(item["seed"]): item["answers"] for item in items}
    if digest([prompts, keys]) != frozen:
        raise ValueError("Tier 6 prompts or answers changed")
    return prompts, keys, frozen
