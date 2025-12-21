import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { TDockerRegistryConfig } from 'src/services/config/Types';
import {
    TImageConfig,
    TImageManifestV2OrOCI,
    TIndexOrManifestList,
    TManifestDescriptor,
    TTagDetails,
} from 'src/services/docker-registry/Types';
import Logger from 'src/services/logger/Logger';

export default class DockerRegistry {
    private static instance?: DockerRegistry;
    private static config: TDockerRegistryConfig;

    private logger: Logger;
    private registryApi: AxiosInstance;

    private static readonly MANIFEST_ACCEPT = [
        'application/vnd.docker.distribution.manifest.v2+json',
        'application/vnd.docker.distribution.manifest.list.v2+json',
        'application/vnd.oci.image.manifest.v1+json',
        'application/vnd.oci.image.index.v1+json',
        'application/json',
    ].join(', ');

    private constructor(logger: Logger) {
        this.logger = logger;

        this.registryApi = axios.create({
            baseURL: DockerRegistry.config.url,
            auth: {
                username: DockerRegistry.config.basicUsername,
                password: DockerRegistry.config.basicPassword,
            },
        });
    }

    public static getInstance(logger: Logger): DockerRegistry {
        if (!DockerRegistry.instance) {
            DockerRegistry.instance = new DockerRegistry(logger);
        }

        return DockerRegistry.instance;
    }

    public static setConfig(config: TDockerRegistryConfig): void {
        DockerRegistry.config = config;
    }

    public async getRepositories(): Promise<string[]> {
        try {
            const response = await this.registryApi.get<{ repositories?: string[] }>('/v2/_catalog');
            const repositories = response.data.repositories ?? [];

            const repositoriesWithTags = await Promise.all(
                repositories.map(async (repository) => ({
                    repository,
                    hasTags: await this.hasTags(repository),
                }))
            );

            return repositoriesWithTags.filter((entry) => entry.hasTags).map((entry) => entry.repository);
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error('Failed to fetch repositories from Docker registry', {
                err: err.message,
            });

            return [];
        }
    }

    private async hasTags(repository: string): Promise<boolean> {
        const tags = await this.getTagsForRepository(repository);
        return tags.length > 0;
    }

    public async getTagsForRepository(repository: string): Promise<string[]> {
        try {
            const response = await this.registryApi.get<{ name: string; tags?: string[] }>(
                `/v2/${repository}/tags/list`
            );
            return response.data.tags ?? [];
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error('Failed to fetch tags from Docker registry', {
                repository,
                err: err.message,
            });

            return [];
        }
    }

    public async getTagsWithDetailsForRepository(repository: string): Promise<TTagDetails[]> {
        const tags = await this.getTagsForRepository(repository);

        const details = await Promise.all(tags.map((tag) => this.getTagDetails(repository, tag)));
        const definedDetails = details.filter((d): d is TTagDetails => d !== null);

        definedDetails.sort((a, b) => {
            const aIsLatest = a.reference === 'latest';
            const bIsLatest = b.reference === 'latest';

            if (aIsLatest && !bIsLatest) return -1;
            if (!aIsLatest && bIsLatest) return 1;

            const aTime = a.created ? new Date(a.created).getTime() : 0;
            const bTime = b.created ? new Date(b.created).getTime() : 0;
            if (aTime !== bTime) {
                return bTime - aTime; // newer first
            }

            return b.reference.localeCompare(a.reference);
        });

        return definedDetails;
    }

    public async getTagDetails(repository: string, reference: string): Promise<TTagDetails | null> {
        const digest = await this.headManifestDigest(repository, reference);
        if (!digest) return null;

        const manifest = await this.getManifest(repository, reference);
        if (!manifest) return null;

        const baseDetails: TTagDetails = {
            repository,
            reference,
            digest,
            mediaType: manifest.mediaType,
            isMultiArch: false,
        };

        if (this.isIndexLike(manifest)) {
            return this.buildMultiArchTagDetails(baseDetails, manifest);
        }

        if (this.isImageManifestLike(manifest)) {
            return this.buildSingleImageTagDetails(repository, baseDetails, manifest);
        }

        return baseDetails;
    }

    private buildMultiArchTagDetails(base: TTagDetails, index: TIndexOrManifestList): TTagDetails {
        return {
            ...base,
            isMultiArch: true,
            platforms: index.manifests.map((m: TManifestDescriptor) => ({
                digest: m.digest,
                mediaType: m.mediaType,
                size: m.size,
                platform: m.platform,
            })),
        };
    }

    private async buildSingleImageTagDetails(
        repository: string,
        base: TTagDetails,
        manifest: TImageManifestV2OrOCI
    ): Promise<TTagDetails> {
        const layers = (manifest.layers ?? []).map((layer) => ({
            digest: layer.digest,
            size: layer.size,
            mediaType: layer.mediaType,
        }));

        const totalLayerBytes = layers.reduce((sum, layer) => sum + (layer.size ?? 0), 0);

        const details: TTagDetails = {
            ...base,
            isMultiArch: false,
            layers,
            totalLayerBytes,
        };

        const configDigest = manifest.config?.digest;
        if (!configDigest) {
            return details;
        }

        const config = await this.getBlob<TImageConfig>(repository, configDigest);
        if (!config) {
            return details;
        }

        const labels = config.config?.Labels;

        return {
            ...details,
            created: config.created,
            os: config.os,
            architecture: config.architecture,
            labels: labels && typeof labels === 'object' ? labels : undefined,
        };
    }

    public async deleteTag(repository: string, tag: string): Promise<boolean> {
        try {
            const digest = await this.headManifestDigest(repository, tag);
            if (!digest) {
                this.logger.error(`Cannot delete tag ${repository}:${tag} because digest could not be resolved`);
                return false;
            }

            await this.registryApi.delete(`/v2/${repository}/manifests/${digest}`);
            return true;
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error(`Failed to delete tag ${repository}:${tag}`, { err: err.message });
            return false;
        }
    }

    private async headManifestDigest(repository: string, reference: string): Promise<string | null> {
        try {
            const cfg: AxiosRequestConfig = {
                headers: { Accept: DockerRegistry.MANIFEST_ACCEPT },
            };

            const res = await this.registryApi.head(`/v2/${repository}/manifests/${reference}`, cfg);

            const digest = (res.headers?.['docker-content-digest'] ?? res.headers?.['Docker-Content-Digest']) as
                | string
                | undefined;

            return digest || null;
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error(`Failed to HEAD manifest for ${repository}:${reference}`, {
                err: err.message,
            });
            return null;
        }
    }

    private async getBlob<T>(repository: string, digest: string): Promise<T | null> {
        try {
            const res = await this.registryApi.get<T>(`/v2/${repository}/blobs/${digest}`);
            return res.data ?? null;
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error(`Failed to GET blob for ${repository}@${digest}`, {
                err: err.message,
            });
            return null;
        }
    }

    private isIndexLike(manifest: TImageManifestV2OrOCI | TIndexOrManifestList): manifest is TIndexOrManifestList {
        return (manifest as TIndexOrManifestList).manifests !== undefined;
    }

    private isImageManifestLike(
        manifest: TImageManifestV2OrOCI | TIndexOrManifestList
    ): manifest is TImageManifestV2OrOCI {
        return (manifest as TImageManifestV2OrOCI).config !== undefined;
    }

    private async getManifest(
        repository: string,
        reference: string
    ): Promise<TImageManifestV2OrOCI | TIndexOrManifestList | null> {
        try {
            const cfg: AxiosRequestConfig = {
                headers: { Accept: DockerRegistry.MANIFEST_ACCEPT },
            };

            const res = await this.registryApi.get<TImageManifestV2OrOCI | TIndexOrManifestList>(
                `/v2/${repository}/manifests/${reference}`,
                cfg
            );
            return res.data ?? null;
        } catch (e) {
            const err = e as AxiosError;
            this.logger.error(`Failed to GET manifest for ${repository}:${reference}`, {
                err: err.message,
            });
            return null;
        }
    }
}
