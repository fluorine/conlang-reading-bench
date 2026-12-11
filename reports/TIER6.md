# Tier 6 · How many correct answers per 1,000 tokens?

On four linked relay stories, **GPT-6.3 Astra high earned 3.54 times as many correct answers per total token as GPT-6.1 Terra high**. This is an exploratory comparison on a single grammar family. The efficiency metric was chosen after collection. The prompts, answer keys and limits were frozen before each run.

| Linked conlang | Astra high | Terra high |
|---|---:|---:|
| Correct per 1,000 total tokens | 4.22 | 1.19 |
| Correct per 1,000 output tokens | 7.17 | 1.41 |
| Accuracy within budget | 24/24 (100%) | 18/24 (75%) |
| Stories completed | 4/4 | 3/4 |
| Input tokens | 2,336 | 2,336 |
| Output tokens including reasoning | 3,348 | 12,745 |
| Reasoning tokens within output | 3,227 | 12,579 |
| Estimated conlang cost | $0.1526 | $0.0661 |
| Separate English control | 24/24 | 24/24 |

Terra exhausted its 5,120 output tokens on story 63204 and returned an empty string. It incurred the full token cost and earned zero points for that story. This explains the entire accuracy gap. On the three stories both finished, both got 18/18. Astra used 2,412 output tokens and Terra used 7,625. Terra was cheaper in dollars. A token and a dollar answer different efficiency questions.

The score is 1,000 times total correct divided by total provider-reported prompt plus completion tokens for the conlang requests. Count reasoning once, as part of completion. The output-only column removes input from the denominator. English has its own denominator. Use the same prompts, number of questions and cap for each model. Always show accuracy and coverage alongside efficiency because a very short guess can look efficient.

## What a relay tests

In a relay, Ada sends a key via Bo to Cy. Cy keeps it. Word order is shuffled. Each object has its own assignment of three endings to sender, courier and recipient. A prefix can swap two endings. In the linked version, the previous courier's noun class triggers a second swap. The order of those operations matters.

The reader knows this grammar family. Twelve practice lines let it infer the assignments because each sender must be the current holder. Each of six questions then starts a fresh sequence without ownership clues. Both lines use object and verb combinations absent from practice. Identify one role on the second line. English expresses the same events and questions directly, so it checks role extraction and answer formatting. It does not require grammar induction.

An inverse decoder tries 216 base assignments × 6 prefix mappings × 6 courier mappings. It accepts exactly one grammar that fits the practice log and checks its answers against the simulator. Each story asks twice about each role. Uniform guessing among the three names averages 8/24. The best fixed position and fixed ending each scored 9/24. Giving a decoder the recovered grammar but omitting the first query line scores 10/24 (5, 2, 2, 1 by story).

## Earlier pilot and costs

The [simpler pilot](tier6/pilot/) used six other stories, no courier agreement, and single-line questions. Both models scored 36/36 in each language. Astra used 4,018 total conlang tokens (8.96 correct per 1,000) and Terra 7,087 (5.08). This ceiling motivated the [linked follow-up](tier6/linked/). The two studies have different tasks and samples. Keep scores separate.

Across both variants and controls, 40 fresh calls cost an estimated **$0.366665** at December 11, 2026 standard list prices. [Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) used $8 input and $40 output per million tokens. [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) used $1 and $5. These are usage valuations. Provider invoices may differ.

## Replicate or regrade

From the repository root with Python 3.12, the following commands are offline. The first regenerates the prompts, verifies the frozen digests, regrades raw answers and checks chart data. The second prints an example. The third estimates a new paired run.

```sh
python -m experiments.build_tier6_site --check
python -c "from conlang.tier6 import suite; print(suite('linked')[0]['63201/minimal'])"
python -m experiments.run_tier6 --variant linked
```

For an authorized paid replication, check the rates first, set OPENAI_API_KEY locally and use a new folder. These commands collect both models for each variant and print the regrade without changing the public graph.

```sh
python -m experiments.run_tier6 --variant linked --out .work/repeat/linked --budget 1.23
python -m experiments.run_tier6 --variant pilot --out .work/repeat/pilot --budget 1.81
python -m experiments.build_tier6_site --root .work/repeat
```

Each command checks the full variant's conservative standard token price estimate. Every prompt is a fresh user message with high effort, no tools, no temperature setting and a cap of 5,120 completion tokens for conlang or 1,024 for English. Both aliases and returned identifiers are recorded. The collector journals pending requests, skips completed items on resume and stops a model after two truncations. Reconcile uncertain requests before restarting. The scorer reads the final array of up to six names, ignoring capitalization and surrounding whitespace. Missing answers and capped replies receive zero credit. No retries were used.

## What would improve the benchmark

1. **Measure a budget curve.** Predeclare two or three shared completion limits on fresh paired stories. Plot accuracy at each limit beside actual tokens spent. A single capped run cannot tell us how either model would respond under a different limit.
2. **Prioritize independent grammars.** Four stories give four independent comparisons. One cap moves accuracy by 25 points. Add fresh stories in small fixed batches before drawing rankings, then resample whole paired stories for uncertainty. Avoid selecting stories because one target model missed them.
3. **Test the value of context.** Construct minimal pairs where only the first courier changes and a different second-line answer is required. Match prompt lengths. This tests whether models use the link and reduces the value of guessing from the last line.
4. **Keep historical scores distinct.** Tier 4 already put Terra medium at 191/192. Tier 5 repeats each story over eight disclosure stages and the two published models cover different sample sizes. Use their common eight stories for a paired comparison. Neither score estimates token efficiency on Tier 6.
