import { createReadStream } from "node:fs";
import { access, mkdir, rm, writeFile } from "node:fs/promises";
import * as path from "node:path";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  StreamableFile,
} from "@nestjs/common";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  getFileStorageProvider,
  getS3BucketName,
  getS3Endpoint,
  getS3ForcePathStyle,
  getS3KeyPrefix,
  getS3Region,
  getS3ServerSideEncryption,
  getS3KmsKeyId,
  getSignedUrlExpiresInSeconds,
  getUploadsStorageRoot,
  type FileStorageProvider,
} from "./uploads.constants";

export type SignedUploadTarget = {
  expiresAt: string;
  headers: Record<string, string>;
  method: "PUT";
  url: string;
};

export type SignedDownloadTarget = {
  expiresAt: string;
  url: string;
};

export type StoredObjectMetadata = {
  contentLength: number | null;
  contentType: string | null;
};

@Injectable()
export class UploadsStorageService {
  private s3Client: S3Client | null = null;

  getProvider(): FileStorageProvider {
    return getFileStorageProvider();
  }

  buildResumeObjectKey(input: {
    applicationId: string | null;
    candidateId: string;
    fileName: string;
    organizationId: string;
    resumeId: string;
  }) {
    const fileExtension = path.extname(input.fileName).toLowerCase();
    const fileBaseName = path.basename(input.fileName, fileExtension);
    const sanitizedFileBaseName = this.sanitizePathSegment(fileBaseName) || "resume";
    const fileName = `${input.resumeId}-${sanitizedFileBaseName}${fileExtension}`;

    return path.posix.join(
      getS3KeyPrefix(),
      "organizations",
      this.sanitizePathSegment(input.organizationId),
      "candidates",
      this.sanitizePathSegment(input.candidateId),
      "applications",
      this.sanitizePathSegment(input.applicationId ?? "unassigned"),
      "resumes",
      fileName,
    );
  }

  async uploadObject(input: {
    body: Buffer;
    contentType: string;
    key: string;
  }) {
    if (this.getProvider() === "s3") {
      await this.getS3Client().send(
        new PutObjectCommand({
          Body: input.body,
          Bucket: this.getS3BucketNameOrThrow(),
          ContentType: input.contentType,
          Key: input.key,
          ServerSideEncryption: getS3ServerSideEncryption(),
          SSEKMSKeyId: getS3KmsKeyId(),
        }),
      );

      return;
    }

    const absolutePath = this.resolveLocalAbsolutePath(input.key);
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, input.body);
  }

  async deleteObject(key: string) {
    if (this.getProvider() === "s3") {
      await this.getS3Client().send(
        new DeleteObjectCommand({
          Bucket: this.getS3BucketNameOrThrow(),
          Key: key,
        }),
      );

      return;
    }

    await rm(this.resolveLocalAbsolutePath(key), { force: true });
  }

  async createSignedUploadTarget(input: {
    contentType: string;
    key: string;
  }): Promise<SignedUploadTarget> {
    if (this.getProvider() !== "s3") {
      throw new BadRequestException("Signed uploads are only available when S3 storage is enabled");
    }

    const expiresIn = getSignedUrlExpiresInSeconds();
    const url = await getSignedUrl(
      this.getS3Client(),
      new PutObjectCommand({
        Bucket: this.getS3BucketNameOrThrow(),
        ContentType: input.contentType,
        Key: input.key,
        ServerSideEncryption: getS3ServerSideEncryption(),
        SSEKMSKeyId: getS3KmsKeyId(),
      }),
      { expiresIn },
    );

    return {
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      headers: {
        "Content-Type": input.contentType,
      },
      method: "PUT",
      url,
    };
  }

  async getObjectMetadata(key: string): Promise<StoredObjectMetadata> {
    if (this.getProvider() === "s3") {
      const response = await this.getS3Client().send(
        new HeadObjectCommand({
          Bucket: this.getS3BucketNameOrThrow(),
          Key: key,
        }),
      );

      return {
        contentLength: response.ContentLength ?? null,
        contentType: response.ContentType ?? null,
      };
    }

    const absolutePath = this.resolveLocalAbsolutePath(key);
    await access(absolutePath);

    return {
      contentLength: null,
      contentType: null,
    };
  }

  async createSignedDownloadTarget(input: {
    contentType: string;
    disposition: "attachment" | "inline";
    fileName: string;
    key: string;
  }): Promise<SignedDownloadTarget> {
    if (this.getProvider() !== "s3") {
      throw new BadRequestException("Signed downloads are only available when S3 storage is enabled");
    }

    const expiresIn = getSignedUrlExpiresInSeconds();
    const url = await getSignedUrl(
      this.getS3Client(),
      new GetObjectCommand({
        Bucket: this.getS3BucketNameOrThrow(),
        Key: input.key,
        ResponseContentDisposition: `${input.disposition}; filename="${this.escapeHeaderValue(input.fileName)}"`,
        ResponseContentType: input.contentType,
      }),
      { expiresIn },
    );

    return {
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      url,
    };
  }

  async openLocalObject(input: {
    contentType: string;
    key: string;
  }) {
    const absolutePath = this.resolveLocalAbsolutePath(input.key);
    await access(absolutePath);

    return {
      file: new StreamableFile(createReadStream(absolutePath)),
      mimeType: input.contentType,
    };
  }

  private getS3Client() {
    if (this.s3Client) {
      return this.s3Client;
    }

    const region = getS3Region();

    if (!region) {
      throw new InternalServerErrorException("S3 region is not configured");
    }

    this.s3Client = new S3Client({
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
      endpoint: getS3Endpoint(),
      forcePathStyle: getS3ForcePathStyle(),
      region,
      requestChecksumCalculation: "WHEN_REQUIRED",
    });

    return this.s3Client;
  }

  private getS3BucketNameOrThrow() {
    const bucketName = getS3BucketName();

    if (!bucketName) {
      throw new InternalServerErrorException("S3 bucket name is not configured");
    }

    return bucketName;
  }

  private resolveLocalAbsolutePath(storagePath: string) {
    const root = getUploadsStorageRoot();
    const absolutePath = path.resolve(root, ...storagePath.split("/"));

    if (!absolutePath.startsWith(`${root}${path.sep}`) && absolutePath !== root) {
      throw new BadRequestException("Invalid storage path");
    }

    return absolutePath;
  }

  private sanitizePathSegment(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  private escapeHeaderValue(value: string) {
    return value.replace(/"/g, "");
  }
}
