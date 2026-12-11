"""Estimate or collect the frozen relay pilot. No retries of uncertain calls."""
import argparse
import math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

from conlang.provider import request
from conlang.runner import bound, locked, now, settings
from conlang.suite import digest, read, write
from conlang.tier6 import suite

RATES = {"gpt-6.1-terra": (1, 5), "gpt-6.3-astra": (8, 40)}
LIMITS = {"minimal": 5120, "english": 1024}


def config(model, item):
    return settings(model, "high", LIMITS[item.split("/")[1]], RATES[model])


def collect(model, directory, prompts, frozen):
    path = directory / f"{model}.json"
    meta = dict(suite_sha256=frozen, model=model, effort="high", caps=LIMITS,
                rates=list(RATES[model]), provider="OpenAI Chat Completions")
    with locked(path):
        bundle = read(path) if path.exists() else dict(meta=meta, responses={})
        if bundle["meta"] != meta or bundle.get("pending"):
            raise ValueError("configuration mismatch or unresolved request")
        rows = bundle["responses"]
        for item, prompt in prompts.items():
            if item in rows:
                if rows[item]["prompt_hash"] != digest(prompt):
                    raise ValueError("prompt changed")
                continue
            if sum(r["finish_reason"] == "length" for r in rows.values()) >= 2:
                raise ValueError("two truncated responses, stop for review")
            bundle["pending"] = dict(item=item, started=now())
            write(path, bundle)
            row = request(config(model, item), [dict(role="user", content=prompt)], timeout=240)
            row.update(started=bundle.pop("pending")["started"], prompt_hash=digest(prompt))
            rows[item] = row
            write(path, bundle)
            print(model, item, row["finish_reason"], row["usage"]["completion_tokens"], flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--variant", choices=("pilot", "linked"), default="pilot")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--budget", type=float)
    args = parser.parse_args()
    prompts, _, frozen = suite(args.variant)
    total = sum(bound(config(m, i), p) for m in RATES for i, p in prompts.items())
    print(f"{len(prompts)*len(RATES)} requests, standard list-price bound ${total:.4f}", flush=True)
    if args.out is None and args.budget is None:
        return
    if not args.out or not args.budget or not math.isfinite(args.budget) or args.budget < total:
        parser.error("supply --out and a finite --budget covering the full comparison")
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(collect, model, args.out, prompts, frozen) for model in RATES]
        for future in futures:
            future.result()


if __name__ == "__main__":
    main()
