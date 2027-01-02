---
title: "What to Know about VectorDBs, at Scale"
date: "2026-12-01T02:39:08.167Z"
description: "Real systems require many parts, and they should be complementary, not redundant."
draft: false
---

<style>
/* Table look, for this post only (same as in Why Most RAG Sucks) */
.stats { margin: 1.6em 0; }
.stats table { width: 100%; font-size: 0.9em; line-height: 1.5; }
.stats th { padding: 0 1.2em 0.5em 0; text-align: left; vertical-align: bottom; font-size: 0.78em; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-muted); }
.stats td { padding: 0.7em 1.2em 0.7em 0; vertical-align: top; border-top: 1px solid var(--color-line); }
.stats th:last-child, .stats td:last-child { padding-right: 0; }
@media (max-width: 639px) {
  .stats table { font-size: 0.84em; }
  .stats th, .stats td { padding-right: 0.8em; }
}
</style>

<span style="color: var(--color-caption)">_Slightly longer post than usual. I tried <span style="color: var(--color-quote)">compressing</span> it, but it got too <span style="color: var(--color-quote)">lossy</span>.._
<br>
_But seriously, it takes a few more words to do it justice. Fortunately, each section is a mini-unit._
</span>

## Why Web-Scale VectorDBs?
In the [last post](/blog/why-most-rag-sucks/), I briefly alluded to why VectorDBs are powerful: they turn meaning into geometry, so similar things land near each other. And geometry is easy to exploit. Lots of systems use VectorDBs now. Building one is trivial (there are plenty out of the box), but optimizing one is challenging.

I specifically chose a _web-scale_ VectorDB because:

1. I'm interested in latent space and by extension, embeddings.
2. It's essentially the same thing, just on a much larger scale, so a lot of the techniques carry over and it makes for a more interesting discussion. Though, even if your organisation has tens of millions of documents, its certainly still not the scale of the web. That said, you might well have to consider the same optimizations.

My hope is to walk through and convey how the system evolves as new issues pop up.

## Actually, Not Just VectorDBs, But An Entire System
The one biggest takeaway from the previous post is that building real-world systems isn't a one-shot task. It's a co-design of several complementary systems, with a bunch of edge cases to consider. So the title of this post might not do it justice: we'll go beyond VectorDBs and discuss a whole engineering pipeline (though a huge portion is still about building the index), where you can clearly see which decisions matter at which stage.

**Note:** <span style="color: var(--color-thoughts)">This post is slightly more technical. Some numbers will be involved, especially for the optimizations, but basic arithmetic and taking the assumptions I laid out on faith should be plenty good :) I hope this doesn't disgust you, and that you don't lose the forest for the trees.</span>

## Where Do We Even Begin?
When I first embarked on this, I thought, how deep could it be? Maybe at most some novelty in the embedding model, some neat tricks, and we're good to go. <span class="thoughts">_Goodness, was I wrong.._</span>

<photo src="pipeline.png" caption="The whole pipeline. This post is mostly about the orange boxes." alt="The search pipeline in two parts. Offline, ahead of time and then kept up to date: documents are chunked, embedded with a Matryoshka-trained model, compressed with quantization, and put in an ANN index. Online, for every query: the query is transformed and embedded, then searched with vectors, BM25 and a knowledge graph. The results are fused with RRF, reranked with a cross-encoder, and handed to an LLM." />

Actually, in some sense, <span style="color: var(--color-caption)">it did start out really simple</span>. We want to search by meaning, so we use geometry. But "nearest" still needs a definition, and almost universally, it's **cosine similarity**: the cosine of the angle between two vectors. The smaller the angle, the more similar they are.

<math display="block" style="margin: 1.3em 0; font-size: 1.15em">
<mi>cos</mi><mo stretchy="false">(</mo><mi>q</mi><mo>,</mo><mi>d</mi><mo stretchy="false">)</mo>
<mo>=</mo>
<mfrac>
<mrow><mi>q</mi><mo>⋅</mo><mi>d</mi></mrow>
<mrow><mo stretchy="false">‖</mo><mi>q</mi><mo stretchy="false">‖</mo><mspace width="0.25em"></mspace><mo stretchy="false">‖</mo><mi>d</mi><mo stretchy="false">‖</mo></mrow>
</mfrac>
</math>

And here's the first trick, which makes everything downstream fast: if you **L2-normalize** every vector (scale it to length 1), the denominator becomes 1, and cosine similarity is just the dot product.

A dot product is (literally) just multiply-and-add, arguably the most optimized operation in all of computing (and what GPUs live for). Nearly every system normalizes during ingestion for exactly this reason. <span class="thoughts">_Great, already we're keeping hardware in mind._</span>

<details>
<summary>When should we not normalize?</summary>
<div class="info">

Rarely. In most cases, meaning is encoded in the _direction_ (hence why we need so many dimensions, e.g. 4,096, to capture all the nuances). If you don't normalize, length creeps into the score and introduces bias. For example, take two vectors where one is just the other multiplied by 2. They point in the same direction, so they mean the same thing, yet the longer one always scores double.

But there are cases where length matters. In a recommendation system, for example, a longer vector might mean a more popular item. So it depends on your task, and on how your embedding model was trained (researchers at Netflix have a [paper](https://arxiv.org/abs/2403.05440) on how cosine similarity can mislead).

</div>
</details>

## The Problem: Exact Search Doesn't Scale
The flowchart above has an intimidating number of buzzwords, but almost all of them stem from the same core issue. To find the _exact_ nearest neighbours, you have to compare the query against everything. For N vectors with D dimensions, that's O(N × D) per query.

At N = 1 billion (which pales in comparison to web indexes in the trillions) and D = 4,096, that's **4 trillion** multiply-adds, for a single query. This is **flat** search. <span style="color: var(--color-caption)">It's _perfectly correct_ and _completely unusable_</span>.

And that's just the compute. Let's be conservative and say our index has 100 billion pages, with one vector each to keep it simple. (In practice, you'd chunk most pages into several, so it's even worse.) I'll use this as the example from here on. Just holding the vectors in memory would take **1.6PB**.

<details>
<summary>Cranking some numbers..</summary>
<div class="info">

**Compute:** With my sorry-ass M1 Mac, NumPy does roughly 10 billion multiply-adds per second. So 4 trillion takes ~400s. For _one_ search. (And that's pretending the vectors even fit in its memory.) Obviously, production systems have much better hardware. But the scale is much bigger too.

**Memory:** Each page is stored as 4,096 float32 numbers, so that's 4,096 × 4 bytes = 16KB. Times 100 billion pages, that's 1.6PB, or 1,600 servers with 1TB of RAM each. The word to use here is <span class="thoughts">_Madness_</span>.

</div>
</details>

The central tension of the entire field can be summed up as:

<photo src="tradeoff.png" caption="Each side gets you two of the three, and you pay with the third (at least if done naively)." alt="A triangle with high recall, low latency and low memory at its corners. Keeping full vectors in RAM gives recall and latency, and you pay in memory. Keeping full vectors on SSDs gives recall and memory, and you pay in latency. Compressing and checking fewer pages gives latency and memory, and you pay in recall, because compression is lossy and some of the right pages get skipped." />

You can't maximize all three. Every algorithm, every structure, and every paper we'll touch on is a different point on this surface. So when you come across a new index, the question that's always worth asking is: <span style="color: var(--color-caption)">_which side of this triangle did they choose, and what did they pay for it?_</span>

## The Pipeline
### Approximate Nearest Neighbour (ANN)
So, first thing to do: give up exactness. For any query, the set of relevant pages is probably a ridiculously small fraction of the total anyway. ANN finds _almost_ all the right answers while examining a tiny fraction of the data. Say, trading 5% of the accuracy for 1,000x the speed.

Nearly every ANN index on earth is one of these three ideas, or some hybrid of them:

<photo src="ann-ideas.png" caption="The star is the query. Orange is what the search goes through." alt="Three ideas. Partition: group similar vectors into cells, and search only the cells closest to the query (IVF). Graph: link each vector to its nearest neighbours, and hop from one to the next towards the query (HNSW, DiskANN). Hash: give similar vectors the same short code, and search only those that share the query's code (LSH)." />

<details>
<summary>Hashing, a theory darling</summary>
<div class="info">

but rare in production. It needs a lot of hash tables to get good recall, and that eats memory. The hash functions also aren't adapted to your data, which the [FAISS docs](https://github.com/facebookresearch/faiss/wiki/Faiss-indexes) call "good for proofs", but not so good in practice. So people tend to use either partition- or graph-based approaches.

</div>
</details>

My goal here isn't to explain each of them thoroughly. We have Claude / Chat for that. I'll pick IVF and HNSW as illustrative examples, to go through what we want out of this phase of the pipeline.

**Inverted File (IVF)** is a form of clustering. The idea is simple, and relies heavily on k-means (as most clustering does). Ahead of time, we group our 100 billion pages into, say, 100,000 clusters (`nlist`). Each cluster is represented by its centroid, the average of all its vectors. Then for each query:

1. Compare the query with just the 100,000 centroids, instead of every single page.
2. Pick the 100 closest clusters (`nprobe`), and do a **flat search** inside those.

<photo src="ivf.png" caption="In this example, there are 330 pages in 13 clusters. Searching 3 clusters finds 8 of the query’s 10 closest pages (so recall@10 is 80%). The other 2 sit just across a border and were missed." alt="Pages as dots, grouped into 13 clusters, with a query near the corner of several clusters. The 3 clusters with the closest centroids are highlighted and contain 8 of the 10 closest pages. The other 2 are just over the border in a cluster that isn't searched." />

With ~1 million pages per cluster, that's 100 million pages to check instead of 100 billion, or 1,000x less.

- The speed-up comes not from comparing faster, but from **not comparing at all**. We skip 99.9% of the clusters.
- There's a clear trade-off between recall and latency, and you configure it with `nprobe`. Search more clusters, and you catch more of the pages just across a border, but it takes longer.

**[Hierarchical Navigable Small World](https://arxiv.org/abs/1603.09320) (HNSW)** is fundamentally different: it relies on a graph. It's the most popular ANN index, and most open-source VectorDBs already ship with it (Qdrant, Weaviate, Milvus, pgvector and Elasticsearch all offer it).

Every vector is a node, linked to its nearest neighbours. To search, start at some node and keep hopping to whichever neighbour is closest to the query, until none of them is any closer. But since nodes are only linked to their nearest neighbours, each hop barely moves you. Start far from the query, and you'll need a lot of them.

So HNSW stacks layers. Every vector is in the bottom layer, a random few are also in the layer above, even fewer in the one above that, and so on. The fewer the nodes, the further apart they are, so each hop covers more ground. You start at the top, where the hops are longest. Once no neighbour is any closer, you drop down to the same node in the layer below and carry on from there, all the way to the bottom.

<photo src="hnsw.png" caption="Start at the top, get as close as you can, drop down a layer, and repeat. The paler dots are the other candidates the beam search keeps." alt="HNSW drawn as three layers. The top layer has a few nodes and long hops, the middle layer has more nodes and shorter hops, and the bottom layer has every page. The search hops across each layer towards the query, then drops down to the next. On the bottom layer it's a beam search, which keeps the best few candidates so far." />

The top layers are an "express highway" that gets you to the right region fast. The bottom layer is where every page lives, and it does the fine search. That's not a linear scan, but a **beam search**: keep the best few candidates so far (`efSearch`), not just the single best one, so you're less likely to get stuck.

But just because it's popular doesn't make it the correct choice. HNSW gives better recall for the same latency, and has no clusters to train, but that matters more at _medium scale, unfiltered search, on a single machine_. For a web index, we're dealing with billions of vectors, several filters, and many machines. IVF makes that a lot simpler:

- **Filtering.** Searches commonly come with filters (by date, by domain..). In a graph, taking out the nodes that don't match can break the paths to the ones that do. (But not impossible to get around. See [ACORN](https://arxiv.org/abs/2403.04871) and what they pay.) In IVF, it's simply a set intersection: the pages that are in the cluster _and_ match the filter.
- **Sharding.** A graph's edges connect arbitrary nodes, so you can't cleanly cut it across machines without cutting edges that matter. In IVF, it's natural: each machine takes its own share of the clusters.

Exa cited these same reasons in [one of their earlier blogs](https://exa.ai/blog/building-web-scale-vector-db) when deciding to forego HNSW. And they're not the only ones. Microsoft's [SPANN](https://arxiv.org/abs/2111.08566) and turbopuffer's [100-billion-vector index](https://turbopuffer.com/blog/ann-v3) are built on clusters too.

So which one do you pick? It mostly comes down to scale:

<photo src="choose-index.png" caption="Orange path: 100 billion pages are too many for one machine, even compressed, so we pick the index that splits cleanly." alt="A decision tree. Under about 100,000 vectors: flat search. Up to about 10 million: HNSW, or IVF if there's heavy metadata filtering. Beyond that: DiskANN if it doesn't fit in RAM even when compressed, HNSW with quantization if it fits on one machine, and IVF with binary quantization or RaBitQ if it has to be split across machines." />

<details>
<summary>The most common mistake in ANN selection</summary>
<div class="info">

Reaching for HNSW at 50,000 vectors. Flat search over 50,000 × 768 dims is about 38 million multiply-adds, roughly 5ms with NumPy (on my Mac), and it's exact. You get perfect recall, instant updates, no build step, no parameters, and no bugs.

TL;DR: build an index when brute force actually stops being fast enough, not before.

</div>
</details>

### Matryoshka Models
This one is a beautifully simple but effective idea, based on [Russian nesting dolls](https://en.wikipedia.org/wiki/Matryoshka_doll). And I think the best papers are like this: an idea so simple and intuitive that it makes you think you could've come up with it yourself.

The model is trained so that a _prefix_ of the vector is itself a valid embedding. It packs information from coarse to fine, front-loading the most critical parts into the earliest dimensions. The [original 2022 paper](https://arxiv.org/abs/2205.13147) just changes the loss. Instead of scoring only the full vector, it scores several lengths of it, and adds them all up:

<math display="block" style="margin: 1.3em 0; font-size: 1.1em">
<mi>loss</mi>
<mo>=</mo>
<munder>
<mo movablelimits="false">∑</mo>
<mrow><mi>m</mi><mo>∈</mo><mo stretchy="false">{</mo><mn>8</mn><mo>,</mo><mn>16</mn><mo>,</mo><mn>32</mn><mo>,</mo><mo>…</mo><mo>,</mo><mn>2048</mn><mo stretchy="false">}</mo></mrow>
</munder>
<msub><mi>c</mi><mi>m</mi></msub>
<mo>⋅</mo>
<mi>ℓ</mi><mo stretchy="false">(</mo><msub><mi>z</mi><mrow><mn>1</mn><mo>:</mo><mi>m</mi></mrow></msub><mo stretchy="false">)</mo>
</math>

Here, z<sub>1:m</sub> is the first m numbers of the vector, ℓ is <span style="color: var(--color-caption)">whatever loss you would've used anyway</span>, and c<sub>m</sub> is how much each length counts (they just set them all to 1). To do well at _every_ length, the model has no choice but to put the important things first.

Once trained, truncation is essentially free. Go from 4,096 to 512, and that's 8x compression (just normalize again after, since the shorter vector no longer has length 1).

<details>
<summary>How do you know in practice how much to truncate?</summary>
<div class="info">

You don't. You run experiments at each truncation level, e.g. 4,096, 2,048, 1,024, 512, 256, and compare the **recall@k**: of the true top k results (from a flat search), how many did you actually get? Then pick the level that fits your memory while maximizing your recall@k.

</div>
</details>

### Compression: Make Each Vector Smaller
Thus far, we've cut the search time, but ANN does little to help with memory. Even with Matryoshka truncation to 256 dimensions (16x less), our 1.6PB is still 100TB. So how can we cut it further? Well, do we really need 4 bytes to represent each number? Look at its distribution, and you might just find that the values come nowhere close to spanning the full range of 32 bits. So it makes sense to consider quantization.

**Binary quantization** is the simplest. Convert each number to 1 if it's positive, and 0 if it's negative. That's 1 bit per number instead of 32, so 32x smaller. It's an aggressive form of compression and, as you can guess, **very lossy**.

**Scalar quantization** is slightly smarter, and often the "might be good enough" first approach to try. Use 8 bits instead of 32, which gives you 256 evenly spaced values to round to. If your range is small, that might be adequate. For example, if all your numbers fall within [−0.1, 0.1], you're off by at most 0.1 / 255 ≈ 0.0004. That's still much coarser than float32 (about 7 significant digits), but might be sufficient. Again, look at the distribution.

**Product quantization (PQ)** takes it up a notch. Instead of rounding each number on its own, it rounds a group of numbers _together_, to the nearest of a set of learned representative vectors (centroids, from k-means again). In scalar quantization, the buckets are intervals on a line. In PQ, they're regions in a multi-dimensional space.

There's a little more to say about PQ because it's one of the most common methods out there, so it's worth the detour.

<details>
<summary>How PQ makes a vector 256x smaller, from 16KB to 64 Bytes per page</summary>
<div class="info">

Let's go through it concretely, with M = 64 pieces and K = 256 centroids:

1. Split the 4,096 numbers into 64 pieces, with 64 numbers each.
2. For each piece, run k-means over all the documents to get 256 centroids, and number them 0 to 255. That number is the centroid's **code**, and the list is the piece's **codebook**: give it a code, and it gives you back the centroid.
3. For each document, replace each piece with the code of its closest centroid. With 256 options, a code takes log₂(256) = 8 bits, or 1 byte.

<photo src="product-quantization.png" alt="One document's 4,096 numbers are cut into 64 pieces of 64. Piece 3 is compared with the 256 centroids found by clustering piece 3 of every document, and is closest to number 173. The codebook for piece 3, shared by every document, lists the 64 numbers of each centroid. What gets stored for the document is 64 centroid numbers, 1 byte each." />

So each document is now M × log₂(K) / 8 = **64 bytes** instead of 16KB. That's **256x** smaller. A bigger K (more centroids to choose from) or a bigger M (less for each centroid to approximate) usually reduces the error, but costs more bytes.
<br><br><br>
**Wait, so what exactly do we store? And how do we search it?**

It's easy to get confused here. There are 64 pieces (subvectors), and each piece has 64 numbers. But we don't keep those numbers for every document. For each piece, we only keep _which_ centroid it's closest to, so that's 64 codes per document. The centroids' actual numbers (64 each) are stored just once, in the codebooks, and every document shares them. That's about 4MB in total.

And to search, we never have to rebuild any document's vector:

1. Split the query into the same 64 pieces. Pre-compute the distance from each piece to all 256 centroids in its codebook, and keep them in a lookup table.
2. For each document, look up the distances for its 64 codes, and add them up.

So each document costs 64 lookups, instead of 4,096 multiply-adds.

</div>
</details>

As for which one to use, it depends on how much memory you need to save, and whether you can afford to rerank after (more on that in a bit):

<photo src="choose-compression.png" caption="Orange path plays out our scenario: we’re badly short on RAM, but we can afford to rerank after, so we can live with something as lossy as binary." alt="A decision tree. If RAM isn't your constraint: no compression. If it is, somewhat: scalar quantization. If it is, badly, but you can't afford to rerank: product quantization. If you need a proven error bound: RaBitQ. Otherwise: binary quantization." />

Now, one thing I haven't discussed is **[RaBitQ](https://arxiv.org/abs/2405.12497)**, because I'm saving it for another post. It's such a wonderfully beautiful concept, tying mathematics and application together, that it deserves its own dedicated post to go through the intuition and the math. For now, just know that it's yet another quantization method: about as small as binary, but with a proven bound on its error.

### The Funnel: The "Secret" That Makes It All Work
We've discussed several concepts, and they all stem from the original problem. At this scale, we have to let go of exact search to make memory and latency acceptable, and doing this poorly hits recall@k. But it's not impossible to do it well.

Let's now try to tie our concepts together. Remember binary quantization, and how lossy it is? Don't give up on it just yet. Its 32x compression (on top of Matryoshka's 16x) is too appealing to let go, and we just might be able to make it work.

<photo src="funnel.png" caption="Each stage leaves fewer pages for the next, so the next can afford to spend more on each." alt="A funnel. 100 billion pages become 100 million by picking clusters with IVF, then 5,000 by scanning the binary-quantized pages at 32 bytes per page from RAM, then 100 by reranking with the first 1,024 dimensions in full 32-bit precision at 4KB per page from SSD, then 10 with a cross-encoder that reads the full text of each page on a GPU." />

Let's follow one query through. Say we spread our 100,000 clusters over 50 machines, so each one holds 2,000 clusters, or 2 billion pages.

1. **Pick clusters.** A coordinator compares the query with the 100,000 centroids, and picks the 100 closest clusters.
2. **Scatter.** It sends the query to the machines holding those clusters. The query travels to the data; the data never travels to the query.
3. **Scan.** Each machine scans the binary-quantized pages in those clusters, straight from RAM, at just 256 bits (32 bytes) each, and keeps a shortlist. That's ~5,000 pages across all the machines.
4. **Rerank.** For its shortlist, each machine reads the first 1,024 dimensions from its own SSD, this time in full 32-bit precision, and scores those pages again. At 4KB each, that's only 20MB across all the machines, so a few milliseconds. (Why not all 4,096 dimensions? SSDs typically read 4KB at a time, so 1,024 is exactly one read per page. And thanks to Matryoshka, they already hold most of the information.)
5. **Gather.** The coordinator merges what the machines send back, fuses in the results from BM25 (and the knowledge graph, if you have one), and keeps the top 100. The fusing matters, because each system scores on its own scale: a BM25 score can easily be 20, while our dot products never go above 1. [RRF](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf) gets around this by ignoring the scores and only looking at the ranks. The higher a page sits in each list, the better.
6. **Rerank again.** A cross-encoder reads the text of those 100 pages, and picks the top 10.

<details>
<summary>Why not use the cross-encoder for both reranks?</summary>
<div class="info">

It's not cheap, because nothing can be pre-computed. Our embedding model is a _bi-encoder_: it reads each page on its own, so all 100 billion vectors are ready before anyone searches anything. A cross-encoder reads the query and the page _together_, through a transformer. That's what makes it more accurate, but it also means that every new query needs a fresh pass over every page. A small one gets through [~1,800 passages a second](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2) on a (rather old) GPU. So 100 pages take ~60ms, but 5,000 take ~3 seconds.

</div>
</details>

And here's what each machine holds:

<div class="stats">

| What | Where | Size |
|---|---|---|
| All 100,000 centroids | RAM | 100MB |
| The first 256 dimensions of its 2 billion pages, as bits | RAM | 64GB |
| The first 1,024 dimensions of the same pages, as float32 | SSD | 8TB |

</div>

(Note: The pages' text sits in separate storage. We only need it for the final 100.)

So the 1.6PB we needed in memory is now 3.2TB (16x from Matryoshka, 32x from binary), and it splits nicely across 50 machines. **Now this is manageable.**

**Isn't binary still too lossy?** On its own, yes. But the scan doesn't have to get the order right. It just has to get the right pages _into the shortlist_, and the rerank fixes the order. <span style="color: var(--color-caption)">So be generous with the shortlist</span>: even 5,000 is a tiny fraction of 100 billion.

We also only compress the documents, and keep the query in full precision. There's just one query, so there's no memory to save, and it buys back some accuracy for free. In [one test](https://huggingface.co/blog/embedding-quantization), this took binary from 92.5% to 96.5% of the full-precision quality.

The fact that this works so well in practice was counter-intuitive for me! When I first came across binary quantization, I immediately <span style="color: var(--color-caption)">dismissed it as tutorial material</span>, a mere build-up to more complex methods. I never thought it would seriously be considered in production. <span style="color: var(--color-thoughts)">_Dead wrong_</span>.

The mental model to have in mind is that **no single stage is both fast and accurate**. Real systems cascade. Early stages tend to be cheap and sloppy, running on millions and handing a shortlist to the next, which is slower and more expensive, but sharper. In our example, quantization decides your speed; reranking buys back your accuracy. They're a matched pair. Aggressive compression is safe precisely _because_ a rerank stage exists to fix its mistakes.

<details>
<summary>Even more optimization: scanning millions of pages in milliseconds (step 3 above)</summary>
<div class="info">

In the scan stage, each machine still has to get through ~2 million pages per query. Here's yet another neat trick that ties in with hardware: **SIMD** (Single Instruction, Multiple Data), where one CPU instruction works on many values at once.

All we kept of a page is 256 signs. So to score it, go through them one by one: add the query's number if the bit is 1, subtract it if it's 0. That's slow, so let's take 4 bits at a time. 4 bits can only form 16 patterns, so once per query, we work out the score for all 16. For example, if the query's 4 numbers are [0.5, −0.2, 0.1, 0.3], then the pattern 1011 (11 in binary) scores 0.5 + 0.2 + 0.1 + 0.3 = 1.1.

Squeeze each score into 1 byte, and the 16 scores fit in a single CPU register. Now one instruction (a _shuffle_) can do 16 lookups at once ([FAISS](https://github.com/facebookresearch/faiss/wiki/Fast-accumulation-of-PQ-and-AQ-codes-%28FastScan%29) does this as well).

<photo src="simd-lookup.png" alt="A table of 16 scores, one for each pattern. Below it, 16 pages, each with one of the 16 patterns. Page 1 has pattern 11, so it gets the score in entry 11, which is 255. One shuffle does this for all 16 pages at once." />

Repeat this for all 64 groups of 4 bits, adding up as you go. That's 64 shuffles and 64 adds for every 16 pages, or 8 instructions per page. My M1 can do 4 of these per cycle at 3.2GHz, so on paper, one core gets through ~1.6 billion pages per second.

In practice, it also has to load the tables and keep the totals from overflowing. I timed it, and got ~0.5 billion. NumPy, on the original 256 floats, does ~30 million. So our 2 million pages take ~4ms, on one core of a laptop. <span class="thoughts">_Not too shabby after all._</span>

</div>
</details>

## Updating the Index
Everything so far assumes the index stands still. But information in the real world is dynamic. Pages get added, edited and taken down all the time, and the index has to keep up. It's not our main focus here, but it's too important not to mention, and it's far from trivial.

**First, how do you update it?**

- **In IVF**, adding a page is easy: find the closest centroid, and add it to that cluster. But keep doing that, and the clusters go stale. Some get too big (and slow to scan), and their centroids no longer represent what's inside. You could re-cluster everything every now and then, but at 100 billion pages, good luck. [SPFresh](https://arxiv.org/abs/2410.14452) instead splits the clusters that get too big, and only moves the few vectors near the borders. It builds on SPANN, and turbopuffer's index is [based on it](https://turbopuffer.com/docs/architecture).
- **In a graph**, every new page has to be wired in, and every deleted one leaves a hole in the paths that went through it. [FreshDiskANN](https://arxiv.org/abs/2105.09613) keeps the latest changes in a small index in RAM, next to the big one on SSD. It searches both, and merges them in the background.

**Ok so, what do you update, and how often?** This is harder to answer, especially for a web index, which sits upstream of many AI agents and applications. <span style="color: var(--color-caption)">If the index is stale, so are they</span>.

You can't update every page every 5 minutes. At 100 billion pages, that's over 300 million updates _a second_, and your queue would just grow forever. [Perplexity](https://www.perplexity.ai/hub/blog), for comparison, processes [tens of thousands](https://www.perplexity.ai/hub/blog/architecting-and-evaluating-an-ai-first-search-api) a second, which already is an impressive engineering feat. But you don't need to either. Some pages just aren't very useful, or hold rather static info.

So for every page, you have to guess how much it matters, and when it will change next. At this scale, that's mostly left to learned models. Perplexity trains one to predict whether a page needs indexing at all, based on its importance and how often it's likely to change, and uses ML to decide when, too. Microsoft's researchers used [reinforcement learning](https://proceedings.neurips.cc/paper/2019/hash/ad13a2a07ca4b7642959dc0c4c740ab6-Abstract.html) to learn how often each page changes, while crawling.

<details>
<summary>And it's easy to get wrong</summary>
<div class="info">

If a page changes more, you should visit it more, right? Not always. Say you can afford 10 visits a day, for two pages: a stock ticker that changes every minute, and a blog that changes once a day. Go by how often they change, and the ticker gets practically all 10. But whatever you fetched is out of date a minute later, while the blog goes stale for months. Split them 5 and 5, and the blog is up to date ~90% of the time (the ticker is a lost cause either way). 

A [classic paper](https://doi.org/10.1145/958942.958945) proved that the equal split is always the better of the two, as long as all pages matter the same. So fast-changing pages are mostly a waste of visits, unless they matter more than the rest (breaking news, for example). In other words, it's not just about how often a page changes, but also how much it matters. And that part is often arbitrary..

</div>
</details>

## What You Build on Top: Chunking, Querying, Applications
We've discussed a lot, but we're not quite done yet. So far, it's mostly been the indexing side. The full ingestion and query pipeline involves other aspects too, and I'll keep this part brief. The biggest takeaway is knowing where to look when the results are bad:

<photo src="debug-retrieval.png" size="full" alt="A debugging tree. Right documents retrieved but ranked too low: add or improve reranking. Keywords or a graph would have found them: go hybrid, and fuse with RRF. Answer split across chunks: fix the chunking. Query phrased unlike the documents: transform the query. Otherwise, check recall against flat search. Not measured: measure it first. Low: tune the index. High: the embedding model doesn't fit your domain." />

There are many chunking strategies and query transformations. Here are a few I recommend reading:

**Chunking**

- [Small-to-big](https://arxiv.org/abs/2407.01219) (or parent-document retrieval): search over small chunks, since they're easier to match, but hand the LLM the bigger passage each one came from. A good first thing to try. (The paper is worth reading in full, since it compares options for nearly every step of the pipeline.)
- [Contextual retrieval](https://www.anthropic.com/research/contextual-retrieval): an LLM writes a short note for each chunk, filling in the context it's missing (the one from the last post).
- [Late chunking](https://arxiv.org/abs/2409.04701): embed the whole document first and chunk after, so each chunk's vector has already seen the rest.
- [RAPTOR](https://arxiv.org/abs/2401.18059): cluster and summarize the chunks, then the summaries, and so on. Then search the whole tree.

**Query transformation**

- [Multi-query expansion](https://arxiv.org/abs/2402.03367): ask the same question in several ways, search for each, and fuse the results with RRF.
- [Query decomposition](https://arxiv.org/abs/2507.00355): split a question that needs several facts into smaller ones, and search for each.
- [Routing](https://arxiv.org/abs/2403.14403): a small model first decides whether to search at all and, if so, how hard. Not every question needs it.

But I'll give one a quick shoutout. Personally, [HyDE](https://arxiv.org/abs/2212.10496) is the cleverest idea in the space, and its integration is relatively straightforward. Ask an LLM to _hallucinate_ an answer, then embed **that** instead of the question.

<photo src="hyde.png" alt="The question 'why is it slow?' goes to an LLM, which makes up an answer that's probably wrong. In the embedding space, the question lands far from any answer, while the made-up answer lands right among the real answers about slow systems." />

The hallucinated passage is thrown away. Only its embedding is used, purely as a search probe. A wrong answer, written in the register, vocabulary, and length of a real answer, lands far closer to the real answer than the terse question ever would. You're using the LLM's knowledge of what answers _look like_, not what's true.

There are a lot of smart, creative ideas here, and once again, I don't want to go through all of them for fear of losing the main point. We've discussed plenty, and the core ideas I wished to convey are done. What remains is a bit more artistic flair, and knowledge-building.

## Back to the Forest
<photo src="roadmap.png" caption="Everything on one map. We didn’t cover the faded ones." alt="A mind map of vector search with six branches. Embeddings: bi-encoder, cross-encoder and Matryoshka, with ColBERT and SPLADE faded. Metrics: cosine and dot product, with Euclidean distance faded. ANN indexes: IVF, HNSW, DiskANN, LSH and flat, with IVF-PQ faded. Compression: scalar, product quantization and binary, with RaBitQ faded. Systems: hybrid search with BM25 and a knowledge graph, filtering, sharding, and updates and deletes. Applications: RAG, with agent memory, recommendations and agentic search faded." />

This is a nice roadmap of the concepts we've discussed. A lot of it goes above and beyond the average RAG or AI agent system. These are nitty-gritty optimizations that anyone working at such a scale has to consider.

But take a step back, and every piece is there because of what the others couldn't do. Exact search was too slow, so we <span style="color: var(--color-caption)">clustered</span>. That did little for memory, so we <span style="color: var(--color-caption)">truncated and compressed</span>. That hurt accuracy, so we <span style="color: var(--color-caption)">reranked</span>. And vectors alone miss exact words and relationships, so we brought in <span style="color: var(--color-caption)">BM25 and knowledge graphs</span>.

None of these would work on its own. Binary quantization by itself is horribly lossy. That cross-encoder by itself would take over a year to answer a single query. But together, they can search well over 100 billion pages.

So the takeaway here is the design, the engineering of it. You probably don't have 100 billion pages, so don't copy the system. Copy the questions. That uncovers what actually is breaking: recall, latency, or memory? And what are you willing to pay to fix it? If you have 50,000 documents, the answer might just be brute force.

The essence remains: to get that last 20%, there probably isn't a one-fix solution or a master algorithm. <span style="color: var(--color-caption)">It's a combination of several complementary parts, each covering for another's weakness.</span>
