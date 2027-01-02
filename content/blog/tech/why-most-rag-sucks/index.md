---
title: "Why Most RAG Sucks"
date: "2026-10-01T03:07:57.631Z"
description: "TL;DR: Don't treat a complex data-engineering problem like a five-line API demo"
draft: false
---

<style>
/* Table look, for this post only */
.stats { margin: 1.6em 0; }
.stats table { width: 100%; font-size: 0.9em; line-height: 1.5; }
.stats th { padding: 0 1.2em 0.5em 0; text-align: left; vertical-align: bottom; font-size: 0.78em; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-muted); }
.stats td { padding: 0.7em 1.2em 0.7em 0; vertical-align: top; border-top: 1px solid var(--color-line); }
.stats th:last-child, .stats td:last-child { width: 42%; padding-right: 0; }
@media (max-width: 639px) {
  .stats table { font-size: 0.84em; }
  .stats th, .stats td { padding-right: 0.8em; }
}
</style>

<span style="color: var(--color-caption)">_TL;DR: Don't treat a complex data-engineering problem like a five-line API demo._</span>

## Why Bother With RAG?
If you clicked on this, you probably already have some idea of what Retrieval Augmented Generation (RAG) is. LLMs, for all their impressive generation capabilities, have two crippling limitations:

1. **They don't know your data.** A model only knows what existed before its training cut-off, and it has never seen your private company wiki or your users' past messages.
2. **They hallucinate.** This has reduced in recent years, but there are still [nearly 2,500 court cases](https://www.damiencharlotin.com/hallucinations/) involving material an AI made up, and an estimated [100,000+ citations](https://www.nature.com/articles/s41586-026-11457-9) to papers that don't exist, from 2025 alone. Sometimes you want a guarantee, or at least sentences you can trace back to a document.

RAG fixes both (well, on paper at least..). Instead of asking the model to answer from memory, you retrieve the relevant information first and have it answer from that. It's like a closed-book exam turned open-book.

<details>
<summary>Context windows are huge now. Why not just paste everything in?</summary>
<div class="info">

For a handful of documents, you probably should. But a whole company's data won't fit, you'd pay to re-read all of it for every single question, and models get [less reliable](https://www.trychroma.com/research/context-rot) the more you stuff in.

</div>
</details>

## RAG Architecture
The typical RAG pipeline has three steps:

1. **Ingestion & Embedding.** Documents are split into chunks, converted into numerical vectors (embeddings), and saved in a VectorDB.
2. **Retrieval.** When a user asks a question, the VectorDB finds the chunks whose meaning most closely matches it.
3. **Augmentation & Generation.** Those chunks are combined with the user's prompt, and the LLM writes the final answer.

That's the five-line demo. But once you get your hands dirty with engineering, it is a lot more nuanced:

<photo src="rag-pipeline.png" caption="Solid boxes are the demo. Dashed boxes are what most people skip." alt="The RAG pipeline in three steps. Ingestion and Embedding: documents are cleaned up, chunked, given context and embedded, then stored in a VectorDB, a keyword index and a graph. Retrieval: the question is embedded and searched, and the results are reranked. Augmentation and Generation: the question and best chunks go into a prompt, the LLM answers, and the answer is fact-checked. Evaluation tests the retrieval and the answer separately." />

Every dashed box is there because something breaks without it (from personal experience or reading papers). Of course, this isn't a universal pipeline, and you add/remove based on your requirements.

<details>
<summary>Technically, you can build RAG without a VectorDB..</summary>
<div class="info">

But you would be foolish not to have one, at least for most tasks (some just need to pull data from a SQL database, a keyword search engine, or a knowledge graph).

Embeddings turn meaning into geometry: texts that mean similar things end up close together. So a search for "cheap flights" also finds "budget airfare", which an exact word search would miss. VectorDB is the infra that makes that lookup fast.

</div>
</details>

## Pareto principle: The Devil Is in the Last 20%
Building RAG systems follows the [Pareto principle](https://en.wikipedia.org/wiki/Pareto_principle) almost to the letter. Getting a prototype to roughly 80% accuracy takes about 20% of the effort. The other 80% of the effort buys you maybe another 15%, **and you still won't hit 100%**.

<photo src="high-stakes-llm.png" caption='Prof. Monica Lam’s rule of thumb, from <a href="https://web.stanford.edu/class/cs224v/lectures_2026/l-introduction.pdf">Stanford’s CS224V</a>' alt="Line chart of accuracy against time to build: 70% almost immediately, 85% at 30, and 95% at 100" />

The first 80% is easy because the default tools have gotten really good. When a question closely mirrors the wording of a single, clean chunk, they'll do just fine. And I'd wager most daily queries look like that (well, depends on your task, but generally holds).

The last 20% is notoriously hard, and it's where the nitty-gritty, dirty engineering comes in. It isn't a single problem but a long tail of edge cases, each possibly demanding a different fix.

That's why LLMs or AI agents aren't mainstream yet for high-stakes decisions, like in law, medicine, or finance (which also means there’s a lot of money to be made if you figure out how to get these tools through the regulatory maze, and convince management to trust them, maybe by <span style="color: var(--color-caption)">making them interpretable</span>). US hospitals, for one, use them [mainly for paperwork](https://academic.oup.com/healthaffairsscholar/article/4/11/qxag301/8997945). Doctors do turn to them for real cases, but quietly and on their own, which clearly suggests a demand (OpenEvidence claims [nearly two-thirds of US doctors](https://www.nbcnews.com/tech/tech-news/openevidence-ai-doctor-medical-physician-login-app-what-npi-uptodate-rcna341064) use it). 

Below are some statistics I tasked Claude to compile. I'm sure the figures have improved, but generally, here's how they hold up (some of these are over a year old, which in the AI landscape is essentially outdated):

<div class="stats">

| Field | What was tested | How often it went wrong |
|---|---|---|
| **Law** | Lexis+ AI, Westlaw and Practical Law, all built on RAG ([Stanford](https://arxiv.org/abs/2405.20362), 2024) | **17–33%** of answers. GPT-4 with no retrieval: 43% |
| **Medicine** | OpenEvidence, on specialist-level exam questions | **27%** for its newest model, by [its own count](https://www.openevidence.com/blog/model-family) (Sep 2026). **59% or more** for an earlier one, in a small [independent pilot](https://www.medrxiv.org/content/10.64898/2025.11.29.25341091v1.full) (2025) |
| **Finance** | AI agents doing entry-level analyst work, with web and SEC filing search ([Vals AI](https://www.vals.ai/benchmarks/fabv2-1), Dec 2026) | **31%** for the best model |
| **News** | ChatGPT, Gemini, Copilot and Perplexity, on news questions ([EBU/BBC](https://www.ebu.ch/news/2025/10/ai-s-systemic-distortion-of-news-is-consistent-across-languages-and-territories-international-study-by-public-service-broadcaste), Oct 2025) | **45%** had a significant issue |
| **Search** | Google's AI Overviews, on factual questions ([Oumi for the NYT](https://oumi.ai/blog/oumis-study-finds-50-of-ai-overviews), Feb 2026) | **9%**. And over half of the correct ones made a claim their own sources didn't back up |

</div>

Looking at the first row, on the same questions, it's 43% without retrieval and 17% at best with it. **RAG helps. __It just doesn't finish the job.__**

<details>
<summary>And maybe we should be glad it isn't easy</summary>
<div class="info">

In a way, it's kind of reassuring you can't just one-shot it. If it were any simpler, what hope would we have that it could take on the complexity of real life?

</div>
</details>

## What's the Issue?
Most tutorials stop at the demo, or give generic advice without telling you where it falls apart. So here's a few pointers (not an exhaustive list) I hope can adequately convince you why the limitations exist and why we should care.

### 1. Naive Preprocessing Hurts
Trying to compress a whole document into one vector is laughable, so we chunk. In its most naive form, that's by word count, and you can already guess why that might be bad – arbitrary chop-offs hurt context. Additionally, too big, and the vector is a blurry average of many topics. Too small, and you lose context.

Splitting by document structure helps (assuming the PDF parser hasn't mangled it first), but chunks still forget where they came from. Here's one from [Anthropic](https://www.anthropic.com/research/contextual-retrieval):

<div class="quote">
<blockquote>The company's revenue grew by 3% over the previous quarter.</blockquote>
</div>

<br>

<span class="thoughts">_Which company? Which quarter?_</span>

Pasting the same generic document summary onto every chunk is a common strategy to recover context, but barely helps (if anything, it makes distinct chunks look alike). What did help was having an LLM write a custom note for each chunk, filling in what that particular chunk is missing (so in this example, it could be: _"ACME Corp in Q2 2023, up from $314 million the quarter before"_). That cut failed retrievals by 35%. But it also means custom summarization sits on the ingestion path. <span style="color: var(--color-thoughts)">_Pricey._</span>

### 2. Embeddings Are Inherently Lossy
Even with good chunks, you're still squeezing text into one fixed-size vector, so nuances, multiple ideas or conflicting statements get muddled. One way to think of this is **embeddings blur meaning.** They'll guide you to the right region, but within that region, specificity breaks down.

How bad can it get? Google DeepMind ran a **deliberately extreme** [stress test](https://arxiv.org/abs/2508.21038) with 1,000 questions as simple as _"who likes apples?"_, each question associated with only two right documents out of 50,000. Even with the top 100 results from the best embedding search, it found the right documents less than 20% of the time. With BM25, a keyword formula from the 90s, it was 94%. <span class="thoughts">_All that effort only to lose to simple keyword search lol._</span>

A recent approach adopted at firms building search for AI agents (Brave, Exa, Parallel, Perplexity, etc), is token-level embeddings, i.e., one vector per token instead of one per chunk. It keeps the detail, but it's time-consuming expensive ([20x the storage](https://huggingface.co/blog/multi-vector-encoder) in one example, and still 6x once compressed).

### 3. No Single Representation Captures Everything
This is perhaps the most important one for edge cases in the real world. Dense vectors capture meaning, BM25 exact words, graphs relationships, and document hierarchy the structure. And each has its own blind spot: when DeepMind swapped in synonyms ("glasses" became "spectacles"), that same BM25 lost about 90% of its score.

**So the goal is representations whose errors are complementary, not redundant.** We don't blindly add more, only when one covers a gap the others leave. (When Anthropic [added BM25 on top](https://www.anthropic.com/research/contextual-retrieval), that 35% became 49%.)

Take graphs. Say you want to find every VC that has invested in robotics. A VC firm's homepage is about investing, not robotics, so semantic search can't tell which ones have, unless some page happens to spell it out. In a graph, each VC is one edge away from every robotics startup it funded. You just follow the edges (faster and simpler retrieval via traversal), and can show how you got there. _<span style="color: var(--color-thoughts)">Ah.. provenance, the foundation of trust.</span>_

### 4. Similar Isn't the Same as Right
Vector search always returns something: the closest chunks, whether or not they're current, correct, or even answer the question. In 2024, Google's AI told people to put [glue on their pizza](https://www.popsci.com/technology/google-ai-overview-wrong/) so the cheese wouldn't slide off. It got that from a Reddit comment about that exact problem. The comment was a joke.

So rerank the results with a model that reads the question and the chunk together, keep dates and sources attached, and check the answer against what it cites. <span style="color: var(--color-thoughts)">_Part of being a smart system is to validate and knowing when to say "I don't know"._</span>

### 5. Somebody Has to Check What Broke
When an answer is wrong, either the right chunk was never found, or it was and the LLM fumbled it. In that Stanford legal study, nearly half of Lexis' hallucinations involved poor retrieval, while 61% of Westlaw's involved bad reasoning. **Same symptom, completely different fix.** _<span style="color: var(--color-thoughts)">This seems obvious in retrospect, but often invisible in prospect.. And testing separately takes effort.</span>_

## So What?
This post isn't to discourage you from RAG. There is real value in refining and deploying it. But if you take away one thing, **the secret isn't in a single algorithm**. It's in co-designing all of it: the embedding model, the index, the retrieval and reranking, and representations that cover for each other's errors.

And maybe not every system needs 100%. In one of my classes this fall, a medical doctor gave a talk on how AI is already changing the way she diagnoses patients. She's with a private firm that have actually deployed it. And even with OpenEvidence's error rates, she finds it really useful: to get ideas, to remind herself of possible symptoms, and to refine her diagnosis. **Not as an oracle.** And that's fine because she knows when it's wrong.

What matters is <span style="color: var(--color-caption)">characterizing the errors</span>: how often it fails, how sure you are of that rate, and how costly the failures are. With an expert there to catch the mistakes, an imperfect system is perhaps already good enough to deploy, and a huge boon. To the untrained, it can be dangerous.

And yet, the untrained stand to gain the most. Good healthcare is expensive, and in many parts of the world there just aren't enough doctors. A reasonable (even if not perfect) assistant could change that, except there'd be no expert in the room to catch its mistakes. **That's what optimizing for the last 20% is for.**

## What's Next?
In my next post, I'll get into design decisions with an actual problem: **web-scale VectorDBs**. Looking at the diagram above, ingestion, embedding, retrieval.. these are essentially related to the VectorDB, just over billions of documents. So a lot of it carries over.

I spent the last few months on a deep dive into these, and the one idea that kept surfacing is co-design of complementary systems and the execution, which often involves non-trivial optimization. I studied several papers and learnt a fair bit as well from firms optimizing search for AI agents, like Exa's [blog post](https://exa.ai/blog/building-web-scale-vector-db) (it's slightly old, but there's still value in tracing it, since their SOTA is probably built on top of it). They search billions of vectors with less memory than a gaming PC, by compressing them so hard it hurts accuracy, then winning it back with reranking.

There's also a more (personally) speculative case for studying VectorDBs. I believe there is strictly no reason for machines to talk to each other in English. They only do it for our benefit, and a more compressed, latent medium might be wiser. ([One recent paper](https://arxiv.org/abs/2511.20639) tried exactly this. It used over 70% fewer output tokens, and was more accurate too!)

Embeddings are one such medium. And what better way to learn them than through their most prominent use?
