# WAVE — Web Application and Visual Experience

WAVE is a group project created for the Web Applications course at the University of Padua. The project explores the design and development of an online clothes shopping application, including a storefront, an administration area, and supporting reports and design materials.

The repository contains both the course documentation and a Java web application prototype. The prototype includes admin functionality for managing customers and products. The shopping cart and checkout are described in the design materials, but a complete order and payment flow is not present in the tracked application code.

## Project Scope

The project was designed around two main areas:

- **Customer storefront:** browse clothing categories, view products, and use account and shopping-cart interfaces.
- **Administration:** manage product and customer records through an admin area.

The course materials document the intended design and user interface. The implementation is a prototype, so some planned storefront features are represented by static pages or mockups rather than a complete working shopping flow.

## Features in the Application Code

- JSP pages for the home page, clothing categories, About Us, Contact Us, login, and registration
- Admin login with session-based access and logout
- Admin registration
- Product management: add, list, edit, and delete products
- Customer management: add, list, edit, and delete customer records
- PostgreSQL access through JDBC and Java Servlets
- CSS, JavaScript, fonts, and image assets for the web interface

## Design and Course Deliverables

The repository also includes:

- A LaTeX report describing the project and its design
- UI mockups for pages such as Home, Admin, Product Details, Customer Details, and Cart
- A class diagram and a sequence diagram
- A PowerPoint presentation
- An editable Balsamiq mockup file and presentation/logic-layer material

### Home Page Mockup

![WAVE home page mockup](mockup/Home.png)

More interface mockups are available in [`mockup/`](mockup/).

## Technology

| Area | Technology |
|---|---|
| Language | Java 19 |
| Web layer | JSP and Java Servlets |
| Build | Apache Maven |
| Database | PostgreSQL |
| Database access | JDBC |
| Web server | Apache Tomcat 9 |
| Front-end styling | CSS, Bootstrap 5, and JavaScript |

## Repository Structure

```text
OtherProejcts/wave/
├── ClassDiagram/          # Class diagram files
├── SequenceDiagram/       # Sequence diagram image
├── code/                  # Placeholder file; application source is under homework-2/wave
├── homework-1/            # LaTeX project report and report assets
├── homework-2/
│   ├── wave.pptx          # Course presentation
│   └── wave/              # Maven Java web application
│       ├── pom.xml
│       └── src/main/
│           ├── java/      # Servlet classes
│           └── webapp/    # JSP pages and web assets
├── mockup/                # UI images, editable mockup, and related material
├── results/               # Results placeholder
└── slides/                # Slides placeholder
