# Resume Builder

A modular LaTeX-based resume management system with both command-line scripts and an interactive web interface for generating customized resumes.

## Quick Start

### Command-Line Interface

**Interactive Menu:**
```powershell
.\scripts\menu.ps1
```

### Web Interface

The web server:
1. Scans `src/` directories to dynamically load available items
2. Parses LaTeX files to extract metadata (titles, dates, technologies)
3. Generates temporary LaTeX files based on user selections
4. Compiles with `pdflatex` and returns the PDF

### API Endpoints

- `GET /api/items` - Returns available skills, projects, experiences, education
- `GET /api/presets` - Returns available preset templates
- `GET /api/preset/:id` - Returns configuration for a specific preset
- `POST /api/generate` - Generates PDF from custom selections
- `POST /api/generate-preset` - Generates PDF from preset template

## Adding New Content

### Add a New Project

1. Create `src/projects/my-project.tex`:
```latex
\begin{rSubsection}{Project Name}{Date Range}{Technologies}{}
    \item Description point 1
    \item Description point 2
\end{rSubsection}
```

2. The web interface automatically detects it on next load

### Add a New Experience

1. Create `src/experience/company-role.tex`:
```latex
\begin{rSubsection}{Job Title}{Dates}{Company}{Location}
    \item Achievement 1
    \item Achievement 2
\end{rSubsection}
```

2. Include in version files or select in web interface

## Customization

### Styling

Edit `style/resume.cls` to modify:
- Colors (currently navy blue theme)
- Fonts and sizing
- Section layouts
- Custom commands

### Presets

Create presets in `versions/` directory:
```latex
% Description comment
\documentclass{../style/resume}
\name{\color{navyblue} Your Name}
\begin{document}
\input{../src/personal-info}
\begin{rSection}{Technical skills}
% ... include skills
\end{rSection}
% ... include other sections
\end{document}
```

## License

MIT License - Feel free to use and modify for your own resumes!


---

Built with LaTeX, Node.js, and Express
