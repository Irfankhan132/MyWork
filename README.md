# Irfan Khan — Knowledge Graphs, Data Engineering & Full-Stack Development

I build knowledge graphs and web applications. This repository brings together my research, end-to-end software projects, and technical experiments.

[Portfolio](https://irfankhan-portfolio.com) · [LinkedIn](https://www.linkedin.com/in/irfan-khan-developer/)

## About Me

I’m a software developer based near Stuttgart, Germany. I hold an MSc in Computer Engineering from the University of Padua, where I specialized in Web Applications and Data Engineering, and a BSc in Software Engineering from COMSATS University Islamabad.

My work with **knowledge graphs and data management** starts with profiling, cleaning, and integrating source data. I model entities and relationships in RDF, validate graph structure with SHACL, and compare the resulting graph against the prepared source data to check what was preserved during conversion. I use GraphDB and SPARQL to explore and query the data. My master’s thesis focused on knowledge graph embeddings for link prediction.

I also build **full-stack web applications and AI-powered document tools**. My work includes React and Vue/Nuxt frontends, REST APIs with Laravel, Spring Boot, and FastAPI, and applications backed by relational or vector databases. I’m interested in making both the underlying data and the software that uses it dependable.

## Featured Projects

| Project | What I built |
| --- | --- |
| [Movie Knowledge Graph: Construction, Validation & SPARQL Analysis](./KG_Constructions) | A Python pipeline that integrates movie CSV datasets into an RDF graph of **1,000 movies and 174,867 triples**. It reconciles MovieLens, TMDB, and IMDb identifiers, validates the graph with SHACL, and compares the RDF against the prepared source data. I loaded the graph into GraphDB, ran **16 SPARQL queries**, and exported their results as CSV files. Independent evaluation of the query answers and natural-language question answering are planned. |
| [Property Maintenance Portal](./PropertyMaintenancePortal) | A Laravel, React, and PostgreSQL application for managing repairs from submission to closure. Tenants report issues with optional photos, managers assign work to technicians linked to the property, and technicians document repairs. The portal includes role-based dashboards, single-use invitations, multi-property technician assignments, and a request history. |
| [MSc Thesis: Link Prediction in Knowledge Graphs](./MyThesis) | A comparative study of six knowledge graph embedding models: TransE, ComplEx-N3, TuckER, CrossE, SimplE, and TorusE. I built Python workflows for data preparation, training, and evaluation across FB15K, FB15K-237, WN18, and WN18RR using Mean Reciprocal Rank and Hits@K. |
| [Football Knowledge Graph & Semantic Data Engineering](./KnowledgeGraphProject) | A semantic data project based on football player and market-value data. I cleaned and transformed source data with Python, modeled the domain with OWL and RDF, and queried the resulting graph with SPARQL in GraphDB. |
| [Medical Document Assistant](./Medical-Chatbot) | A document question-answering application built with FastAPI, Streamlit, LangChain, and Pinecone. Users can upload PDFs and ask questions about their contents. The system uses retrieval-augmented generation (RAG), hybrid search, and reranking to provide answers with citations to the source documents. |
| [Clinic Booking System](./ClinicBookingSystem) | A full-stack appointment booking prototype built with React, Express, and PostgreSQL. Users enter patient details, choose a service and doctor, and select an available time slot. The application prevents bookings in occupied slots, supports searches by patient name or date, lets users update appointments from pending to confirmed, and sends email confirmations. |
| [Java Desktop Chat Application](./ChatApp-IN-JAVA/ChatApp-IN-JAVA-master) | A Java Swing desktop application for real-time, one-to-one messaging over TCP sockets. I built separate client and server interfaces with chat bubbles, timestamps, and a typing indicator. Messages are logged to a local text file and can also be stored in MySQL through JDBC. |
| [Hospital Management System](./HospitalManagementSystem) | A Java Swing desktop application backed by MySQL through JDBC. It provides separate interfaces for administrators, doctors, and receptionists, with modules for patient registration, appointments, medical history, bed allocation, pharmacy records, and billing. |
| [WAVE — Online Clothing Store](./OtherProejcts/wave) | A University of Padua group project that combines storefront design with a working Java web prototype. Built with JSP, Servlets, JDBC, PostgreSQL, and Tomcat, it includes clothing category pages and an admin area for managing products and customers. The shopping cart and checkout are documented in the design materials but are not implemented as a complete purchase flow. |

## Other Projects and Experiments

- [Nuxt Project](./nuxt_project) — A Vue/Nuxt application using Nuxt UI, Supabase, and Zod.
- [Invoice AI](./invoice_ai) — An experiment in extracting and processing information from invoices.
- [Other Projects](./OtherProejcts) — A Java/Tomcat clothing store, Python/Keras hand gesture recognition, and hands-on Vue.js exercises.
- [Java Projects](./JavaProject) and [Python Exercises](./PythonTask) — Smaller projects focused on object-oriented programming, problem-solving, and data processing.

## Technical Skills

| Area | Technologies and methods |
| --- | --- |
| Knowledge graphs & semantic data | RDF, RDFS, OWL, Turtle, SHACL, SPARQL, GraphDB, Neo4j, Cypher, RDFLib, pySHACL |
| Data engineering | Data profiling, cleaning, integration, identifier reconciliation, source-to-graph verification, pandas, SQL, PostgreSQL, MySQL |
| Full-stack development | Java, Python, PHP, JavaScript, TypeScript, React, Vue, Nuxt, Laravel, Spring Boot, FastAPI, Node.js, Express, REST APIs |
| Applied AI | Retrieval-augmented generation, LangChain, Hugging Face embeddings, Pinecone, hybrid search, reranking, and document question answering |
| Development tools | Git, Docker, Linux, Postman, Jenkins, CI/CD, Jupyter |

## Research and Professional Interests

I’m interested in **knowledge graph construction, semantic data integration, data quality, and graph-based information retrieval**. In particular, I want to explore how validated graphs can support more reliable question answering, and how to evaluate whether a system’s answers are supported by the underlying data.

I’m open to **research and software opportunities in Germany**, particularly in knowledge graphs, data engineering, applied AI, and full-stack development.

## Certifications

- [Neo4j GraphAcademy — Certificate 1](https://graphacademy.neo4j.com/c/fb29dbdc-ac84-41a8-a53b-1333fd0438f0/)
- [Neo4j GraphAcademy — Certificate 2](https://graphacademy.neo4j.com/c/f6b7dfa1-8a12-4850-8083-194fe5a65326/)
- [Data Analysis with Python — Cognitive Class](https://courses.cognitiveclass.ai/certificates/4d247790dddc4cc59449553292fbb849)