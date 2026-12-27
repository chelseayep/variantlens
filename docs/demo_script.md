# Demo Video: Click-Through Guide and Voice-Over Script

Target length: **4:00**. The voice-over is about 450 words: roughly 3:15 of speech at a relaxed 140 words per minute, which leaves about 45 seconds for pauses while you click.

The story: **TP53** shows the core features on a protein everyone knows (heatmap, zoom, 3D, evidence, filters, model comparison, save and share). **OPTN** then shows the real use case, triaging a variant of uncertain significance with a custom track and a second model.

---

## Before you record

1. **Raise the ClinVar cap for TP53.** TP53 has about 4,070 ClinVar records and the server stops at 3,000 by default, so some hotspot records could be missing. Add `CLINVAR_MAX: 5000` under `server:` → `environment:` in `docker-compose.yaml`, then run:

   ```bash
   docker compose up -d server
   # only if TP53 was already loaded with the old cap:
   docker compose exec mongo mongosh variant_explorer --eval 'db.variantsets.deleteOne({accession: "P04637"})'
   ```

2. **Pre-warm both proteins.** Open `http://localhost:5173/protein/P04637` and `http://localhost:5173/protein/Q96CV9` once and wait until everything has loaded. The first ClinVar fetch for TP53 is paced for NCBI's rate limit and takes a while; after that both load instantly from the cache.
3. **Note the ESM-2 scores you will mention.** Click R175H on TP53, and H486R and E478G on OPTN, and check that they look the way the script says (red, damaging end of the scale). Adjust the wording if not.
4. **Start clean.** In the Save menu, delete any old saved views. On OPTN, delete any existing custom tracks.
5. **Copy the custom-track text** (in the OPTN section below) to your clipboard so you can paste it rather than type it.
6. **Browser setup:** a full-screen window at about 1440 × 900, browser zoom at 100% or 90%, bookmarks bar hidden, and the mouse cursor made larger if your recorder supports it.
7. **Record each segment separately** and join them afterwards. It is much easier than doing four minutes in one take.


P04637
---

## Shot list

Times are cumulative. **Action** is what to do on screen; **Say** is the voice-over for that segment.

### 1. Landing page (0:00–0:20)

**Action**
- Start on `http://localhost:5173/`.
- Slowly scroll down past "What you can use it for" and "Where the data comes from", then back up to the search box.

**Say**
> Genetic testing often returns variants of uncertain significance: changes no one can yet call harmful or benign. Resolving one means checking five or more databases by hand. VariantLens brings that evidence together, and scores every possible mutation in a protein live, using a protein language model.

### 2. Search TP53 (0:20–0:40)

**Action**
- Type `P04637` in the search box and press Enter.
- Point at the protein bar: the gene name, the **ESM-2** flag, the **cached** flag and the known-variant count.

**Say**
> Let's start with TP53, the most frequently mutated gene in cancer. I search by its UniProt accession. Our Express server fetches the sequence from UniProt, runs it through our ESM-2 inference service, and pulls ClinVar, gnomAD and AlphaFold data in parallel. Results are cached in MongoDB, so a repeat visit is instant.

### 3. Heatmap and tracks (0:40–1:05)

**Action**
- Hover over a few heatmap cells so the tooltips show.
- Move the cursor down the tracks one by one: pLDDT, Features, ClinVar, gnomAD AF, Mean score.

**Say**
> This heatmap is the mutational landscape: every residue across, all twenty amino acids down. Red means ESM-2 predicts the change won't be tolerated; blue means it's accepted. Above it, tracks on the same axis show AlphaFold's confidence, UniProt domains, ClinVar variants and gnomAD population frequencies.

### 4. Zoom into the DNA-binding domain (1:05–1:30)

**Action**
- In the sequence navigator, drag the window's edges so it covers roughly residues **100 to 290** (the readout under the navigator shows the range).
- Scroll down a little so the 3D structure is visible as it re-frames.

**Say**
> Notice the pattern. The middle of the protein is intolerant, while the ends accept almost anything. Those ends are disordered, and the pLDDT track agrees. I'll zoom into the DNA-binding domain with the navigator, and the heatmap, tracks and 3D structure all follow.

### 5. Select R175H (1:30–1:55)

**Action**
- In the heatmap, click the cell in column **R175**, row **H**. (Hover first: the tooltip should read `R175H`.)
- Show the Evidence panel, then the highlighted residue in the 3D view.
- Click a different residue in the 3D view and show that the heatmap column jumps to it. Then click the R175H cell again.

**Say**
> Let's pick R175H, a well-known cancer hotspot. The evidence panel shows its ESM-2 score and percentile, every ClinVar record with links back to NCBI, and gnomAD frequency. The structure highlights it in the folded core. Clicking a residue in 3D works the other way, too.

### 6. Colour the structure (1:55–2:15)

**Action**
- Open **Colour by** above the structure and choose **Fraction likely damaging**.
- Then choose **pLDDT (model confidence)**.
- Then go back to **Mean of 19 substitutions**.

**Say**
> The structure is coloured by how intolerant each residue is. I can switch to the share of substitutions predicted damaging, or to AlphaFold's own confidence, which shows how reliable the structural context is.

### 7. Filters (2:15–2:40)

**Action**
- Scroll to **Filters**.
- Click the **Likely damaging** chip under Predicted score.
- Under ClinVar classification, untick everything except **Pathogenic / likely pathogenic**.
- Under Minimum ClinVar review, click the **second star**.
- Point at the badge ("N of M substitutions"), then scroll up so the dimmed heatmap is visible.

**Say**
> Filters apply to every view at once. I'll keep substitutions ESM-2 calls likely damaging, that ClinVar classifies as pathogenic, with at least two review stars. The badge shows how many pass, and everything else dims, so the hotspots stand out.

### 8. ESM-2 vs AlphaMissense (2:40–3:00)

**Action**
- Scroll to **ESM-2 vs AlphaMissense**.
- Point at the Spearman ρ and the disagreement count.
- Hover a dot in one of the shaded corners, then click it.

**Say**
> Here ESM-2 is plotted against DeepMind's AlphaMissense. The shaded corners are where the two models disagree: exactly the variants worth a second look. Clicking any dot selects it everywhere.

### 9. Share and save (3:00–3:15)

**Action**
- Click **Share** and point at the chips listing what the link contains, then click **Copy**.
- Click **Save**, type `TP53 hotspots`, and click **Save**.

**Say**
> This exact view, with its protein, selection, zoom and filters, is encoded in the URL. I can copy it for a colleague, or save it in the browser.

### 10. OPTN: triaging a VUS (3:15–3:48)

**Action**
- In the explorer's search box, type `Q96CV9` and press Enter.
- Scroll to **Your residues** and click **+ Add custom track**.
- Name it `Patient variants` and paste this into the text box:

  ```
  E478G, ClinVar pathogenic
  H486R, patient VUS
  474-479, UBAN motif
  Q486R
  900
  ```

- Point at the validation: **3 valid**, **2 lines skipped**, with "position 486 is H, not Q" and "position 900 is outside 1–577".
- Click **Add track (3 items)**. Point at the outlines on the heatmap and the painted residues in 3D.
- Click the **H486R** mark on the new track. Show the Evidence panel (ClinVar: Uncertain significance).
- Click **AlphaMissense** on the scorer toggle.

**Say**
> Now OPTN, a gene linked to ALS and glaucoma. I'll upload a patient's variants. Each line is checked against the sequence, so typos are caught before anything is drawn. H486R is a variant of uncertain significance in ClinVar. But it sits in the ubiquitin-binding region, next to E478G, which is pathogenic, and AlphaMissense scores it likely pathogenic. That's the evidence that helps triage a VUS.

### 11. Restore and close (3:48–4:00)

**Action**
- Click **Save** and click the saved **TP53 hotspots** view. It reopens with the same zoom, selection and filters.

**Say**
> And my saved TP53 view reopens exactly as I left it. VariantLens: live predictions, clinical evidence and structure, in one place.

---

## Voice-over only

The same script without the directions, for reading aloud or recording separately.

> Genetic testing often returns variants of uncertain significance: changes no one can yet call harmful or benign. Resolving one means checking five or more databases by hand. VariantLens brings that evidence together, and scores every possible mutation in a protein live, using a protein language model.
>
> Let's start with TP53, the most frequently mutated gene in cancer. I search by its UniProt accession. Our Express server fetches the sequence from UniProt, runs it through our ESM-2 inference service, and pulls ClinVar, gnomAD and AlphaFold data in parallel. Results are cached in MongoDB, so a repeat visit is instant.
>
> This heatmap is the mutational landscape: every residue across, all twenty amino acids down. Red means ESM-2 predicts the change won't be tolerated; blue means it's accepted. Above it, tracks on the same axis show AlphaFold's confidence, UniProt domains, ClinVar variants and gnomAD population frequencies.
>
> Notice the pattern. The middle of the protein is intolerant, while the ends accept almost anything. Those ends are disordered, and the pLDDT track agrees. I'll zoom into the DNA-binding domain with the navigator, and the heatmap, tracks and 3D structure all follow.
>
> Let's pick R175H, a well-known cancer hotspot. The evidence panel shows its ESM-2 score and percentile, every ClinVar record with links back to NCBI, and gnomAD frequency. The structure highlights it in the folded core. Clicking another residue in 3D structure highlights it in the , too.
>
> The structure is coloured by how intolerant each residue is. I can switch to the share of substitutions predicted damaging, or to AlphaFold's own confidence, which shows how reliable the structural context is.
>
> Filters apply to every view at once. I'll keep substitutions ESM-2 calls likely damaging, that ClinVar classifies as pathogenic, with at least two review stars. The badge shows how many pass, and everything else dims, so the hotspots stand out.
>
> Here ESM-2 is plotted against DeepMind's AlphaMissense. The shaded corners are where the two models disagree: exactly the variants worth a second look. Clicking any dot selects it everywhere.
>
> This exact view, with its protein, selection, zoom and filters, is encoded in the URL. I can copy it for a colleague, or save it in the browser.
>
> Now OPTN, a gene linked to ALS and glaucoma. I'll upload a patient's variants. Each line is checked against the sequence, so typos are caught before anything is drawn. H486R is a variant of uncertain significance in ClinVar. But it sits in the ubiquitin-binding region, next to E478G, which is pathogenic, and AlphaMissense scores it likely pathogenic. That's the evidence that helps triage a VUS.
>
> And my saved TP53 view reopens exactly as I left it. VariantLens: live predictions, clinical evidence and structure, in one place.

---

## Facts behind the script

Checked against the captured fixtures and live APIs, so the narration is accurate:

| Claim | Source |
|---|---|
| TP53: 393 aa, mean pLDDT 75, about 4,070 ClinVar records | AlphaFold DB, NCBI esearch |
| OPTN: 577 aa; residue 478 is E and 486 is H | UniProt `Q96CV9` |
| OPTN E478G is **Pathogenic** (criteria provided, single submitter) | ClinVar fixture |
| OPTN H486R is **Uncertain significance** (multiple submitters, no conflicts) | ClinVar fixture |
| AlphaMissense: E478G = 0.97, H486R = 0.83 (both likely pathogenic) | AlphaMissense fixture |
| UBAN motif at residues 474–479; pLDDT about 97 across 470–500 | UniProt features, AlphaFold confidence |

## If you have spare time

These features are not in the four-minute cut. Swap one in if a segment runs short:

- **Deep link in a fresh tab:** paste the copied TP53 link into a new tab to show it restores the view.
- **Scorer fallback:** the AlphaMissense button is disabled for proteins it doesn't cover.
- **About page:** each data source explained, with how to read it and references.
- **Navigator gestures:** Ctrl/⌘ + scroll to zoom, arrow keys to pan, **Show all** to reset.
- **R545Q on OPTN:** ClinVar calls it conflicting, while AlphaMissense scores it 0.06 (likely benign), another example of a second model adding evidence.
