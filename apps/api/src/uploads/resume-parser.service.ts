import * as path from "node:path";
import { BadRequestException, Injectable } from "@nestjs/common";
import { ResumeService as AiResumeService } from "@ai-powered-ats/ai";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

import { ACCEPTED_RESUME_EXTENSIONS } from "./uploads.constants";

type ResumeFileForParsing = {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
};

@Injectable()
export class ResumeParserService {
  private readonly resumeAiService = new AiResumeService();

  async parseUploadedResume(file: ResumeFileForParsing) {
    const extractedText = this.normalizeExtractedText(await this.extractText(file));

    if (extractedText.length < 20) {
      throw new BadRequestException(
        "Unable to extract enough text from the uploaded resume for AI parsing.",
      );
    }

    const parsedData = await this.resumeAiService.parseResume(extractedText);

    return {
      extractedText,
      parsedData,
    };
  }

  private async extractText(file: ResumeFileForParsing) {
    const extension = path.extname(file.originalName).toLowerCase();

    switch (extension) {
      case ".pdf":
        return this.extractPdfText(file.buffer);
      case ".docx":
        return this.extractDocxText(file.buffer);
      case ".doc":
        return this.extractLegacyDocText(file.buffer);
      default:
        throw new BadRequestException(
          `Resume parsing supports these formats: ${ACCEPTED_RESUME_EXTENSIONS.join(", ")}`,
        );
    }
  }

  private async extractPdfText(buffer: Buffer) {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  private async extractDocxText(buffer: Buffer) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  private extractLegacyDocText(buffer: Buffer) {
    const utf16Matches = this.collectTextRuns(buffer.toString("utf16le"));
    const latin1Matches = this.collectTextRuns(buffer.toString("latin1"));

    return [...utf16Matches, ...latin1Matches].join("\n");
  }

  private collectTextRuns(content: string) {
    const normalized = content.replace(/\u0000/g, " ");
    return normalized.match(/[A-Za-z0-9][^\x00-\x08\x0B\x0C\x0E-\x1F]{2,}/g) ?? [];
  }

  private normalizeExtractedText(content: string) {
    return content
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/[^\S\n]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
}
