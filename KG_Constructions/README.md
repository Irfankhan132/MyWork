# Movie Knowledge Graph: Construction and Validation

A Python workflow for integrating movie CSV data into a validated RDF knowledge graph.

This project combines data profiling, cleaning, identifier reconciliation, RDF schema design, and systematic validation. Its central objective is to verify that the generated graph faithfully preserves the information selected from the prepared source data.

The current implementation contains **174,867 RDF triples**, representing **1,000 movies**, their connected entities and roles, and selected user ratings.

> **Status:** RDF construction and validation are completed for the selected scope. SPARQL querying and a natural-language question-answering application are planned.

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

The current implementation addresses data preparation, graph construction, and validation. Retrieval and question answering are planned extensions.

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

This preserves individual observations and supports future aggregation through SPARQL.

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
| VS Code | Development environment |
| `ast.literal_eval` | Nested literal parsing |
| `hashlib` and `json` | Deterministic identifiers |
| `decimal` | Exact decimal processing |

**Planned:** GraphDB for persistent RDF storage and SPARQL querying.

## Project Structure

The current implementation follows a notebook-based workflow:

```text
KG_Constructions/
├── README.md
├── 01_data_inspection.ipynb
├── dataset/
│   └── Downloaded source CSV files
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

The notebook contains the preparation, conversion, and validation steps. Refactoring into separate pipeline modules is planned.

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

## Limitations

- The graph represents a selection of 1,000 movies.
- Imported ratings cover 202 selected movies.
- Missing source labels and descriptions have not been externally enriched.
- Conflicting mappings are retained for review rather than automatically repaired.
- Source facts have not been independently checked against authoritative external records.
- The schema uses custom RDF/RDFS terms; alignment with established vocabularies is future work.
- Large-scale runtime and memory usage have not been benchmarked.
- Dependency versions have not yet been pinned.
- GraphDB deployment, SPARQL evaluation, and question answering are not yet implemented.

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
| GraphDB repository setup | Planned |
| SPARQL competency questions | Planned |
| Query-result evaluation | Planned |
| Pipeline modularization | Planned |
| Dependency pinning | Planned |
| Natural-language question answering | Future extension |

## Future Research Directions

### Structured Retrieval

Define competency questions, implement SPARQL queries, and compare query results with independently prepared expected answers.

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

The first two chapters document the completed implementation. The third will describe the retrieval stage after implementation and evaluation.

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