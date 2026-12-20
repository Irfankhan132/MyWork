# Movie Knowledge Graph: Construction, Validation, and SPARQL Analysis

A Python workflow for integrating movie CSV data into a validated RDF knowledge graph.

This project combines data profiling, cleaning, identifier reconciliation, RDF schema design, and systematic validation. Its central objective is to verify that the generated graph faithfully preserves the information selected from the prepared source data.

The current implementation contains **174,867 RDF triples**, representing **1,000 movies**, their connected entities and roles, and selected user ratings.

> **Status:** RDF construction, validation, GraphDB import, and a collection of 16 SPARQL queries are completed for the selected scope. Query results have been exported as CSV files. All 16 queries now have documented evaluation checks: **16 passed, 0 partial passes, 0 failed, and 0 pending**. The evaluation notebook was rerun successfully after restarting the kernel. Natural-language question answering remains future work.

## Table of Contents

- [Research Motivation](#research-motivation)
- [Research Questions](#research-questions)
- [Current Results](#current-results)
- [Dataset](#dataset)
- [Methodology](#methodology)
- [Knowledge Graph Model](#knowledge-graph-model)
- [Validation and Verification](#validation-and-verification)
- [Technical Finding: Decimal Serialization](#technical-finding-decimal-serialization)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Generated Outputs](#generated-outputs)
- [GraphDB and SPARQL Queries](#graphdb-and-sparql-queries)
- [SPARQL Result Evaluation](#sparql-result-evaluation)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Future Research Directions](#future-research-directions)
- [Project Report](#project-report)
- [Author](#author)
- [Data Attribution and Licensing](#data-attribution-and-licensing)

## Research Motivation

Converting CSV files into syntactically valid RDF does not establish that the resulting knowledge graph is complete or correct.

A graph may satisfy structural requirements while omitting source relationships, assigning values to incorrect entities, or connecting records through inconsistent identifiers.

This project investigates these challenges through two complementary approaches:

1. **Structural validation:** checking explicit constraints on cardinalities, datatypes, required properties, and relationship targets.
2. **Mapping verification:** comparing the generated RDF with the prepared source tables to identify missing or unexpected information.

The project distinguishes:

- **Conversion fidelity:** whether the selected, prepared information is preserved in RDF.
- **Source completeness:** whether the original files supply the required information.
- **Factual accuracy:** whether supplied statements correctly describe the real world.

The implemented checks support conversion fidelity within the defined scope. They do not independently establish the completeness or factual accuracy of the original dataset.

## Research Questions

1. How can information from multiple movie CSV files be integrated into a consistent RDF knowledge graph?
2. How can missing information and conflicting identifiers be handled without introducing unsupported facts?
3. How can the conversion be checked against the selected, prepared source data?
4. How can the resulting graph support structured retrieval and future natural-language question answering?

The current implementation addresses data preparation, graph construction, validation, and structured retrieval through SPARQL. Natural-language question answering remains a planned extension.

## Current Results

| Component | Count |
|---|---:|
| Selected movies | 1,000 |
| People | 19,055 |
| Acting roles | 12,450 |
| Crew roles | 9,846 |
| Genres | 20 |
| Production companies | 1,199 |
| Production countries | 63 |
| Spoken languages | 51 |
| Keywords | 2,139 |
| Imported ratings | 2,463 |
| Contributing users | 570 |
| Movies with imported ratings | 202 |
| **Total RDF triples, including schema** | **174,867** |

The working dataset was selected from **45,433 prepared movie records** using a fixed random seed of `42`.

Connected entities and roles were included for the selected movies. Ratings were included only when they connected through accepted identifier mappings.

## Dataset

The project uses [The Movies Dataset on Kaggle](https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset).

| File | Purpose |
|---|---|
| `movies_metadata.csv` | Movie properties, genres, companies, countries, and languages |
| `credits.csv` | People, acting roles, and crew roles |
| `keywords.csv` | Keywords and movie–keyword relationships |
| `links.csv` | MovieLens-to-TMDB mappings and IMDb consistency checks |
| `ratings_small.csv` | User ratings within the selected scope |

The current workflow does not use `ratings.csv` or `links_small.csv`.

Download the source CSV files separately and place them in the `dataset/` directory.

## Methodology

### 1. Data Profiling

The source files were inspected for:

- File structure and required columns.
- Missing and malformed identifiers.
- Exact duplicates and conflicting records.
- Date and numeric-field validity.
- Nested collections stored as text.
- Referential integrity.
- Missing labels and role descriptions.

### 2. Cleaning and Preparation

The preparation workflow applies:

- Whitespace trimming.
- Numeric identifier normalization.
- Exact duplicate removal.
- Explicit handling of conflicting records.
- Date and numeric-value checks.
- Controlled title fallback from supplied original titles.
- Extraction of nested data using `ast.literal_eval`.
- Separation into entity, label, relationship, and role tables.

Cleaning decisions preserve uncertainty:

- Missing facts are not invented.
- Entities with usable identifiers remain even when labels are missing.
- Acting roles remain even when character descriptions are unavailable.
- Multiple supplied person names are retained under their source identifier.
- Unresolved identifier mappings are preserved for review.

### 3. Identifier Reconciliation

Movie metadata and ratings use different identifier systems:

- Movie resources use **TMDB identifiers**.
- Ratings reference **MovieLens identifiers**.
- `links.csv` connects these systems.

IMDb identifiers were compared across the links and metadata sources to assess mapping consistency.

For the selected scope:

| Mapping result | Count |
|---|---:|
| Mapping rows with agreeing IMDb identifiers | 998 |
| Mapping rows held for review | 3 |
| Selected movies with accepted mappings | 998 |
| Selected movies without accepted mappings | 2 |

Agreement between sources supports consistency. It is not treated as independent proof that an identifier is correct.

### 4. RDF Construction

RDFLib is used to:

- Define the RDF/RDFS schema.
- Create stable resource identifiers.
- Add entity types and supplied labels.
- Represent movie properties using appropriate literal datatypes.
- Connect movies to shared entities.
- Represent movie-specific acting and crew roles.
- Represent individual user ratings.
- Export the graph in Turtle format.

The conversion was first checked using a single movie, then refactored into reusable functions and applied to the 1,000-movie selection.

### 5. Validation and Export

The workflow checks:

1. Structural conformance using SHACL.
2. Agreement between prepared tables and RDF contents.
3. Preservation of the graph during Turtle export and reload.

## Knowledge Graph Model

### Namespaces

| Prefix | Namespace |
|---|---|
| `ex:` | `https://example.org/moviekg/ontology/` |
| `data:` | `https://example.org/moviekg/resource/` |

These project namespaces are not currently published linked-data endpoints.

### Main Classes

| Class | Purpose |
|---|---|
| `Movie` | Movie identified by its source TMDB identifier |
| `Person` | Person appearing in the credits data |
| `Genre` | Movie genre |
| `Company` | Production company |
| `Country` | Production country |
| `Language` | Spoken language |
| `Keyword` | Movie keyword |
| `Role` | Common superclass for acting and crew roles |
| `ActingRole` | Movie-specific acting participation |
| `CrewRole` | Movie-specific crew participation |
| `User` | Contributor scoped to the smaller ratings source |
| `Rating` | Individual rating record |

### Relationship Design

| Subject | Property | Object |
|---|---|---|
| Movie | `hasGenre` | Genre |
| Movie | `producedBy` | Company |
| Movie | `productionCountry` | Country |
| Movie | `spokenLanguage` | Language |
| Movie | `hasKeyword` | Keyword |
| ActingRole / CrewRole | `inMovie` | Movie |
| ActingRole / CrewRole | `heldBy` | Person |
| Rating | `ratedMovie` | Movie |
| Rating | `ratedBy` | User |

### Why Roles Are Separate Resources

A person's participation depends on the movie and the role they perform.

An `ActingRole` connects one person to one movie and optionally records a character description.

A `CrewRole` connects one person to one movie and records a department and job.

This preserves contextual information without attaching movie-specific descriptions directly to the person.

### Why Ratings Are Separate Resources

Each rating records:

- The rated movie.
- The contributing user.
- The decimal score.
- The original Unix timestamp.

This preserves individual observations and supports the implemented SPARQL rating statistics and rankings.

User identifiers are scoped to `ratings_small.csv`. Identical user numbers in different ratings files are not assumed to represent the same person.

### Stable Resource Identifiers

Entities use normalized source identifiers where available.

Acting roles, crew roles, and rating records use deterministic SHA-256 identifiers derived from consistently encoded record contents.

This supports repeatable resource creation for unchanged prepared records. Changing a value included in an identifier's hash produces a different resource identifier.

## Validation and Verification

### SHACL Constraints

The implemented shapes check:

- Exactly one nonblank movie title.
- Exactly one Boolean source-review flag per movie.
- Correct datatypes for supplied dates and runtimes.
- Positive runtime values when included.
- Expected classes for linked movie entities.
- Exactly one movie and person per acting or crew role.
- Required crew department and job values.
- Exactly one movie, user, score, and timestamp per rating.
- Rating values on the allowed half-star scale from `0.5` to `5.0`.
- Nonnegative integer Unix timestamps.

Validation is performed without adding inferred statements.

### Source-to-RDF Comparisons

| Check | Verification | Result |
|---|---|---|
| Movie coverage | Exact selected movie identifiers | Passed |
| Movie properties | Mapped values and intended omissions | Passed |
| Movie relationships | Exact movie–entity pairs for all five relationship types | Passed |
| Acting roles | Movie, person, and character contents | Passed |
| Crew roles | Movie, person, department, and job contents | Passed |
| Connected entities | Expected identifiers, types, and supplied labels | Passed |
| Ratings | User, movie, score, and timestamp contents | Passed |
| SHACL | Conformance to implemented structural rules | Passed |
| Turtle round trip | Graph equivalence after saving and reloading | Passed |

Comparisons check both:

- **Missing information:** expected from the prepared data but absent from RDF.
- **Unexpected information:** present in RDF but absent from the expected mapping.

All reported checks apply to the current selected scope.

## Technical Finding: Decimal Serialization

Round-trip verification identified a lexical-form difference in decimal ratings.

For example:

```turtle
"2"^^<http://www.w3.org/2001/XMLSchema#decimal>
```

was reloaded as:

```turtle
"2.0"^^<http://www.w3.org/2001/XMLSchema#decimal>
```

These represent the same numeric value but differ as RDF terms during exact graph comparison.

The correction standardized rating literals to one decimal place and updated the SHACL allowed-score list to use the same representation.

After correction:

- SHACL validation passed.
- Exact graph comparison passed.
- The final graph retained **174,867 triples**.

This demonstrates why equal triple counts alone are insufficient to verify an export.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Preparation, conversion, and verification |
| pandas | Profiling, joins, cleaning, and comparison reports |
| RDFLib | RDF construction and Turtle serialization |
| pySHACL | Structural validation |
| Jupyter notebooks | Incremental implementation and inspection |
| GraphDB | Persistent RDF storage and query execution |
| SPARQL 1.1 | Retrieval, joins, aggregation, filtering, and UNION |
| VS Code | Development environment |
| `ast.literal_eval` | Nested literal parsing |
| `hashlib` and `json` | Deterministic identifiers |
| `decimal` | Exact decimal processing |

Query definitions are saved as `.rq` files, with exported CSV results in `queries/Results/`.

## Project Structure

The current implementation follows a notebook-based workflow:

```text
KG_Constructions/
├── README.md
├── 01_data_inspection.ipynb
├── 02_sparql_evaluation.ipynb
├── evaluation/
│   ├── sparql_evaluation_summary.csv
│   └── Per-query comparison CSV reports
├── dataset/
│   └── Downloaded source CSV files
├── queries/
│   ├── 01_count_resources_by_class.rq
│   ├── 02_list_movies.rq
│   ├── ... (queries 03–15)
│   ├── 16_comedy_and_drama_movies.rq
│   ├── findClasses.rq
│   ├── findProperties.rq
│   └── Results/
│       └── query-result_1.csv ... query-result_16.csv
└── rdf/
    ├── movie_schema.ttl
    ├── sample_movie.ttl
    ├── movie_shapes.ttl
    ├── movies_1000.ttl
    ├── movies_1000_with_ratings.ttl
    ├── movies_with_ratings_shapes.ttl
    ├── movies_with_ratings_validation_report.ttl
    ├── movies_with_ratings_validation_report.txt
    └── Selection, mapping-review, and verification CSV files
```

The first notebook contains preparation, conversion, and validation. The second notebook evaluates the saved SPARQL exports. Refactoring into separate pipeline modules is planned.

## Getting Started

### Requirements

The development notebook was executed using **Python 3.12.1**.

Required packages:

- `pandas`
- `rdflib`
- `pyshacl`
- `jupyter`
- `ipykernel`

### Installation

Run the following commands in PowerShell from the project directory:

```powershell
py -3.12 -m venv .venv # Create a project-specific Python environment.
.\.venv\Scripts\python.exe -m pip install pandas rdflib pyshacl jupyter ipykernel # Install the required packages.
```

Package versions have not yet been pinned. A versioned dependency file is a planned reproducibility improvement.

### Execution

1. Download the required source CSV files.
2. Place them in `dataset/`.
3. Open `01_data_inspection.ipynb` in VS Code or Jupyter.
4. Select the Python interpreter from `.venv`.
5. Adjust the dataset and output paths for your checkout.
6. Execute the preparation, conversion, and validation cells in order.
7. Review the generated comparison and SHACL reports.

The notebook was developed with local Windows paths. These must be adjusted when running the project in another location or operating system.

## Generated Outputs

### Main Graph

**`rdf/movies_1000_with_ratings.ttl`**

This file contains:

- Selected movies and their mapped properties.
- Connected entities and supplied labels.
- Acting and crew roles.
- Selected user ratings and users.
- Movie and rating schema statements.

### Supporting Files

| File | Purpose |
|---|---|
| `movies_with_ratings_shapes.ttl` | Extended SHACL rules |
| `movies_with_ratings_validation_report.ttl` | Machine-readable structural validation report |
| `movies_with_ratings_validation_report.txt` | Readable structural validation report |
| `movies_1000_selection.csv` | Selected movie identifiers and titles |
| `movies_1000_relationship_checks.csv` | Movie relationship comparisons |
| `movies_1000_role_checks.csv` | Acting and crew role comparisons |
| `movies_1000_property_checks.csv` | Movie-property comparisons |
| `movies_1000_entity_checks.csv` | Entity and label comparisons |
| `movies_1000_link_review.csv` | Cross-source identifier comparison |
| `movies_1000_links_accepted.csv` | Accepted selected mappings |
| `movies_1000_links_held_for_review.csv` | Unresolved selected mappings |
| `movies_1000_ratings_prepared.csv` | Ratings prepared for RDF conversion |

SHACL shapes, validation reports, and earlier exports are separate from the final domain-data export.

## GraphDB and SPARQL Queries

### Repository and Import

The final graph was imported into the local GraphDB repository `movies-kg`. Import `rdf/movies_1000_with_ratings.ttl` as Turtle into the default graph. This file already contains the movie and rating schema statements.

SHACL shapes, validation reports, and intermediate graph exports are separate artifacts and are not required for these domain-data queries.

The repository returned **174,867 explicit triples**, matching the exported graph count. All 11 queried instance-class totals matched the prepared graph, including **1,000 movies**, **19,055 people**, **2,463 ratings**, and **570 users**.

A query including inferred statements returned **197,268 triples**. The saved analytical queries use GraphDB's explicit-statements dataset to make the retrieval scope clear:

```sparql
FROM <http://www.ontotext.com/explicit> # Restrict the query to explicit statements in GraphDB.
```

This dataset IRI is GraphDB-specific. When using another RDF store, adapt the dataset clause to that store's configuration. Matching triple and class counts are import sanity checks; exact Turtle round-trip verification was performed separately in Python.

### Query Collection

Open a saved query from [queries/](queries/), paste its contents into the GraphDB SPARQL editor with `movies-kg` selected, and run it.

| Query | Question or purpose | Main techniques |
|---|---|---|
| [01](queries/01_count_resources_by_class.rq) | Resource counts by class | Aggregation and DISTINCT |
| [02](queries/02_list_movies.rq) | Movie titles, release dates, and runtimes | OPTIONAL and ordering |
| [03](queries/03_movies_by_genre.rq) | Movie counts per genre | Joins and GROUP BY |
| [04](queries/04_movie_cast_and_characters.rq) | Movie cast and character names | Role joins and OPTIONAL |
| [05](queries/05_movie_directors.rq) | Movie directors | Job matching and role joins |
| [06](queries/06_actors_by_movie_count.rq) | Actors ranked by distinct movie count | COUNT DISTINCT |
| [07](queries/07_movies_with_shared_actors.rq) | Movie pairs sharing actors | Self-joins, FILTER, and HAVING |
| [08](queries/08_production_companies_by_movie_count.rq) | Companies ranked by movie count | Aggregation |
| [09](queries/09_movies_by_country_and_language.rq) | Country–language co-occurrence in movies | Joins and OPTIONAL |
| [10](queries/10_search_movies_by_keyword.rq) | Movies matching keyword text | VALUES, CONTAINS, and LCASE |
| [11](queries/11_movie_rating_statistics.rq) | Average ratings and rating counts | AVG and COUNT |
| [12](queries/12_top_rated_movies.rq) | Top average ratings with at least 10 ratings | HAVING and ranking |
| [13](queries/13_movies_without_ratings.rq) | Movies without recorded ratings | FILTER NOT EXISTS |
| [14](queries/14_actors_who_directed_same_movie.rq) | People who acted in and directed the same movie | Shared-variable joins |
| [15](queries/15_movie_actors_or_directors.rq) | Acting or directing participation | UNION and BIND |
| [16](queries/16_comedy_and_drama_movies.rq) | Movies belonging to both Comedy and Drama | Intersection through conjunctive patterns |

The supporting queries [findClasses.rq](queries/findClasses.rq) and [findProperties.rq](queries/findProperties.rq) discover vocabulary used in an unfamiliar graph.

### Saved Results and Interpretation

CSV exports for all 16 queries are stored in [queries/Results/](queries/Results/), named `query-result_1.csv` through `query-result_16.csv`. Query 5 currently uses `LIMIT 70`; the other saved queries retain their own filters and limits.

Interpret the results within the selected scope:

- Rating statistics use the **2,463 imported ratings** covering **202 selected movies**.
- Movie and actor rankings describe the selected graph, not complete careers or production histories.
- Shared cast indicates recorded participation in both movies; it is not a measured recommendation score.
- Country–language combinations indicate co-occurrence within a movie, not a country-specific language contribution.
- Query 12 uses a chosen threshold of 10 ratings; this does not establish statistical reliability.
- Query 16 requires both Comedy and Drama through matching patterns; SPARQL has no `INTERSECT` keyword.
- Saved CSV files reflect the query's filters, ordering, and any `LIMIT`; they are not necessarily full graph exports.

The exported results are evaluated in the separate notebook described below. Successful execution alone is not treated as evidence of answer correctness.

## SPARQL Result Evaluation

The [evaluation notebook](02_sparql_evaluation.ipynb) compares GraphDB CSV exports with reconstructed expectations. All 16 queries have documented checks: **16 passed, 0 partial passes, 0 failed, and 0 pending**. Restarting the kernel and running all cells reproduced these totals.

“Passed” refers to the stated scope for that query, not verification of every possible property of its output. Query 1 checks import consistency against the local Turtle file using direct RDFLib triple iteration without inference. The other checks reconstruct expectations from source CSVs and saved preparation artifacts, including the selected movie IDs/titles and prepared ratings. These checks assess agreement with those references, not independent real-world factual accuracy.

### Evaluation Results

| Query | Status | Compared groups or rows | Verified scope and exclusions | Report |
|---|---|---:|---|---|
| 01 | Passed | 11 | Class URIs, explicit instance counts, and order against the local Turtle file; import consistency | [CSV](evaluation/01_class_count_comparison.csv) |
| 02 | Passed | 20 | Movie URIs, saved selection titles, source release dates, numeric runtimes and missing values, first-20 selection, and order | [CSV](evaluation/02_movie_list_comparison.csv) |
| 03 | Passed | 20 | Genre URIs, labels, and distinct movie counts; exact group coverage | [CSV](evaluation/03_genre_count_comparison.csv) |
| 04 | Passed | 50 | Movie and actor URIs, saved titles, source actor names, character values, multiplicity, first-50 selection, and order | [CSV](evaluation/04_cast_ranking_comparison.csv) |
| 05 | Passed | 70 | Movie and director URIs, saved titles, source director names, multiplicity, first-70 selection, and order | [CSV](evaluation/05_director_ranking_comparison.csv) |
| 06 | Passed | 20 | Actor URIs, names, distinct movie counts, top-20 selection, and order | [CSV](evaluation/06_actor_ranking_comparison.csv) |
| 07 | Passed | 20 | Movie URI pairs, distinct shared-actor counts, top-20 selection, and order; titles unchecked | [CSV](evaluation/07_shared_actor_ranking_comparison.csv) |
| 08 | Passed | 20 | Company URIs, names, distinct movie counts, top-20 selection, and order | [CSV](evaluation/08_company_ranking_comparison.csv) |
| 09 | Passed | 20 | Country–language URI pairs, distinct movie counts, top-20 selection, and order; labels unchecked | [CSV](evaluation/09_country_language_ranking_comparison.csv) |
| 10 | Passed | 36 | Movie and keyword URIs, saved titles, keyword names, case-insensitive substring filtering, LIMIT 50 selection, and order | [CSV](evaluation/10_keyword_search_comparison.csv) |
| 11 | Passed | 202 | Rated-movie URI coverage, exact rating counts, and average scores within absolute tolerance 1e-12; titles and order unchecked | [CSV](evaluation/11_rating_statistics_comparison.csv) |
| 12 | Passed | 20 | Top-20 movie URI selection and order, exact counts, and averages within absolute tolerance 1e-12; titles unchecked | [CSV](evaluation/12_top_rated_movies_comparison.csv) |
| 13 | Passed | 798 | Exact movie URI set for movies without imported ratings; titles and order unchecked | [CSV](evaluation/13_movies_without_ratings_comparison.csv) |
| 14 | Passed | 100 | Exact movie–person URI pair set for acting and directing the same movie; titles, names, and order unchecked | [CSV](evaluation/14_actor_director_pairs_comparison.csv) |
| 15 | Passed | 50 | Movie and person URIs, saved titles, source names, participation types, first-50 selection, and order for UNION | [CSV](evaluation/15_union_participation_comparison.csv) |
| 16 | Passed | 94 | Exact movie URI set for Comedy-and-Drama intersection; titles and order unchecked | [CSV](evaluation/16_genre_intersection_comparison.csv) |

The [evaluation summary](evaluation/sparql_evaluation_summary.csv) records each query's status, scope, number of compared groups, comparison rule, and report filename. Detailed reports are saved in [evaluation/](evaluation/).

### Comparison Methods

- Exact outer comparisons detect missing and unexpected genre or class groups.
- Exact URI sets check unrated movies, actor/director pairs, and genre intersection membership.
- Position-by-position comparisons check the evaluated rankings and result limits.
- Distinct source relationships prevent repeated credits from inflating distinct-actor or movie counts.
- Rating counts are compared exactly; decimal averages use an absolute tolerance of `1e-12`.
- Queries 4 and 5 reconstruct distinct role identities and join all preserved person names to saved movie titles. Comparisons retain projected row multiplicity and check the ordered first 50 and first 70 rows, respectively. Query 4 reconstructs the acting-role URI used as an unprojected sorting key.

For example, Query 11 matched all **2,463 ratings across 202 movies**, Query 13 matched **798 movies without imported ratings**, and Query 16 matched **94 movies in both Comedy and Drama**. Query 10 returned **36** matching rows despite a limit of 50.

### Reproducing the Evaluation

1. Run the construction workflow and retain its selection, prepared ratings, and final Turtle export.
2. Import the final Turtle file into GraphDB and execute the saved queries using explicit statements.
3. Export every query result as CSV into `queries/Results/`, using `query-result_1.csv` through `query-result_16.csv`. Preserve export order and match each export to the saved query version.
4. Open `02_sparql_evaluation.ipynb` and select the project's `.venv` kernel.
5. Set `project_folder` to the checkout location. The development path was `D:\numan\MyWork\KG_Constructions`.
6. Keep the Query 4 comparison after Query 5, whose parsing helpers and reconstructed labels it reuses. Keep the final summary cell after all comparison cells, then restart the kernel and run all cells in order.
7. Review assertions, per-query reports, and the final summary; save the executed notebook.

### Evaluation Scope and Further Work

All 16 queries passed their documented checks. Queries 4 and 5 now include projected fields, role-derived multiplicity, limited-result selection, and ordering. The source reconstruction follows the supplied normalization rules; Query 4 also depends on the exact JSON encoding and types used to generate acting-role identifiers. Selected field and ordering exclusions for other queries are listed explicitly above and remain opportunities for broader coverage. Query 1's count agreement does not prove complete graph equivalence or source-to-RDF fidelity.

## Limitations

- The graph represents a selection of 1,000 movies.
- Imported ratings cover 202 selected movies.
- Missing source labels and descriptions have not been externally enriched.
- Conflicting mappings are retained for review rather than automatically repaired.
- Source facts have not been independently checked against authoritative external records.
- The schema uses custom RDF/RDFS terms; alignment with established vocabularies is future work.
- Large-scale runtime and memory usage have not been benchmarked.
- Dependency versions have not yet been pinned.
- All 16 SPARQL queries passed their scoped evaluation checks; some checks exclude labels or ordering as documented in the evaluation table.
- Query 1 uses the local RDF export as its reference, rather than independently reconstructed source counts.
- Natural-language question answering remains future work.
- Queries using `LIMIT` export only the requested portion of the results.
- Some people have multiple preserved name labels, which can produce multiple rows per person.
- Missing ratings indicate absence from the imported subset, not absence of ratings in the original sources or the real world.

## Roadmap

| Stage | Status |
|---|---|
| Data profiling and preparation | Completed for the implemented scope |
| Nested entity and relationship extraction | Completed |
| RDF schema and URI design | Completed |
| Single-movie mapping verification | Completed |
| Conversion of 1,000 movies and connected data | Completed |
| Selected ratings integration | Completed |
| SHACL validation | Completed |
| Source-to-RDF comparisons | Completed |
| Verified Turtle export | Completed |
| GraphDB repository setup and RDF import | Completed |
| Explicit triple and class-count verification in GraphDB | Passed |
| 16 SPARQL queries and vocabulary-discovery queries | Implemented |
| Query execution and CSV result exports | Completed |
| Scoped SPARQL result evaluation and CSV comparison reports | 16 passed; 0 partial passes; 0 failed; 0 pending |
| Evaluation notebook restart and Run All | Passed |
| Projected fields, multiplicity, limited-result selection, and ordering for Queries 4 and 5 | Passed |
| Additional field coverage for scoped checks | Planned |
| Pipeline modularization | Planned |
| Dependency pinning | Planned |
| Natural-language question answering | Future extension |

## Future Research Directions

### Structured Retrieval

Extend the evaluated 16-query collection and cover currently excluded labels and ordering where appropriate. Add execution-time benchmarks and broader coverage tests. Preserve the distinction between source-derived checks and local-RDF import consistency; successful execution alone does not establish answer correctness.

### Semantic Interoperability

Investigate alignment of the custom schema with established vocabularies and external knowledge resources.

### Provenance

Represent source files, transformation decisions, and mapping confidence explicitly in RDF.

### Entity Resolution and Enrichment

Investigate unresolved identifier mappings and recover missing descriptions through a separately evaluated enrichment process.

### Scalability

Compare indexed, batch-based, or streaming conversion approaches with the current notebook workflow.

### Knowledge-Graph Question Answering

Extend the project with a natural-language interface that:

1. Interprets a user's question.
2. Generates or selects a SPARQL query.
3. Executes the query against the graph.
4. Produces an answer grounded in the returned results.
5. Indicates when the graph lacks sufficient information.

Evaluation should assess query validity, execution success, answer correctness, and handling of unsupported questions.

## Project Report

The report is organized into three main chapters:

1. **Data Understanding, Cleaning, and Preparation**
2. **RDF Knowledge Graph Construction and Validation**
3. **SPARQL Querying and Knowledge Retrieval**

The first two chapters document data preparation, construction, and validation. The third documents GraphDB setup, the implemented SPARQL questions, saved results, and their interpretation, together with the scoped evaluation methods, comparison reports, and remaining limitations.

A future chapter may address natural-language question answering.

## Author

**Irfan Ullah Khan**

MSc in Computer Engineering, University of Padua

Research interests:

- Knowledge graphs and semantic data engineering.
- Graph representation learning and link prediction.
- Data quality and knowledge-graph validation.
- Knowledge-grounded artificial intelligence.

[GitHub](https://github.com/Irfankhan132) · [Portfolio](https://irfankhan-portfolio.com)

## Data Attribution and Licensing

The source dataset is available from:

[The Movies Dataset — Kaggle](https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset)

Consult the dataset's terms and attribution requirements before redistributing source data or derived artifacts.

A license for this project's original code has not yet been selected. Dataset terms and code licensing must be considered separately.
