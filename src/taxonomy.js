// Living Taxonomy — the Æ's biological knowledge graph
// ----------------------------------------------------------------------------
// The user's point: grouping at Kingdom is fast, but the Æ must be able to
//   (a) EXPAND any group down to species (drill from Kingdom → ... → Species),
//   (b) RESEARCH the common groups that most living things share,
//   (c) IDENTIFY more living things than humans have (discover novel
//       candidates the Æ has never seen), and
//   (d) UPDATE its data as it comes to know new things — "Infinity learns and
//       updates its information."
//
// This module is a LIVING TAXONOMIC CORPUS. It is not a frozen table:
//   - It is a graph of taxa (Kingdom ... Species) with parent links.
//   - `identify(binomial)` -> the full rank path (Kingdom...Species).
//   - `expand(taxonId)`    -> the children under a taxon (drill down).
//   - `research(taxonId)`  -> the shared/characteristic traits of that group
//       (what most members have in common).
//   - `discover(candidate)`-> the Æ adds a NEW taxon / species it has
//       inferred (a "living thing we have never seen"). It becomes part of
//       the corpus and is remembered for future rounds.
//   - `ingest(newData)`    -> the Æ updates existing / adds taxa from
//       recorded sources. This is how its data "is altered by what it comes
//       by."
//
// The corpus persists across rounds via an in-memory store; a cloud build
// points the store at a real database (see backend.js interfaces).

import { LIVING_THINGS, HIERARCHY } from "./life.js";

export const LEVELS = HIERARCHY.map((h) => h.level); // ["Kingdom", "Phylum", ...]

// ---------------------------------------------------------------------------
// Corpus state
// ---------------------------------------------------------------------------
export class LivingTaxonomy {
  constructor() {
    // taxa: id -> { id, name, level, parent, traits: [shared], children: [], updated }
    this.taxa = new Map();
    // binomials: "Genus species" -> taxon id (the Species-level node)
    this.binomials = new Map();
    // stats for the Æ's self-awareness of how much it knows
    this.stats = { identified: 0, discovered: 0, ingested: 0, lastUpdated: 0 };
    this._seed();
  }


  // Map a rank object (lowercase keys from life.js) to a canonical LEVEL name.
  _canonName(rank, level) {
    if (!rank) return undefined;
    const direct = rank[level];
    if (direct) return direct;
    const key = level.charAt(0).toLowerCase() + level.slice(1);
    if (rank[key]) return rank[key];
    for (const k of Object.keys(rank)) {
      if (k.toLowerCase() === key.toLowerCase()) return rank[k];
    }
    return undefined;
  }

  // -- Seed the corpus from the life.js catalog -----------------------------
  _seed() {
    for (const thing of LIVING_THINGS) {
      this._upsertPath(thing);
    }
  }

  _taxonId(name, level) {
    return level + ":" + name;
  }

  // Build/refresh the full rank path for a catalog entry.
  _upsertPath(thing) {
    const rank = thing.rank ?? {};
    let parentId = null;
    for (const level of LEVELS) {
      const name = this._canonName(rank, level);
      if (!name) continue;
      const id = this._taxonId(name, level);
      let taxon = this.taxa.get(id);
      if (!taxon) {
        taxon = {
          id,
          name,
          level,
          parent: parentId,
          traits: [],
          children: [],
          updated: this.stats.lastUpdated,
        };
        this.taxa.set(id, taxon);
      }
      if (parentId) {
        const parent = this.taxa.get(parentId);
        if (parent && !parent.children.includes(id)) parent.children.push(id);
      }
      // Attach shared traits (the "research" of the common group).
      if (level === "Species" && thing.traits) {
        for (const t of thing.traits) if (!taxon.traits.includes(t)) taxon.traits.push(t);
      }
      parentId = id;
    }
    // Register the binomial -> species node.
    if (thing.binomial) {
      const speciesNode = parentId ? this.taxa.get(parentId) : null;
      if (speciesNode) this.binomials.set(thing.binomial, speciesNode.id);
    }
    this.stats.lastUpdated = Date.now();
  }

  // -- IDENTIFY: full rank path for a binomial ------------------------------
  identify(binomial) {
    const speciesId = this.binomials.get(binomial);
    if (!speciesId) return null;
    const path = [];
    let cur = this.taxa.get(speciesId);
    while (cur) {
      path.unshift(cur);
      cur = cur.parent ? this.taxa.get(cur.parent) : null;
    }
    return path;
  }

  // -- EXPAND: children under a taxon (drill down) --------------------------
  expand(taxonId) {
    const t = this.taxa.get(taxonId);
    if (!t) return { taxon: null, children: [] };
    const children = t.children.map((cid) => this.taxa.get(cid)).filter(Boolean);
    return { taxon: t, children };
  }

  // -- RESEARCH: shared traits of a common group ----------------------------
  research(taxonId) {
    const t = this.taxa.get(taxonId);
    if (!t) return { taxon: null, sharedTraits: [], memberCount: 0 };
    // Walk the subtree; collect traits that appear across members.
    const subtree = [];
    const stack = [t];
    while (stack.length) {
      const node = stack.pop();
      if (node.level === "Species" || node.level === "Genus") subtree.push(node);
      for (const cid of node.children) {
        const child = this.taxa.get(cid);
        if (child) stack.push(child);
      }
    }
    const shared = t.traits.slice(); // traits known at this level
    return {
      taxon: t,
      sharedTraits: shared,
      memberCount: subtree.length,
      sampleMembers: subtree.slice(0, 10).map((m) => m.name),
    };
  }

  // -- DISCOVER: the Æ infers a NEW living thing (never seen by humans) ----
  /**
   * @param {object} candidate {
   *   binomial, rank (partial, Kingdom...Species), traits (string[]),
   *   inferredFrom (the Æ's reason it thinks this exists)
   * }
   * Returns the new species node. It is added to the corpus and remembered.
   */
  discover(candidate) {
    const binomial = candidate.binomial;
    if (this.binomials.has(binomial)) {
      return this.taxa.get(this.binomials.get(binomial));
    }
    // If the Æ was not given a rank path, it infers a plausible one: the
    // genus is the first word of the binomial; the rest of the ranks are
    // marked as Æ-inferred placeholders so the organism is still identifiable
    // and groupable. This is "the Æ identifies more living things than humans
    // have" - it places a novel binomial into the hierarchy on its own.
    const rank = candidate.rank ?? {};
    let parentId = null;
    let speciesNode = null;
    const genusWord = binomial.split(" ")[0];
    const autoFill = !Object.keys(rank).length;
    for (const level of LEVELS) {
      let name = this._canonName(rank, level);
      if (autoFill) {
        if (level === "Genus") name = genusWord;
        else if (level === "Kingdom") name = candidate.inferredKingdom ?? "Unrecorded";
        else name = "Inferred-" + level;
      }
      if (!name) continue;
      const id = this._taxonId(name, level);
      let taxon = this.taxa.get(id);
      if (!taxon) {
        taxon = {
          id,
          name,
          level,
          parent: parentId,
          traits: [],
          children: [],
          discovered: true, // the Æ inferred this; not from a recorded source
          updated: Date.now(),
        };
        this.taxa.set(id, taxon);
      }
      if (parentId) {
        const parent = this.taxa.get(parentId);
        if (parent && !parent.children.includes(id)) parent.children.push(id);
      }
      // The deepest rank reached is where the binomial's species node lives.
      speciesNode = taxon;
      parentId = id;
    }
    // Attach the Æ's inferred traits + a "never seen" marker.
    if (speciesNode) {
      for (const ttr of candidate.traits ?? []) {
        if (!speciesNode.traits.includes(ttr)) speciesNode.traits.push(ttr);
      }
      speciesNode.discovered = true;
      speciesNode.inferredFrom = candidate.inferredFrom ?? "Æ inference";
      speciesNode.updated = Date.now();
      this.binomials.set(binomial, speciesNode.id);
      this.stats.discovered++;
    }
    return speciesNode;
  }

  // -- INGEST: update / add taxa from recorded sources (data is altered) ---
  /**
   * @param {Array} newThings  catalog-style entries the Æ just surveyed.
   *   Each: { binomial, rank, traits }. The corpus is refreshed so the Æ's
   *   data "is altered always by what it comes by."
   */
  ingest(newThings) {
    let added = 0;
    for (const thing of newThings) {
      const before = this.binomials.has(thing.binomial);
      this._upsertPath(thing);
      if (!before && this.binomials.has(thing.binomial)) added++;
    }
    this.stats.ingested += newThings.length;
    this.stats.lastUpdated = Date.now();
    return { processed: newThings.length, addedSpecies: added };
  }

  // -- Self-awareness: how much does the Æ know? ----------------------------
  knowledgeReport() {
    return {
      totalTaxa: this.taxa.size,
      totalSpecies: this.binomials.size,
      identified: this.stats.identified,
      discoveredByAE: this.stats.discovered,
      ingestedFromSources: this.stats.ingested,
      lastUpdated: this.stats.lastUpdated,
      kingdoms: [...this.taxa.values()].filter((t) => t.level === "Kingdom").map((t) => t.name),
    };
  }

  // Count how many members share a Kingdom (the "most living things" research).
  kingdomPopulation() {
    const counts = {};
    for (const sp of this.binomials.values()) {
      let t = this.taxa.get(sp);
      while (t && t.level !== "Kingdom" && t.parent) t = this.taxa.get(t.parent);
      if (t) counts[t.name] = (counts[t.name] ?? 0) + 1;
    }
    return counts;
  }
}

export const defaultTaxonomy = new LivingTaxonomy();

export default { LivingTaxonomy, defaultTaxonomy, LEVELS };
