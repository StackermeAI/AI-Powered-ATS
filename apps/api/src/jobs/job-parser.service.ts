import { Injectable } from "@nestjs/common";
import { JobService as AiJobService, type JobParseResult } from "@ai-powered-ats/ai";

type ParsedJobDetails = {
  department: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  location: string | null;
  preferredSkills: string[];
  requiredSkills: string[];
  title: string;
};

@Injectable()
export class JobParserService {
  private readonly aiJobService = new AiJobService();

  async parseJobDescription(jobDescription: string): Promise<ParsedJobDetails> {
    const parsed = await this.aiJobService.parseJobDescription(jobDescription);

    return {
      department: this.normalizeOptionalString(parsed.department),
      employmentType: this.normalizeOptionalString(parsed.employmentType),
      experienceLevel: this.normalizeOptionalString(parsed.experienceLevel),
      location: this.normalizeOptionalString(parsed.location),
      preferredSkills: this.normalizeSkillList(parsed.preferredSkills, parsed.requiredSkills),
      requiredSkills: this.normalizeSkillList(parsed.requiredSkills),
      title: this.normalizeRequiredString(parsed.title),
    };
  }

  private normalizeSkillList(skills: string[], excludedSkills: string[] = []) {
    const excluded = new Set(
      excludedSkills
        .map((skill) => skill.trim().toLowerCase())
        .filter((skill) => skill.length > 0),
    );
    const seen = new Set<string>();

    return skills
      .map((skill) => skill.trim())
      .filter((skill) => {
        const key = skill.toLowerCase();

        if (!skill || excluded.has(key) || seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });
  }

  private normalizeOptionalString(value: string | null) {
    if (!value) {
      return null;
    }

    const normalized = value.trim();

    return normalized.length > 0 ? normalized : null;
  }

  private normalizeRequiredString(value: string) {
    const normalized = value.trim();

    return normalized.length > 0 ? normalized : "Untitled Role";
  }
}
