---
project: telegraph-rl
logline: A 0.6B clerk must squeeze a passage into a word budget where one word over pays zero; RL's first lesson turns out to be where to stand, four words back from the edge, and it beats truncation at every budget
kind: research
worlds: telegraph-rl.worlds.json
style: telegraph-office
stage: wide
audience: interviewers and curious non-experts
pitch: A 0.6B clerk learns where to stand under a hard word budget, and RL beats truncation.
kicker: PyTorch from scratch · budget-constrained RL on Qwen3
stack: Qwen3 + LoRA from scratch · HF logit parity < 1e-4 · SFT · GRPO · DPO · PPO · hard gate × reader F1
status: in progress
facts: v4r-notes/telegraph-rl.md
---
<!-- The shipped film this storyboard describes (v2): examples/films/telegraph-rl-scene.ts
     and examples/films/telegraph-rl-sheet.jpg. v2 keeps one focal action per beat:
     layout: focus, one hero object per shot. Numbers cite the blog's data file and post
     (site repo) and the code README (rl_tele repo):
       v4r verify examples/telegraph-rl.storyboard.md --repo <site>,<rl_tele> --film examples/films/telegraph-rl-scene.ts -->

## 01 One word over pays zero {len=9.6}
ask: What is the game, and what makes it hard?
see: a clerk types a telegram word by word into twelve boxes; three extra words spill past them, a brass gate drops behind box 12 and a green payout bar drains to zero
prop: telegraph app window: passage with five answers highlighted, 12 word boxes + overflow boxes, a brass gate, a payout meter
premise: an 86-word SQuAD passage and five questions; the SFT clerk writes 15 words for a 12-word budget
headline: Say it in 12 words, or get paid nothing
sub: A 0.6B clerk writes the telegram; a frozen 1.7B reader will answer 5 questions from it alone
layout: focus
panel: telegraph · clerk Qwen3-0.6B + LoRA · budget 12 words | passage left; the clerk's telegram types in; boxes 1–12 fill, 13–15 spill red; "1950s-1970s" counts as 2; lands on: One word over, and the reward is 0
shot 0-9.6: typing fills the boxes; the meter credits 0.40; the gate drops; the meter drains 0.40 → 0.00
number: 15 words by the judge's count (SFT) | app/components/telegraph/data.json#desk/0/tele/sft-12/words
number: answers worth 0.40 (mean F1) | mean(app/components/telegraph/data.json#desk/0/tele/sft-12/f1s)
> 0 | The game · A 0.6B clerk writes ≤ N words; a frozen 1.7B reader answers from them alone
> 4.5 | Hard gate · SFT wrote 15 words for a 12-word budget: paid 0, though its answers were worth 0.40

## 02 The reader is the judge {len=11.2}
ask: How is a telegram scored, and where should the clerk aim?
see: a sealed envelope hides the passage while a reader answers five questions one by one; then four rows of bars stand on a ledge and the bars past its edge tumble off
prop: sealed envelope + reader window grading rows, then four histograms on a cliff ledge
premise: the reader sees only the telegram; reward = mean F1 if within budget, else 0
shot 0-5.6: five questions answered and graded; reward bar fills to 0.20
headline: The reader is the judge
sub: After GRPO: 10 words, under budget. The frozen reader answers from the telegram alone.
layout: focus
panel: reader · frozen Qwen3-1.7B | 5 rows: Fresno 0.00 never written · unknown 0.00 · 1950s–1970s 0.00 right, scored 0 · Fresno 0.00 reader got it wrong · William P. Bell 1.00; lands on: Reward = average F1 = 0.20
camera 5.6-6.0: cross-fade from the reader window to the cliff
shot 6.0-11.2: SFT, PPO, GRPO, DPO histograms grow; bars past the edge fall
headline: Walking the edge
sub: Telegram length minus the budget, over 300 test passages. Past the edge pays zero.
layout: focus
panel: cliff | four lanes; red bars beyond 0 fall; labels: 52% / 49% / 11% / 1% fall off, stands at +1 / 0 / −4 / −12; lands on: GRPO steps back about four words; DPO twelve
number: over budget 52% SFT, 49% PPO, 11% GRPO, 1% DPO | app/components/telegraph/data.json#cliff
number: median −4 GRPO, −12 DPO | app/components/telegraph/data.json#cliff
> 0 | The reader is the judge · GRPO's 10 words get one answer right; four fail for three reasons
> 5.6 | Walking the edge · SFT and PPO fall off half the time; GRPO stands 4 words back, DPO 12

## 03 How they got there {len=14.6}
ask: How did each method learn where to stand?
see: a green line dives below a red danger band and climbs back while a grey line stays inside it; two telegram cards get stamped, the longer one paid nothing; a row of empty boxes blinks next to a needle that never moves
prop: a line diving into a red over-budget band, two paper telegram slips with payout stamps, unspent word boxes + a stuck gauge needle
premise: GRPO, DPO and PPO trained from the same SFT clerk for 250 steps, 3 seeds
shot 0-5.2: GRPO's budget-use line lurches to 62% then settles near 76%; PPO's stays above 100%
headline: GRPO lurches short, then settles
sub: Share of the budget used, over 250 training steps (mean of 3 seeds)
layout: focus
panel: budget use | real per-step curves; red over-budget band; "62% by step 20"
camera 5.2-5.4: fade
shot 5.4-10.2: SFT's 23-word card worth 0.56 stamped PAID 0; GRPO's 13-word card worth 0.47 stamped PAID 0.47
headline: The worse telegram is the one that gets paid
sub: Super Bowl 50, budget 20 words
layout: focus
panel: two slips | SFT 23 words · GRPO 13 words, answers worth 0.56 vs 0.47
camera 10.2-10.4: fade
shot 10.4-14.6: DPO's Mombasa telegram fills 5 of 12 boxes; PPO's needle stays at SFT
headline: DPO backs off too far. PPO never moves.
sub: Same data, same reader, different ways of learning from it
layout: focus
panel: DPO vs PPO | left: DPO's Mombasa telegram, 5 of 12 words, 7 unspent, F1 0 (chosen = shorter 85% of the time) · right: PPO's needle stuck at SFT (critic explained variance ≈ 0)
number: budget use 62%, then ~76% | app/components/telegraph/data.json#curves/grpo/budget_use
number: answers worth 0.56 vs 0.47 | app/content/notes/paid-by-the-word.mdx:69-70
number: chosen = shorter 85% of the time | app/content/notes/paid-by-the-word.mdx:76
> 0 | Budget use · GRPO lurches to 62% of the budget by step 20, then settles near 76%
> 5.2 | The worse telegram gets paid · 23 words worth 0.56 earn 0; 13 words worth 0.47 earn 0.47
> 10.2 | DPO vs PPO · DPO learns 'shorter' from its pairs; PPO's critic never learns, so it barely moves

## 04 Scoreboard and failures {len=10.2}
ask: Does it beat the dumb baseline, and where does it still fail?
see: green bars outgrow brown ones in three groups; then a long bar splits into colored chunks and a big red wrong answer pops up
prop: bars racing up in three groups with a +70% badge, then one bar splitting into outcome chunks and a telegram slip with the reader's wrong guess
premise: mean reward on 300 test passages at budgets 12 / 20 / 30
shot 0-5.2: bars grow per budget; +70% badge pops
headline: GRPO beats truncation at every budget
sub: Mean reward on 300 test passages, frozen 1.7B reader (3 seeds)
layout: focus
panel: scoreboard | first N words 0.13 / 0.21 / 0.27 vs GRPO 0.23 / 0.28 / 0.34
camera 5.2-5.4: fade
shot 5.4-10.2: outcome bar splits 31% / 43% / 13% / 10% / 2.5%; the reader answers "Beyonce"
headline: Where it still fails
sub: Every question GRPO's telegrams were asked, by what happened to it
layout: focus
panel: outcomes | answered · never written · reader missed · over budget · scored wrong; DPO Mombasa: the reader fills the gap with "Beyonce"
number: +70% at 12 words, +36% on average | app/content/notes/paid-by-the-word.mdx:102
number: 31% / 43% / 13% / 10% / 2.5% | app/components/telegraph/data.json#outcomes/grpo
> 0 | Scoreboard · GRPO beats truncation at every budget: +70% at 12 words, +36% on average
> 5.2 | Where it still fails · relations dropped, a word over, and silence filled by the reader's prior

## 05 Poster {len=5.4}
ask: What is it, in one line?
prop: letterpress poster with name, pitch, 12-word scoreboard bars and the stack
shot 0-5.4: poster prints in; bars grow; +70% badge pops
number: 0.02 · base model, prompted | app/components/telegraph/data.json#score/1.7B/prompt
number: 0.08 · SFT | app/components/telegraph/data.json#score/1.7B/sft
number: 0.13 · first N words | app/components/telegraph/data.json#score/1.7B/truncate
number: 0.23 · GRPO | app/components/telegraph/data.json#score/1.7B/grpo
number: < 1e-4 · HF logit parity, from scratch | rl_tele/README.md:18
> 0 | telegraph-rl · Qwen3, LoRA, SFT, GRPO, DPO & PPO from scratch in PyTorch
