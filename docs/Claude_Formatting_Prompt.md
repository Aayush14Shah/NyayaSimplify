# Master Claude Prompt for LJ University Project Documentation Formatting

Copy and paste the prompt below into Claude (Claude 3.5 Sonnet or Claude Opus) along with the contents of either `NyayaSimplify_AML_Project_Documentation.md` or `NyayaSimplify_ReactNative_Project_Documentation.md`.

---

```markdown
You are an expert academic document formatter and LaTeX / Typst / Microsoft Word (.docx) layout specialist.

I am attaching our official semester capstone project documentation in Markdown format for LJ University (L.J. School of Computer Applications).

I need you to format this entire document to match the exact academic guidelines and visual styling of our university's official project report (as shown in standard LJ University MCA/IMCA capstone documents).

### Document Metadata:
- Institution: L.J. SCHOOL OF COMPUTER APPLICATIONS, LJ University (University with a Difference)
- Academic Year: 2025–2026
- Course: [IMSC Semester 9 — Applied Machine Learning (Group 9) OR React Native Application Development (Group IMSC_Sem9_Reg_ReactN_A_Group14)]
- Project Title: NyayaSimplify — AI-Powered Rental Agreement Simplification & Risk Detection Platform
- Developed By:
  1. Kirtan Soni (Enrolment No: 22004500210259)
  2. Nikhil Chauhan (Enrolment No: 22004500210031)
  3. Aayush Shah (Enrolment No: 22004500210159)
- Internal Faculty Guide: [Prof. Nishtha Singh for AML / Prof. Swati D. Londhe for React Native]
- Head of Department & Director: Dr. Alok Manke (Both positions held by the same person)

---

### Strict Formatting Guidelines:

1. Page Layout & Typography:
   - Margins: 1 inch (2.54 cm) on all sides (Top, Bottom, Left, Right).
   - Primary Font: Arial or Calibri or Times New Roman.
   - Hierarchy:
     - Document Title: 24pt Bold, Centered
     - Chapter Title (H1): 18pt Bold (e.g., "1. Introduction", "3. Architecture & Design")
     - Main Section (H2): 14pt Bold (e.g., "1.1 Existing System", "2.1 Functional Requirements")
     - Sub-section (H3): 12pt Bold (e.g., "3.1.1 Image Restoration")
     - Body Text: 11pt Regular, Justified alignment, 1.15x line spacing, 6pt space after paragraphs.

2. Running Headers & Footers:
   - Header (from Page 4/5 onwards): Right-aligned project title "NyayaSimplify" in 9pt muted gray with a subtle divider line.
   - Footer: Right-aligned "Page | X" in 9pt font. No header or footer on the Cover page or Certificate pages.

3. Front Matter (Preliminary Pages):
   - Page 1: Official Cover Page with centered university name, logo placeholder `[LJ University Logo]`, Group number, Project title, Student team table with Enrolment numbers, and Guide name.
   - Pages 2, 3, 4: Three Individual Certificate Pages (one for Kirtan Soni, one for Nikhil Chauhan, one for Aayush Shah). Each certificate must follow the official wording:
     "This is to certify that Mr. [Student Name] of Integrated Master of Computer Applications, Semester 9 has satisfactorily completed his [Applied Machine Learning / React Native Application Development] project titled NyayaSimplify under the supervision of [Guide Name]."
     With dual signature blocks: "Internal Guide Name: [Guide Name]" and "Head of Department & Director: Dr. Alok Manke", along with Date of Submission placeholder "__ / __ / 2026".
   - Page 5: Table of Contents with chapter numbers, section numbers, right-aligned page numbers, and leader dots (`..........`).

4. Tables & Data Visualizations:
   - Table Header: Dark institutional blue background (`#1F4E79` or `#2E75B6`) with white bold text.
   - Alternating Rows: Very light subtle gray/blue zebra striping (`#F2F4F8`).
   - Borders: Clean 0.5pt subtle gray borders. All text vertically centered with comfortable cell padding (6pt top/bottom, 8pt left/right).

5. Code Blocks & Diagrams:
   - Monospace font (`Consolas`, `JetBrains Mono`, or `Courier New`) at 9.5pt.
   - Light gray background (`#F8F9FA`) with a solid 1pt gray border (`#E5E7EB`) and 4pt border-radius.
   - Preserve ASCII flowcharts, Gantt charts, and architecture DAG trees cleanly without line wrapping.

6. Screenshot Placeholders:
   - Every screenshot placeholder must be formatted as an eye-catching, bordered callout box:
     - Dashed border (`2px dashed #3B82F6` or `#4B5563`).
     - Soft background (`#F0F7FF` or `#F9FAFB`).
     - Centered bold title: `[SCREENSHOT PLACEHOLDER X: Title]`
     - Descriptive caption explaining exactly what image to insert there.
     - Height/aspect ratio box indicating where to paste the phone or model visualization screenshot.

7. Output Delivery:
   Please provide the output as:
   - OPTION A: A Python script using `python-docx` that I can run locally to generate the ready-to-print Microsoft Word (`.docx`) file with all styles, fonts, page breaks, tables, and colors already applied.
   - OPTION B: A single self-contained, printable HTML file with embedded `@media print` CSS (Paged Media) that prints to PDF with exact margins, headers, footers, page breaks, and styling.
   - OPTION C: Ready-to-copy Typst / LaTeX source code.

Please proceed with formatting the attached document now.
```

