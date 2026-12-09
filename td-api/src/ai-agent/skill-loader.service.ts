import { Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface LoadedSkill {
  name: string;
  description: string;
  instructions: string;
  filePath: string;
}

/**
 * Loads standard SKILL.md files without modifying upstream skill content.
 */
@Injectable()
export class SkillLoaderService {
  private readonly skillsRoot: string;

  constructor() {
    const srcPath = path.resolve(process.cwd(), 'src/ai-agent/skills');
    const distPath = path.resolve(__dirname, 'skills');
    this.skillsRoot = fs.existsSync(srcPath) ? srcPath : distPath;
  }

  private parseSkillFile(filePath: string): LoadedSkill {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);

    let name = path.basename(path.dirname(filePath));
    let description = '';
    let instructions = raw.trim();

    if (match) {
      const frontmatter = match[1];
      instructions = match[2].trim();
      const nameLine = frontmatter.match(/^name:\s*(.+)$/m);
      const descLine = frontmatter.match(/^description:\s*(.+)$/m);
      if (nameLine) name = nameLine[1].trim().replace(/^["']|["']$/g, '');
      if (descLine) {
        description = descLine[1].trim().replace(/^["']|["']$/g, '');
      }
    }

    return { name, description, instructions, filePath };
  }

  listSkills(): LoadedSkill[] {
    if (!fs.existsSync(this.skillsRoot)) {
      return [];
    }
    const entries = fs.readdirSync(this.skillsRoot, { withFileTypes: true });
    const skills: LoadedSkill[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const skillFile = path.join(this.skillsRoot, entry.name, 'SKILL.md');
      if (fs.existsSync(skillFile)) {
        skills.push(this.parseSkillFile(skillFile));
      }
    }
    return skills;
  }

  loadSkill(name: string): LoadedSkill {
    const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '');
    const skillFile = path.join(this.skillsRoot, safeName, 'SKILL.md');
    if (!fs.existsSync(skillFile)) {
      throw new NotFoundException(`Skill "${safeName}" not found`);
    }
    return this.parseSkillFile(skillFile);
  }
}
