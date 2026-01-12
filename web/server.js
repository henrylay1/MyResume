const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const REPO_ROOT = path.join(__dirname, '..');
const BUILD_DIR = path.join(REPO_ROOT, 'build');
const TEMP_DIR = path.join(REPO_ROOT, 'build', 'temp');

// Ensure directories exist
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Helper function to parse LaTeX file for metadata
function parseLatexFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const metadata = {};
  
  // Extract title from \begin{rSubsection}{TITLE}...
  const titleMatch = content.match(/\\begin\{rSubsection(?:NoBullet)?\}\{([^}]+)\}/);
  if (titleMatch) metadata.title = titleMatch[1];
  
  // Extract dates (second parameter)
  const dateMatch = content.match(/\\begin\{rSubsection(?:NoBullet)?\}\{[^}]+\}\{([^}]+)\}/);
  if (dateMatch) metadata.dates = dateMatch[1];
  
  // Extract tech/location (third parameter)
  const techMatch = content.match(/\\begin\{rSubsection(?:NoBullet)?\}\{[^}]+\}\{[^}]+\}\{([^}]+)\}/);
  if (techMatch) metadata.tech = techMatch[1];
  
  return metadata;
}

// API endpoint to get available items
app.get('/api/items', (req, res) => {
  try {
    const items = {
      skills: [],
      projects: [],
      experiences: [],
      education: []
    };
    
    // Skills - hardcoded variants
    items.skills = [
      { id: 'general', label: 'General (All skills)', description: 'TypeScript/JavaScript, Python, C/C++, React, Node.js' },
      { id: 'embedded', label: 'Embedded/FPGA', description: 'Verilog, C/C++, Python, Vivado, PYNQ-Z1, BRAM, FPGA toolflow' }
    ];
    
    // Projects
    const projectsDir = path.join(REPO_ROOT, 'src', 'projects');
    if (fs.existsSync(projectsDir)) {
      const files = fs.readdirSync(projectsDir).filter(f => f.endsWith('.tex'));
      items.projects = files.map(file => {
        const id = file.replace('.tex', '');
        const filePath = path.join(projectsDir, file);
        const metadata = parseLatexFile(filePath);
        return {
          id,
          label: metadata.title || id,
          description: [metadata.tech, metadata.dates].filter(Boolean).join(' • ')
        };
      });
    }
    
    // Experiences
    const experienceDir = path.join(REPO_ROOT, 'src', 'experience');
    if (fs.existsSync(experienceDir)) {
      const files = fs.readdirSync(experienceDir).filter(f => f.endsWith('.tex'));
      items.experiences = files.map(file => {
        const id = file.replace('.tex', '');
        const filePath = path.join(experienceDir, file);
        const metadata = parseLatexFile(filePath);
        return {
          id,
          label: metadata.title || id,
          description: [metadata.dates, metadata.tech].filter(Boolean).join(' • ')
        };
      });
    }
    
    // Education
    const educationDir = path.join(REPO_ROOT, 'src', 'education');
    if (fs.existsSync(educationDir)) {
      const files = fs.readdirSync(educationDir).filter(f => f.endsWith('.tex'));
      items.education = files.map(file => {
        const id = file.replace('.tex', '');
        const filePath = path.join(educationDir, file);
        const metadata = parseLatexFile(filePath);
        return {
          id,
          label: metadata.title || id,
          description: [metadata.tech, metadata.dates].filter(Boolean).join(' • ')
        };
      });
    }
    
    res.json(items);
  } catch (error) {
    console.error('Error fetching items:', error);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

// API endpoint to get preset versions
app.get('/api/presets', (req, res) => {
  try {
    const versionsDir = path.join(REPO_ROOT, 'versions');
    const presets = [];
    
    if (fs.existsSync(versionsDir)) {
      const files = fs.readdirSync(versionsDir).filter(f => f.endsWith('.tex'));
      
      files.forEach(file => {
        const id = file.replace('.tex', '');
        const filePath = path.join(versionsDir, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        
        // Extract comment at top for description
        const commentMatch = content.match(/^%\s*(.+)/);
        const description = commentMatch ? commentMatch[1] : '';
        
        // Convert id to readable name
        const label = id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        
        presets.push({
          id,
          label,
          description
        });
      });
    }
    
    res.json(presets);
  } catch (error) {
    console.error('Error fetching presets:', error);
    res.status(500).json({ error: 'Failed to fetch presets' });
  }
});

// API endpoint to get preset configuration (what items it includes)
app.get('/api/preset/:id', (req, res) => {
  try {
    const { id } = req.params;
    const presetPath = path.join(REPO_ROOT, 'versions', `${id}.tex`);
    
    if (!fs.existsSync(presetPath)) {
      return res.status(404).json({ error: 'Preset not found' });
    }
    
    const content = fs.readFileSync(presetPath, 'utf-8');
    const config = {
      skills: null,
      projects: [],
      experiences: [],
      education: []
    };
    
    // Detect skills type
    if (content.includes('languages-and-tools-embedded')) {
      config.skills = 'embedded';
    } else {
      config.skills = 'general';
    }
    
    // Extract projects
    const projectMatches = content.matchAll(/\\input\{[^}]*\/projects\/([^}]+)\}/g);
    for (const match of projectMatches) {
      config.projects.push(match[1]);
    }
    
    // Extract experiences
    const expMatches = content.matchAll(/\\input\{[^}]*\/experience\/([^}]+)\}/g);
    for (const match of expMatches) {
      config.experiences.push(match[1]);
    }
    
    // Extract education
    const eduMatches = content.matchAll(/\\input\{[^}]*\/education\/([^}]+)\}/g);
    for (const match of eduMatches) {
      config.education.push(match[1]);
    }
    
    res.json(config);
  } catch (error) {
    console.error('Error fetching preset config:', error);
    res.status(500).json({ error: 'Failed to fetch preset configuration' });
  }
});

// API endpoint to generate from preset
app.post('/api/generate-preset', (req, res) => {
  const { presetId } = req.body;
  
  const presetPath = path.join(REPO_ROOT, 'versions', `${presetId}.tex`);
  
  if (!fs.existsSync(presetPath)) {
    return res.status(404).json({ error: 'Preset not found' });
  }
  
  // Generate unique filename
  const timestamp = Date.now();
  const outputName = `resume-${timestamp}`;
  
  // Compile with pdflatex (run twice for references)
  const compileCommand = `cd "${REPO_ROOT}" && pdflatex -interaction=nonstopmode -halt-on-error -output-directory="${BUILD_DIR}" -jobname="${outputName}" "${presetPath}"`;
  
  exec(`${compileCommand} && ${compileCommand}`, (error, stdout, stderr) => {
    const pdfPath = path.join(BUILD_DIR, `${outputName}.pdf`);
    
    if (error || !fs.existsSync(pdfPath)) {
      console.error('Compilation error:', error || 'PDF not generated');
      console.error(stdout);
      return res.status(500).json({ error: 'Failed to compile LaTeX', details: stdout });
    }

    // Send PDF
    res.download(pdfPath, 'resume.pdf', (err) => {
      // Cleanup temp files
      setTimeout(() => {
        try {
          fs.unlinkSync(pdfPath);
          fs.unlinkSync(pdfPath.replace('.pdf', '.aux'));
          fs.unlinkSync(pdfPath.replace('.pdf', '.log'));
          fs.unlinkSync(pdfPath.replace('.pdf', '.out'));
        } catch (e) {
          console.error('Cleanup error:', e);
        }
      }, 1000);
    });
  });
});

app.post('/api/generate', (req, res) => {
  const { skills, projects, experiences, education } = req.body;
  
  // Generate unique filename
  const timestamp = Date.now();
  const tempFile = path.join(TEMP_DIR, `resume-${timestamp}.tex`);
  const outputName = `resume-${timestamp}`;
  
  // Build LaTeX content
  let latexContent = `% Generated resume
\\documentclass{../../style/resume}

\\name{\\color{navyblue} Henry Lay}

\\begin{document}

\\input{../../src/personal-info}

`;

  // Technical Skills
  if (skills && skills.length > 0) {
    latexContent += `\\begin{rSection}{Technical skills}\n`;
    if (skills.includes('general')) {
      latexContent += `\\begin{tabularx}{\\linewidth}{@{} >{\\bfseries}l @{\\hspace{6ex}} X @{} }\n`;
      latexContent += `    \\input{../../src/skills/languages-and-technologies}\n`;
      latexContent += `    \\input{../../src/skills/tools-and-platforms}\n`;
      latexContent += `\\end{tabularx}\n`;
    } else if (skills.includes('embedded')) {
      latexContent += `\\begin{tabularx}{\\linewidth}{@{} >{\\bfseries}l @{\\hspace{6ex}} X @{} }\n`;
      latexContent += `    \\input{../../src/skills/languages-and-tools-embedded}\n`;
      latexContent += `\\end{tabularx}\n`;
    }
    latexContent += `\\end{rSection}\n\n`;
  }

  // Projects
  if (projects && projects.length > 0) {
    latexContent += `\\begin{rSection}{Projects}\n`;
    projects.forEach(project => {
      latexContent += `\\input{../../src/projects/${project}}\n`;
    });
    latexContent += `\\end{rSection}\n\n`;
  }

  // Experience
  if (experiences && experiences.length > 0) {
    latexContent += `\\begin{rSection}{Experience}\n`;
    experiences.forEach(exp => {
      latexContent += `\\input{../../src/experience/${exp}}\n`;
    });
    latexContent += `\\end{rSection}\n\n`;
  }

  // Education
  if (education && education.length > 0) {
    latexContent += `\\begin{rSection}{Education}\n`;
    education.forEach(edu => {
      latexContent += `\\input{../../src/education/${edu}}\n`;
    });
    latexContent += `\\end{rSection}\n\n`;
  }

  latexContent += `\\end{document}\n`;

  // Write temporary tex file
  fs.writeFileSync(tempFile, latexContent);

  // Compile with pdflatex (run twice for references)
  const compileCommand = `cd "${REPO_ROOT}" && pdflatex -interaction=nonstopmode -halt-on-error -output-directory="${BUILD_DIR}/temp" -jobname="${outputName}" "${tempFile}"`;
  
  exec(`${compileCommand} && ${compileCommand}`, (error, stdout, stderr) => {
    const pdfPath = path.join(TEMP_DIR, `${outputName}.pdf`);
    
    if (error || !fs.existsSync(pdfPath)) {
      console.error('Compilation error:', error || 'PDF not generated');
      console.error(stdout);
      return res.status(500).json({ error: 'Failed to compile LaTeX', details: stdout });
    }

    // Send PDF
    res.download(pdfPath, 'resume.pdf', (err) => {
      // Cleanup temp files
      setTimeout(() => {
        try {
          fs.unlinkSync(tempFile);
          fs.unlinkSync(pdfPath);
          fs.unlinkSync(pdfPath.replace('.pdf', '.aux'));
          fs.unlinkSync(pdfPath.replace('.pdf', '.log'));
          fs.unlinkSync(pdfPath.replace('.pdf', '.out'));
        } catch (e) {
          console.error('Cleanup error:', e);
        }
      }, 1000);
    });
  });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Resume builder running on http://localhost:${PORT}`);
});
