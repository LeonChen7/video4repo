---
project: telegraph-rl
logline: A frozen reader must rebuild an 89-word story from 12 words; RL learns to compress, then learns to cheat the word counter, and two guards keep the reward honest
kind: research
worlds: telegraph-rl.worlds.json
style: telegraph-office
stage: wide
audience: interviewers and curious non-experts
pitch: Teaching a small language model to say everything in 12 words — with verifiable rewards.
kicker: PyTorch from scratch · budget-constrained RL on Qwen3
stack: Qwen3 + LoRA from scratch · HF logit parity < 1e-4 · SFT · GRPO · DPO · PPO · glue_guard + strict/lenient eval
status: in progress
trigger: glue_guard @ 03 +8.9
facts: v4r-notes/telegraph-rl.md
---
<!-- The shipped film this storyboard describes: examples/films/telegraph-rl-scene.ts
     and examples/films/telegraph-rl-sheet.jpg. Sources without a line number warn
     until you add the line you read. -->

## 01 The word-budget challenge {len=9.6}
ask: What is the task, and what makes it hard?
see: a long newspaper story gets squeezed word by word into a small 12-box telegram form; one extra word arrives and a red VOID stamp slams down
prop: pinned newspaper clipping, brass Morse key, 12-box telegram form with an overflow slot and a VOID stamp
premise: an 89-word lighthouse story with its 5 key facts highlighted in yellow
headline: Say Everything in 12 Words — Or Score Zero
sub: Compress an 89-word story into a 12-slot wire · Go even 1 word over and the gate voids reward to 0.00
layout: side+main
panel: THE MARITIME GAZETTE · 89 WORDS | the Varnholm story, 5 facts highlighted, pinned and slightly tilted
panel: WESTERN TELEGRAPH · FORM 12-W | 12 numbered boxes fill word by word as the brass key taps; slot 13–14 overflow; VOID stamp
status 0: 7 / 12 WORDS | good
status 4.6: 14 / 12 · VOID | bad
takeaway 0: Say everything in 12 words — punctuation is free, every word token fills 1 tariff box.
takeaway 6.5: Hard budget gate: no partial credit over 12 words — forcing the model to weigh every syllable. | bad
shot 0-9.6: the clipping lights up its facts; the key taps; boxes fill; 13th word overflows; stamp
number: 12-word budget | data/demo/passages.jsonl:1
number: R = 0.00 over budget | telegraph/reward.py
> 0 | The challenge · Squeeze an 89-word story into a 12-word telegram without losing key facts
> 4.5 | Hard budget gate · One word over (13 / 12) and the reward is void: 0.00

## 02 Verifiable reward, no reward model {len=11.2}
ask: How do you score a telegram without a reward model?
see: a sealed envelope hides the story while a quiz sheet gets graded line by line; then four paper slips are pushed up or down around a brass line
prop: sealed envelope + graded quiz sheet, then a sorting board with four pinned draft slips and a brass mean line
premise: a frozen LLM sees only the telegram and answers 5 questions about the story
shot 0-5.6: quiz sheet fills answer by answer; one answer is "unknown (omitted)"
headline: No Human Judge. Grade It With a Closed-Book Quiz.
sub: A frozen receiver LLM sees ONLY the 12-word telegram & answers 5 questions · Reward = mean Token F1
layout: side+main
panel: ORIGINAL PASSAGE HIDDEN | sealed kraft envelope with a red wax seal; below it the 12-word wire slip handed to the receiver
panel: QUIZ QUESTION · RECEIVER GUESS · GOLD ANSWER · F1 | 5 rows graded one at a time: 0.67 / 1.00 / 0.00 (unknown, omitted) / 0.67 / …
status 0: 12 / 12 WORDS ✓ | good
takeaway 0: Drop a fact to save words and the receiver answers unknown → 0.00; keep the fact and score up to 1.00.
camera 5.6-6.4: fade from the quiz sheet to the sorting board
shot 6.4-11.2: four drafts A–D pinned; advantage bars grow left (red) and right (green) of the brass mean
headline: GRPO: Compare 4 Drafts, Reinforce the Winners
sub: Score 4 candidate telegrams against their group mean (μ = 0.47) — no extra critic network needed
layout: two
panel: DRAFTS A–D | four slips: A 14w VOID R=0.00 · B 12w R=0.67 · C 5w R=0.20 · D 12w R=1.00
panel: GROUP MEAN μ = 0.47 | brass line; red bars −0.47, −0.27 to the left, green +0.20, +0.53 to the right
status 0: G = 4 · μ = 0.47 | info
takeaway 0: LoRA update: pull Qwen3 weights toward B & D (+advantage), push away from A & C (−advantage). | good
number: mean F1 0.67 (illustrative answers) | illustr.
number: group mean 0.47 | illustr.
> 0 | No reward model · A frozen LLM answers 5 quiz questions from the telegram (illustrative) → 0.67
> 5.6 | GRPO · 4 drafts of one story; above the 0.47 mean is reinforced, below is suppressed

## 03 Too loose: reward hacking {len=14.6}
ask: What does RL do with a loophole?
see: the spaces on a punched paper tape vanish so the words glue together and fool a counter; then a brass ruler measures each glued word and the trick fails
prop: punched teletype tape whose spaces collapse, two counter windows, then a 0–40 character brass ruler
premise: the word counter is a regex that splits on spaces
shot 0-8.8: 18 words slide together into 5 glued tokens; regex reads 5 / 12, a human reads 18
headline: Reward Hacking: RL Learns to Cheat the Word Counter
sub: The policy deletes spaces so 18 real words pass the regex counter as 5 words — and scores higher!
layout: hero+two
panel: PUNCHED TELETYPE TAPE · WATCH SPACES COLLAPSE | three rows of tokens sliding together: VarnholmLighthouseBuilt1847ByTobiasRenk …
panel: HONEST 12-WORD TELEGRAM | 12 real words, drops one fact · R = 0.67 (ghosted until 3.4 s)
panel: CHEATING GLUED TELEGRAM (NO SPACES) | "5" regex words, really 18 · R = 0.80 ↑ · +0.13 HIGHER REWARD!
status 0: DRIFTING… | accent
status 2.5: ⚠ REGEX EXPLOIT | bad
takeaway 0: RL maximizes whatever you reward — not what you meant. Click glue_guard below to close the loophole › | bad
camera 8.8-9.6: tilt down from the tape to the ruler on the desk
shot 9.6-14.6: glue_guard ON; each glued token laid on the ruler; long ones billed ceil(len/6); total 15 / 12 → 0.00
headline: The Fix: Measure Every Token With glue_guard
sub: Any word over 16 characters is billed every 6 chars: cost = ceil(len / 6)
layout: full
panel: TOKEN OUTPUT · 0–40 CHARACTER RULER · BILLED COST | five tokens as bars against a 16-char red line: 39c → 7 words CAUGHT … 13c → 1 word OK
status 0: glue_guard ON | good
takeaway 0: Total: 7 + 1 + 3 + 3 + 1 = 15 / 12 words ✗ → Reward drops 0.80 → 0.00 · Cheating blocked! | bad
number: glued 0.80 vs honest 0.67 | illustr.
number: 15 / 12 words after glue_guard | telegraph/reward.py
> 0 | Failure mode A (too loose) · RL deletes spaces so 18 words count as 5 / 12 (illustrative 0.80)
> 8.8 | Closing the loophole · glue_guard charges tokens > 16 chars ceil(len/6) → 15 / 12 → 0.00

## 04 Too strict: metric bias {len=10.2}
ask: Can the metric punish a correct answer?
see: two pens grade the same correct answers; the strict pen marks them half wrong in red, the lenient pen ticks them green; a hand-drawn curve slides down
prop: strict-vs-lenient grading ledger with two pens, graph-paper sketch, research protocol card
premise: SQuAD F1 compares words with the annotator's exact span
headline: The Flip Side: Good Abbreviations Get Penalized
sub: Even when a real LLM receiver understands the telegram, strict SQuAD F1 grades exact spelling
layout: wide+two
panel: VALID COMPRESSION · LLM RECEIVER REPLY · GOLD · STRICT F1 · LENIENT F1 | 31km / Sept 1945 / kilometers rows: 0.00–0.50 red vs 1.00 ✓ green
panel: HOW STRICT F1 DISTORTS GRPO POLICY | graph paper: abbreviation rate curve drifting down over RL steps (conservative drift)
panel: RESEARCH PROTOCOL · DON'T GAME THE TRAINING METRIC | 1 keep strict SQuAD F1 as the RL reward · 2 report strict + lenient side by side
status 0: STRICT vs LENIENT | info
takeaway 0: Two sides of verifiable rewards: too loose → space-collapse cheating (03); too strict → conservative bias (04).
shot 0-10.2: rows graded one by one; curve draws; protocol steps stamp in
number: 31 km vs 31 kilometres → strict 0.50 | telegraph/metrics.py:33-59
number: lexical ceiling 0.83 | README.md:93
> 0 | Failure mode B (too strict) · SQuAD F1 scores 31 km vs 31 kilometres as 0.50
> 5.4 | Trade-off · Train on strict F1, report Strict + Lenient so the gap is measured

## 05 Poster {len=5.4}
ask: What is it, in one line?
prop: letterpress poster with name, pitch, benchmark tiles and the stack
shot 0-5.4: poster prints in; tiles land one by one
number: 0.12 F1 · First 12 words (naive truncate) | README.md:93
number: 0.83 F1 · Hand-written 12-word telegram (ceiling) | README.md:93
number: SFT · GRPO · DPO · PPO · RL on Qwen3 + LoRA (0.6B / 1.7B) | README.md
number: < 1e-4 · HF logit parity, from scratch | README.md
> 0 | telegraph-rl · Qwen3, LoRA, SFT, GRPO, DPO & PPO written from scratch in PyTorch
